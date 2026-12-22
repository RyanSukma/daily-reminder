import { describe, expect, it } from 'vitest'
import { buildReminderEmail, escapeHtml, groupTasksForDigest } from './reminder-email'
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

describe('reminder-email builder', () => {
  it('escapes HTML entities in user task titles and omits completed tasks', () => {
    const today = '2026-12-22'
    const buckets = groupTasksForDigest(
      [
        makeTask({
          id: '1',
          title: 'Perbaiki tag <script> & "quote"',
          due_date: '2026-12-21',
          priority: 'high',
        }),
        makeTask({ id: '2', title: 'Kuis hari ini', due_date: '2026-12-22' }),
        makeTask({ id: '3', title: 'Tugas besok', due_date: '2026-12-23' }),
        makeTask({ id: '4', title: 'Sudah beres', due_date: '2026-12-21', status: 'done' }),
      ],
      today,
    )

    expect(buckets.overdue).toHaveLength(1)
    expect(buckets.dueToday).toHaveLength(1)
    expect(buckets.dueTomorrow).toHaveLength(1)
    expect(buckets.totalCount).toBe(3)

    const rendered = buildReminderEmail(buckets, today, 'https://progres.vercel.app/', true)
    expect(rendered.subject).toContain('[Uji Coba]')
    expect(rendered.subject).toContain('1 task terlambat')
    expect(rendered.html).toContain('&lt;script&gt; &amp; &quot;quote&quot;')
    expect(rendered.html).not.toContain('<script>')
    expect(rendered.html).toContain('href="https://progres.vercel.app"')
    expect(rendered.text).toContain('Kuis hari ini')
  })

  it('escapes individual special characters', () => {
    expect(escapeHtml(`<a>&"'`)).toBe('&lt;a&gt;&amp;&quot;&#39;')
  })

  it('includes uncompleted scheduled daily tasks for today in the morning digest', () => {
    // 2026-12-22 is Tuesday (ISO 2)
    const buckets = groupTasksForDigest(
      [],
      '2026-12-22',
      [
        {
          id: 'dt-1',
          user_id: 'u1',
          title: 'Olahraga & peregangan',
          area_id: null,
          days_of_week: [1, 2, 3, 4, 5],
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
        },
        {
          id: 'dt-2',
          user_id: 'u1',
          title: 'Sudah dicentang',
          area_id: null,
          days_of_week: [1, 2, 3, 4, 5, 6, 7],
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
        },
      ],
      [{ daily_task_id: 'dt-2', completed_on: '2026-12-22' }],
    )

    expect(buckets.dailyToday).toEqual([{ id: 'dt-1', title: 'Olahraga & peregangan' }])
    const email = buildReminderEmail(buckets, '2026-12-22', 'https://progres.vercel.app')
    expect(email.subject).toContain('1 task harian tetap hari ini')
    expect(email.html).toContain('Olahraga &amp; peregangan')
  })
})
