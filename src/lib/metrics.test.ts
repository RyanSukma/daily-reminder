import { describe, expect, it } from 'vitest'
import { isOverdue, periodStats, progressPercent } from './metrics'
import type { Task } from './types'

type T = Pick<Task, 'status' | 'due_date' | 'completed_at' | 'created_at'>

const task = (overrides: Partial<T>): T => ({
  status: 'todo',
  due_date: null,
  completed_at: null,
  created_at: '2026-12-21T02:00:00Z',
  ...overrides,
})

describe('isOverdue', () => {
  it('flags open tasks past their deadline only', () => {
    expect(isOverdue(task({ due_date: '2026-12-20' }), '2026-12-21')).toBe(true)
    expect(isOverdue(task({ due_date: '2026-12-21' }), '2026-12-21')).toBe(false)
    expect(isOverdue(task({ due_date: '2026-12-20', status: 'done' }), '2026-12-21')).toBe(false)
    expect(isOverdue(task({}), '2026-12-21')).toBe(false)
  })
})

describe('periodStats', () => {
  const week = ['2026-12-21', '2026-12-27'] as const

  it('splits completions into on time, late, and no deadline', () => {
    const tasks = [
      task({ status: 'done', due_date: '2026-12-23', completed_at: '2026-12-23T10:00:00Z' }),
      task({ status: 'done', due_date: '2026-12-22', completed_at: '2026-12-24T10:00:00Z' }),
      task({ status: 'done', completed_at: '2026-12-25T10:00:00Z' }),
      task({ status: 'done', due_date: '2026-12-10', completed_at: '2026-12-10T10:00:00Z', created_at: '2026-12-01T00:00:00Z' }),
    ]
    const s = periodStats(tasks, ...week, '2026-12-27')
    expect(s).toMatchObject({ completed: 3, onTime: 1, late: 1, noDeadline: 1, created: 3 })
  })

  it('uses the WIB date of completion', () => {
    // 17:30 UTC on the 23rd is 00:30 WIB on the 24th, one day after the deadline
    const tasks = [task({ status: 'done', due_date: '2026-12-23', completed_at: '2026-12-23T17:30:00Z' })]
    expect(periodStats(tasks, ...week, '2026-12-27')).toMatchObject({ onTime: 0, late: 1 })
  })

  it('counts open tasks overdue as of the given date', () => {
    const tasks = [task({ due_date: '2026-12-22' }), task({ due_date: '2026-12-30' })]
    expect(periodStats(tasks, ...week, '2026-12-27').overdue).toBe(1)
  })
})

describe('progressPercent', () => {
  it('is 0 for no tasks and rounds otherwise', () => {
    expect(progressPercent([])).toBe(0)
    expect(progressPercent([{ status: 'done' }, { status: 'todo' }])).toBe(50)
    expect(progressPercent([{ status: 'done' }, { status: 'todo' }, { status: 'in_progress' }])).toBe(33)
  })
})
