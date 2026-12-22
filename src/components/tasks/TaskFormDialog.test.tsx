import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TaskFormDialog } from './TaskFormDialog'

afterEach(() => {
  cleanup()
})

describe('TaskFormDialog', () => {
  it('blocks empty title submission and announces validation error', async () => {
    const onSubmit = vi.fn()
    render(<TaskFormDialog open={true} onClose={vi.fn()} onSubmit={onSubmit} />)

    fireEvent.click(screen.getByRole('button', { name: 'Simpan task' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Judul task wajib diisi.')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits trimmed task fields and closes on Escape', async () => {
    const onSubmit = vi.fn()
    const onClose = vi.fn()
    render(<TaskFormDialog open={true} onClose={onClose} onSubmit={onSubmit} />)

    fireEvent.change(screen.getByLabelText(/Judul task/i), {
      target: { value: '  Kerjakan kuis Kalkulus  ' },
    })
    fireEvent.change(screen.getByLabelText(/Prioritas/i), {
      target: { value: 'high' },
    })
    fireEvent.change(screen.getByLabelText(/Tanggal jatuh tempo/i), {
      target: { value: '2026-12-24' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Simpan task' }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        title: 'Kerjakan kuis Kalkulus',
        description: null,
        status: 'todo',
        priority: 'high',
        due_date: '2026-12-24',
        area_id: null,
        goal_id: null,
      })
    })

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('automatically fills area_id when selecting a goal linked to an area', async () => {
    const onSubmit = vi.fn()
    render(
      <TaskFormDialog
        open={true}
        onClose={vi.fn()}
        onSubmit={onSubmit}
        areas={[
          {
            id: 'area-kuliah',
            user_id: 'u1',
            name: 'Kuliah',
            color: '#3b82f6',
            sort_order: 1,
            created_at: '2026-12-20T00:00:00Z',
          },
        ]}
        goals={[
          {
            id: 'goal-ipk',
            user_id: 'u1',
            area_id: 'area-kuliah',
            title: 'IPK Semester 3.8',
            description: null,
            target_date: null,
            status: 'active',
            created_at: '2026-12-20T00:00:00Z',
            updated_at: '2026-12-20T00:00:00Z',
          },
        ]}
      />,
    )

    fireEvent.change(screen.getByLabelText(/Judul task/i), {
      target: { value: 'Latihan soal UTS' },
    })
    fireEvent.change(screen.getByLabelText(/Goal terkait/i), {
      target: { value: 'goal-ipk' },
    })

    expect(screen.getByLabelText(/Area hidup/i)).toHaveValue('area-kuliah')

    fireEvent.click(screen.getByRole('button', { name: 'Simpan task' }))
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Latihan soal UTS',
          goal_id: 'goal-ipk',
          area_id: 'area-kuliah',
        }),
      )
    })
  })
})
