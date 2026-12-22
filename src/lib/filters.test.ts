import { describe, expect, it } from 'vitest'
import {
  computeKanbanPosition,
  DEFAULT_TASK_FILTERS,
  filterTasks,
  getDeadlineReminders,
  hasActiveFilters,
  parseTaskFilters,
  serializeTaskFilters,
  sortTasks,
} from './filters'
import type { Task } from './types'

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

describe('parseTaskFilters & serializeTaskFilters', () => {
  it('falls back to defaults for unknown query params and omits defaults when serializing', () => {
    const parsed = parseTaskFilters(new URLSearchParams('view=invalid&status=todo&q=kalkulus'))
    expect(parsed).toEqual({
      ...DEFAULT_TASK_FILTERS,
      status: 'todo',
      q: 'kalkulus',
    })
    expect(hasActiveFilters(parsed)).toBe(true)

    const serialized = serializeTaskFilters(parsed)
    expect(serialized.toString()).toBe('q=kalkulus&status=todo')
    expect(serializeTaskFilters(DEFAULT_TASK_FILTERS).toString()).toBe('')
  })
})

describe('filterTasks', () => {
  const today = '2026-12-22'
  const tasks: Task[] = [
    makeTask({
      id: '1',
      title: 'Laporan Basis Data',
      description: 'Normalisasi tabel SQL',
      status: 'in_progress',
      priority: 'high',
      due_date: '2026-12-21',
    }),
    makeTask({
      id: '2',
      title: 'Kuis Kalkulus',
      description: 'Integral lipat dua',
      status: 'todo',
      priority: 'medium',
      due_date: '2026-12-22',
    }),
    makeTask({
      id: '3',
      title: 'Olahraga pagi',
      status: 'done',
      priority: 'low',
      due_date: '2026-12-21',
      completed_at: '2026-12-21T01:00:00Z',
    }),
    makeTask({
      id: '4',
      title: 'Baca buku struktur data',
      status: 'todo',
      priority: 'low',
      due_date: null,
    }),
  ]

  it('combines search query across title/description with status and priority', () => {
    expect(
      filterTasks(tasks, { q: 'sql', status: 'all', priority: 'high', due: 'all' }, today).map(
        (t) => t.id,
      ),
    ).toEqual(['1'])

    expect(
      filterTasks(tasks, { q: '', status: 'todo', priority: 'all', due: 'all' }, today).map(
        (t) => t.id,
      ),
    ).toEqual(['2', '4'])
  })

  it('filters by deadline buckets while excluding completed tasks from overdue/today', () => {
    expect(
      filterTasks(tasks, { q: '', status: 'all', priority: 'all', due: 'overdue' }, today).map(
        (t) => t.id,
      ),
    ).toEqual(['1'])

    expect(
      filterTasks(tasks, { q: '', status: 'all', priority: 'all', due: 'today' }, today).map(
        (t) => t.id,
      ),
    ).toEqual(['2'])

    expect(
      filterTasks(tasks, { q: '', status: 'all', priority: 'all', due: 'no_date' }, today).map(
        (t) => t.id,
      ),
    ).toEqual(['4'])
  })

  it('filters by area_id and goal_id including none', () => {
    const withRelations: Task[] = [
      makeTask({ id: 'r1', title: 'A', area_id: 'area-1', goal_id: 'goal-1' }),
      makeTask({ id: 'r2', title: 'B', area_id: 'area-1', goal_id: null }),
      makeTask({ id: 'r3', title: 'C', area_id: null, goal_id: null }),
    ]
    const base = { q: '', status: 'all' as const, priority: 'all' as const, due: 'all' as const }

    expect(filterTasks(withRelations, { ...base, area: 'area-1' }, today).map((t) => t.id)).toEqual([
      'r1',
      'r2',
    ])
    expect(filterTasks(withRelations, { ...base, area: 'none' }, today).map((t) => t.id)).toEqual([
      'r3',
    ])
    expect(filterTasks(withRelations, { ...base, goal: 'goal-1' }, today).map((t) => t.id)).toEqual([
      'r1',
    ])
    expect(filterTasks(withRelations, { ...base, goal: 'none' }, today).map((t) => t.id)).toEqual([
      'r2',
      'r3',
    ])
  })
})

describe('sortTasks', () => {
  const tasks: Task[] = [
    makeTask({
      id: 'a',
      title: 'Tanpa tenggat',
      priority: 'high',
      due_date: null,
      created_at: '2026-12-22T05:00:00Z',
    }),
    makeTask({
      id: 'b',
      title: 'Tenggat lusa prioritas rendah',
      priority: 'low',
      due_date: '2026-12-24',
      created_at: '2026-12-19T05:00:00Z',
    }),
    makeTask({
      id: 'c',
      title: 'Tenggat besok prioritas menengah',
      priority: 'medium',
      due_date: '2026-12-23',
      created_at: '2026-12-21T05:00:00Z',
    }),
  ]

  it('sorts by due date (nulls last), priority, or newest created_at', () => {
    expect(sortTasks(tasks, 'due').map((t) => t.id)).toEqual(['c', 'b', 'a'])
    expect(sortTasks(tasks, 'priority').map((t) => t.id)).toEqual(['a', 'c', 'b'])
    expect(sortTasks(tasks, 'newest').map((t) => t.id)).toEqual(['a', 'c', 'b'])
  })
})

describe('getDeadlineReminders & computeKanbanPosition', () => {
  it('groups open tasks into overdue, today, and tomorrow', () => {
    const today = '2026-12-22'
    const reminders = getDeadlineReminders(
      [
        makeTask({ id: '1', title: 'Lewat', due_date: '2026-12-20' }),
        makeTask({ id: '2', title: 'Hari ini', due_date: '2026-12-22' }),
        makeTask({ id: '3', title: 'Besok', due_date: '2026-12-23' }),
        makeTask({ id: '4', title: 'Sudah selesai', due_date: '2026-12-20', status: 'done' }),
      ],
      today,
    )
    expect(reminders.overdue).toHaveLength(1)
    expect(reminders.dueToday).toHaveLength(1)
    expect(reminders.dueTomorrow).toHaveLength(1)
    expect(reminders.urgentCount).toBe(2)
    expect(reminders.totalCount).toBe(3)
  })

  it('computes midpoint positions for Kanban insertion', () => {
    const siblings = [{ position: 1000 }, { position: 2000 }]
    expect(computeKanbanPosition([], 0)).toBe(1000)
    expect(computeKanbanPosition(siblings, 0)).toBe(0)
    expect(computeKanbanPosition(siblings, 1)).toBe(1500)
    expect(computeKanbanPosition(siblings, 2)).toBe(3000)
  })
})
