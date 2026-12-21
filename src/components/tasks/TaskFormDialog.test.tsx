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
      })
    })

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
