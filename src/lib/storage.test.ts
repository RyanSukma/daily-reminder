import { beforeEach, describe, expect, it } from 'vitest'
import {
  createTaskRecord,
  deleteTaskRecord,
  fetchAreas,
  fetchTasks,
  updateTaskRecord,
} from './storage'

describe('local preview storage', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('seeds the 6 default life areas in sort order', async () => {
    const areas = await fetchAreas(true)
    expect(areas.map((a) => a.name)).toEqual([
      'Kuliah',
      'Kesehatan',
      'Keuangan',
      'Karier',
      'Relasi',
      'Pengembangan Diri',
    ])
  })

  it('creates, updates completed_at on done transitions, and deletes tasks', async () => {
    const created = await createTaskRecord(
      {
        title: '  Laporan Praktikum  ',
        description: '  Bab 1 sampai 3 ',
        status: 'todo',
        priority: 'high',
        due_date: '2026-12-23',
      },
      true,
    )

    expect(created.title).toBe('Laporan Praktikum')
    expect(created.description).toBe('Bab 1 sampai 3')
    expect(created.completed_at).toBeNull()

    const finished = await updateTaskRecord(created.id, { status: 'done' }, true)
    expect(finished.status).toBe('done')
    expect(finished.completed_at).not.toBeNull()

    const reopened = await updateTaskRecord(created.id, { status: 'in_progress' }, true)
    expect(reopened.completed_at).toBeNull()

    await deleteTaskRecord(created.id, true)
    expect(await fetchTasks(true)).toHaveLength(0)
  })
})
