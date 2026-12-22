import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Task } from '../lib/types'
import { ReminderBanner } from './ReminderBanner'

function makeTask(overrides: Partial<Task> & { id: string; title: string }): Task {
  return {
    user_id: 'u1',
    description: null,
    status: 'todo',
    priority: 'medium',
    due_date: null,
    area_id: null,
    goal_id: null,
    position: 0,
    completed_at: null,
    created_at: '2026-12-20T08:00:00Z',
    updated_at: '2026-12-20T08:00:00Z',
    ...overrides,
  }
}

describe('ReminderBanner', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders nothing when no tasks are overdue, due today, or due tomorrow', () => {
    const { container } = render(
      <MemoryRouter>
        <ReminderBanner
          today="2026-12-22"
          tasks={[makeTask({ id: '1', title: 'Minggu depan', due_date: '2026-12-29' })]}
        />
      </MemoryRouter>,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('shows overdue, today, and tomorrow filter links and supports session dismissal', () => {
    render(
      <MemoryRouter>
        <ReminderBanner
          today="2026-12-22"
          tasks={[
            makeTask({ id: '1', title: 'Kemarin', due_date: '2026-12-21' }),
            makeTask({ id: '2', title: 'Hari ini', due_date: '2026-12-22' }),
            makeTask({ id: '3', title: 'Besok', due_date: '2026-12-23' }),
          ]}
        />
      </MemoryRouter>,
    )

    expect(screen.getByRole('link', { name: 'Terlambat (1)' })).toHaveAttribute(
      'href',
      '/task?due=overdue',
    )
    expect(screen.getByRole('link', { name: 'Jatuh tempo hari ini (1)' })).toHaveAttribute(
      'href',
      '/task?due=today',
    )
    expect(screen.getByRole('link', { name: 'Jatuh tempo besok (1)' })).toHaveAttribute(
      'href',
      '/task?due=tomorrow',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Sembunyikan' }))
    expect(screen.queryByLabelText('Pengingat tenggat waktu')).not.toBeInTheDocument()
  })

  it('prompts for unfilled weekly review on Monday and monthly review on day 1 to 3', () => {
    // 2027-01-03 is Sunday and day 3 of January -> both Dec 28 week and Dec 2026 month are due
    render(
      <MemoryRouter>
        <ReminderBanner today="2027-01-03" tasks={[]} weeklyReviews={[]} monthlyReviews={[]} />
      </MemoryRouter>,
    )

    expect(screen.getByRole('link', { name: /Isi review minggu/i })).toHaveAttribute(
      'href',
      '/review?tab=mingguan&week=2026-12-28',
    )
    expect(screen.getByRole('link', { name: /Isi evaluasi/i })).toHaveAttribute(
      'href',
      '/review?tab=bulanan&month=2026-12-01',
    )
  })
})
