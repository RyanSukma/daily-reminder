import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DailyTaskFormDialog } from './DailyTaskFormDialog'

afterEach(() => {
  cleanup()
})

describe('DailyTaskFormDialog', () => {
  it('validates empty title and empty weekday selection', async () => {
    const onSubmit = vi.fn()
    render(<DailyTaskFormDialog open={true} areas={[]} onClose={vi.fn()} onSubmit={onSubmit} />)

    fireEvent.click(screen.getByRole('button', { name: 'Simpan task harian' }))
    expect(await screen.findByText('Judul task harian wajib diisi.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/Judul task harian/i), {
      target: { value: 'Baca materi kuliah' },
    })

    // Unselect all 7 days to trigger weekday validation
    for (const day of ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']) {
      fireEvent.click(screen.getByRole('button', { name: day }))
    }

    fireEvent.click(screen.getByRole('button', { name: 'Simpan task harian' }))
    expect(
      await screen.findByText('Pilih minimal satu hari jadwal untuk task harian ini.'),
    ).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('supports schedule presets and submits trimmed input with area_id', async () => {
    const onSubmit = vi.fn()
    render(
      <DailyTaskFormDialog
        open={true}
        areas={[
          {
            id: 'area-health',
            user_id: 'u1',
            name: 'Kesehatan',
            color: '#22c55e',
            sort_order: 2,
            created_at: '2026-12-20T00:00:00Z',
          },
        ]}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    )

    fireEvent.change(screen.getByLabelText(/Judul task harian/i), {
      target: { value: '  Olahraga 30 menit  ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Senin sampai Jumat' }))
    fireEvent.change(screen.getByLabelText(/Area hidup/i), {
      target: { value: 'area-health' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Simpan task harian' }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        title: 'Olahraga 30 menit',
        area_id: 'area-health',
        days_of_week: [1, 2, 3, 4, 5],
      })
    })
  })
})
