import { beforeEach, describe, expect, it } from 'vitest'
import {
  createAreaRecord,
  createDailyTaskRecord,
  createGoalRecord,
  createTaskRecord,
  deleteAreaRecord,
  deleteDailyTaskRecord,
  deleteGoalRecord,
  deleteTaskRecord,
  fetchAreas,
  fetchDailyTaskLogs,
  fetchDailyTasks,
  fetchGoals,
  fetchMonthlyReviews,
  fetchTasks,
  fetchUserSettings,
  fetchWeeklyReviews,
  reorderAreasRecords,
  setDailyTaskCompletionRecord,
  updateAreaRecord,
  updateDailyTaskRecord,
  updateGoalRecord,
  updateTaskRecord,
  upsertMonthlyReviewRecord,
  upsertUserSettingsRecord,
  upsertWeeklyReviewRecord,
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

  it('manages area & goal CRUD, reordering, and cascades set-null on delete', async () => {
    const area = await createAreaRecord({ name: 'Organisasi', color: '#14b8a6' }, true)
    const updatedArea = await updateAreaRecord(area.id, { name: 'Organisasi Kampus' }, true)
    expect(updatedArea.name).toBe('Organisasi Kampus')

    const allAreas = await fetchAreas(true)
    const reversedIds = [...allAreas].reverse().map((a) => a.id)
    await reorderAreasRecords(reversedIds, true)
    const reordered = await fetchAreas(true)
    expect(reordered[0].id).toBe(area.id)

    const goal = await createGoalRecord(
      {
        title: 'Lulus tepat waktu',
        description: 'Selesaikan seluruh SKS wajib',
        area_id: area.id,
        target_date: '2027-06-30',
        status: 'active',
      },
      true,
    )
    const updatedGoal = await updateGoalRecord(goal.id, { title: 'Lulus cumlaude' }, true)
    expect(updatedGoal.title).toBe('Lulus cumlaude')

    const linkedTask = await createTaskRecord(
      {
        title: 'Bimbingan bab 1',
        description: null,
        status: 'todo',
        priority: 'high',
        due_date: null,
        area_id: area.id,
        goal_id: goal.id,
      },
      true,
    )

    // Deleting an area sets area_id to null on linked goals and tasks without deleting them.
    await deleteAreaRecord(area.id, true)
    expect((await fetchGoals(true))[0].area_id).toBeNull()
    expect((await fetchTasks(true))[0].area_id).toBeNull()

    // Deleting a goal sets goal_id to null on linked tasks without deleting the tasks.
    await deleteGoalRecord(goal.id, true)
    expect(await fetchGoals(true)).toHaveLength(0)
    const remainingTask = (await fetchTasks(true)).find((t) => t.id === linkedTask.id)
    expect(remainingTask?.goal_id).toBeNull()
  })

  it('upserts weekly and monthly reviews uniquely by week_start and month', async () => {
    await upsertWeeklyReviewRecord(
      {
        week_start: '2026-12-21',
        progress: 'Bab 1 beres',
        regress: 'Kurang tidur',
        next_plan: 'Tidur jam 22.30',
        score: 4,
      },
      null,
      true,
    )
    await upsertWeeklyReviewRecord(
      {
        week_start: '2026-12-21',
        progress: 'Bab 1 dan 2 beres',
        regress: 'Kurang tidur',
        next_plan: 'Tidur jam 22.30',
        score: 5,
      },
      null,
      true,
    )
    const weekly = await fetchWeeklyReviews(true)
    expect(weekly).toHaveLength(1)
    expect(weekly[0]).toMatchObject({ progress: 'Bab 1 dan 2 beres', score: 5 })

    await upsertMonthlyReviewRecord(
      {
        month: '2026-12-01',
        achievements: 'Lulus praktikum',
        shortcomings: 'Olahraga belum rutin',
        next_focus: 'Lari 3x seminggu',
      },
      null,
      true,
    )
    const monthly = await fetchMonthlyReviews(true)
    expect(monthly).toHaveLength(1)
    expect(monthly[0].achievements).toBe('Lulus praktikum')
  })

  it('reads default user_settings and persists email_reminder toggle', async () => {
    const initial = await fetchUserSettings(null, true)
    expect(initial.email_reminder).toBe(true)
    expect(initial.timezone).toBe('Asia/Jakarta')

    const toggled = await upsertUserSettingsRecord({ email_reminder: false }, null, true)
    expect(toggled.email_reminder).toBe(false)
    expect((await fetchUserSettings(null, true)).email_reminder).toBe(false)
  })

  it('creates, logs daily completions, updates, and deletes daily tasks with cascading log cleanup', async () => {
    const area = await createAreaRecord({ name: 'KesehatanTest', color: '#22c55e' }, true)
    const daily = await createDailyTaskRecord(
      { title: 'Minum air 2L', area_id: area.id, days_of_week: [1, 2, 3, 4, 5] },
      true,
    )
    expect(daily.days_of_week).toEqual([1, 2, 3, 4, 5])

    await setDailyTaskCompletionRecord(daily.id, '2026-12-22', true, null, true)
    await setDailyTaskCompletionRecord(daily.id, '2026-12-22', true, null, true)
    expect(await fetchDailyTaskLogs(true)).toHaveLength(1)

    const updated = await updateDailyTaskRecord(
      daily.id,
      { title: 'Minum air 2.5L', days_of_week: [1, 2, 3, 4, 5, 6, 7] },
      true,
    )
    expect(updated.title).toBe('Minum air 2.5L')
    expect(updated.days_of_week).toHaveLength(7)

    // Deleting the linked area clears area_id without removing the daily task.
    await deleteAreaRecord(area.id, true)
    expect((await fetchDailyTasks(true))[0].area_id).toBeNull()

    await setDailyTaskCompletionRecord(daily.id, '2026-12-22', false, null, true)
    expect(await fetchDailyTaskLogs(true)).toHaveLength(0)

    await setDailyTaskCompletionRecord(daily.id, '2026-12-21', true, null, true)
    await deleteDailyTaskRecord(daily.id, true)
    expect(await fetchDailyTasks(true)).toHaveLength(0)
    expect(await fetchDailyTaskLogs(true)).toHaveLength(0)
  })
})
