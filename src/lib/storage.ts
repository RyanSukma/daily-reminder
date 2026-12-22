import { normalizeWeekdays } from './daily-tasks'
import { supabase } from './supabase'
import type {
  Area,
  AreaInput,
  AreaPatch,
  DailyTask,
  DailyTaskInput,
  DailyTaskLog,
  DailyTaskPatch,
  DateString,
  Goal,
  GoalInput,
  GoalPatch,
  MonthlyReview,
  MonthlyReviewInput,
  Task,
  TaskInput,
  TaskPatch,
  UserSettings,
  UserSettingsPatch,
  WeeklyReview,
  WeeklyReviewInput,
} from './types'

const PREVIEW_TASKS_KEY = 'progres.preview.tasks'
const PREVIEW_AREAS_KEY = 'progres.preview.areas'
const PREVIEW_GOALS_KEY = 'progres.preview.goals'
const PREVIEW_DAILY_TASKS_KEY = 'progres.preview.daily_tasks'
const PREVIEW_DAILY_TASK_LOGS_KEY = 'progres.preview.daily_task_logs'
const PREVIEW_WEEKLY_REVIEWS_KEY = 'progres.preview.weekly_reviews'
const PREVIEW_MONTHLY_REVIEWS_KEY = 'progres.preview.monthly_reviews'
const PREVIEW_USER_SETTINGS_KEY = 'progres.preview.user_settings'
const PREVIEW_AREAS_INITIALIZED_KEY = 'progres.preview.areas.initialized'
export const PREVIEW_USER_ID = 'local-preview-user'

const DEFAULT_AREAS: Omit<Area, 'id' | 'user_id' | 'created_at'>[] = [
  { name: 'Kuliah', color: '#3b82f6', sort_order: 1 },
  { name: 'Kesehatan', color: '#22c55e', sort_order: 2 },
  { name: 'Keuangan', color: '#eab308', sort_order: 3 },
  { name: 'Karier', color: '#a855f7', sort_order: 4 },
  { name: 'Relasi', color: '#ec4899', sort_order: 5 },
  { name: 'Pengembangan Diri', color: '#f97316', sort_order: 6 },
]

function readJsonList<T>(key: string): T[] {
  const raw = window.localStorage.getItem(key)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

function writeJsonList<T>(key: string, items: T[]): void {
  window.localStorage.setItem(key, JSON.stringify(items))
}

function ensurePreviewAreas(): Area[] {
  const initialized = window.localStorage.getItem(PREVIEW_AREAS_INITIALIZED_KEY) === '1'
  const existing = readJsonList<Area>(PREVIEW_AREAS_KEY)
  if (initialized || existing.length > 0) {
    if (!initialized) {
      window.localStorage.setItem(PREVIEW_AREAS_INITIALIZED_KEY, '1')
    }
    return existing
  }
  const now = new Date().toISOString()
  const seeded: Area[] = DEFAULT_AREAS.map((area, index) => ({
    id: `preview-area-${index + 1}`,
    user_id: PREVIEW_USER_ID,
    name: area.name,
    color: area.color,
    sort_order: area.sort_order,
    created_at: now,
  }))
  writeJsonList(PREVIEW_AREAS_KEY, seeded)
  window.localStorage.setItem(PREVIEW_AREAS_INITIALIZED_KEY, '1')
  return seeded
}

export async function fetchAreas(isPreview: boolean): Promise<Area[]> {
  if (isPreview) {
    return ensurePreviewAreas().sort((a, b) => a.sort_order - b.sort_order)
  }
  const { data, error } = await supabase
    .from('areas')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  return (data ?? []) as Area[]
}

export async function createAreaRecord(input: AreaInput, isPreview: boolean): Promise<Area> {
  if (isPreview) {
    const areas = ensurePreviewAreas()
    const maxOrder = areas.reduce((max, item) => Math.max(max, item.sort_order), 0)
    const next: Area = {
      id: crypto.randomUUID(),
      user_id: PREVIEW_USER_ID,
      name: input.name.trim(),
      color: input.color,
      sort_order: input.sort_order ?? maxOrder + 1,
      created_at: new Date().toISOString(),
    }
    writeJsonList(PREVIEW_AREAS_KEY, [...areas, next])
    return next
  }

  let sortOrder = input.sort_order
  if (sortOrder === undefined) {
    const { data: lastRow } = await supabase
      .from('areas')
      .select('sort_order')
      .order('sort_order', { ascending: false })
      .limit(1)
      .maybeSingle()
    sortOrder = ((lastRow as { sort_order?: number } | null)?.sort_order ?? 0) + 1
  }

  const { data, error } = await supabase
    .from('areas')
    .insert({
      name: input.name.trim(),
      color: input.color,
      sort_order: sortOrder,
    })
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data as Area
}

export async function updateAreaRecord(
  id: string,
  patch: AreaPatch,
  isPreview: boolean,
): Promise<Area> {
  if (isPreview) {
    const areas = ensurePreviewAreas()
    const idx = areas.findIndex((a) => a.id === id)
    if (idx === -1) throw new Error('Area hidup tidak ditemukan.')
    const updated: Area = {
      ...areas[idx],
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.color !== undefined ? { color: patch.color } : {}),
      ...(patch.sort_order !== undefined ? { sort_order: patch.sort_order } : {}),
    }
    const copy = [...areas]
    copy[idx] = updated
    writeJsonList(PREVIEW_AREAS_KEY, copy)
    return updated
  }

  const cleanPatch: Record<string, unknown> = {}
  if (patch.name !== undefined) cleanPatch.name = patch.name.trim()
  if (patch.color !== undefined) cleanPatch.color = patch.color
  if (patch.sort_order !== undefined) cleanPatch.sort_order = patch.sort_order

  const { data, error } = await supabase
    .from('areas')
    .update(cleanPatch)
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data as Area
}

export async function reorderAreasRecords(orderedIds: string[], isPreview: boolean): Promise<void> {
  if (isPreview) {
    const areas = ensurePreviewAreas()
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx + 1]))
    const next = areas.map((area) => ({
      ...area,
      sort_order: orderMap.get(area.id) ?? area.sort_order,
    }))
    writeJsonList(PREVIEW_AREAS_KEY, next)
    return
  }

  const updates = orderedIds.map((id, index) =>
    supabase
      .from('areas')
      .update({ sort_order: index + 1 })
      .eq('id', id),
  )
  const results = await Promise.all(updates)
  const failed = results.find((res) => res.error)
  if (failed?.error) throw new Error(failed.error.message)
}

export async function deleteAreaRecord(id: string, isPreview: boolean): Promise<void> {
  if (isPreview) {
    const areas = ensurePreviewAreas().filter((a) => a.id !== id)
    writeJsonList(PREVIEW_AREAS_KEY, areas)

    // Mirror Postgres `on delete set null` on goals and tasks.
    const goals = readJsonList<Goal>(PREVIEW_GOALS_KEY).map((g) =>
      g.area_id === id ? { ...g, area_id: null } : g,
    )
    writeJsonList(PREVIEW_GOALS_KEY, goals)

    const tasks = readJsonList<Task>(PREVIEW_TASKS_KEY).map((t) =>
      t.area_id === id ? { ...t, area_id: null } : t,
    )
    writeJsonList(PREVIEW_TASKS_KEY, tasks)

    const dailyTasks = readJsonList<DailyTask>(PREVIEW_DAILY_TASKS_KEY).map((dt) =>
      dt.area_id === id ? { ...dt, area_id: null } : dt,
    )
    writeJsonList(PREVIEW_DAILY_TASKS_KEY, dailyTasks)
    return
  }

  const { error } = await supabase.from('areas').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export async function fetchGoals(isPreview: boolean): Promise<Goal[]> {
  if (isPreview) {
    return readJsonList<Goal>(PREVIEW_GOALS_KEY).sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    )
  }
  const { data, error } = await supabase
    .from('goals')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as Goal[]
}

export async function createGoalRecord(input: GoalInput, isPreview: boolean): Promise<Goal> {
  if (isPreview) {
    const now = new Date().toISOString()
    const goals = readJsonList<Goal>(PREVIEW_GOALS_KEY)
    const next: Goal = {
      id: crypto.randomUUID(),
      user_id: PREVIEW_USER_ID,
      area_id: input.area_id || null,
      title: input.title.trim(),
      description: input.description?.trim() ? input.description.trim() : null,
      target_date: input.target_date || null,
      status: input.status,
      created_at: now,
      updated_at: now,
    }
    writeJsonList(PREVIEW_GOALS_KEY, [next, ...goals])
    return next
  }

  const payload = {
    area_id: input.area_id || null,
    title: input.title.trim(),
    description: input.description?.trim() ? input.description.trim() : null,
    target_date: input.target_date || null,
    status: input.status,
  }
  const { data, error } = await supabase.from('goals').insert(payload).select('*').single()
  if (error) throw new Error(error.message)
  return data as Goal
}

export async function updateGoalRecord(
  id: string,
  patch: GoalPatch,
  isPreview: boolean,
): Promise<Goal> {
  if (isPreview) {
    const goals = readJsonList<Goal>(PREVIEW_GOALS_KEY)
    const idx = goals.findIndex((g) => g.id === id)
    if (idx === -1) throw new Error('Goal tidak ditemukan.')
    const current = goals[idx]
    const updated: Goal = {
      ...current,
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.description !== undefined
        ? { description: patch.description?.trim() ? patch.description.trim() : null }
        : {}),
      ...(patch.area_id !== undefined ? { area_id: patch.area_id || null } : {}),
      ...(patch.target_date !== undefined ? { target_date: patch.target_date || null } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      updated_at: new Date().toISOString(),
    }
    const copy = [...goals]
    copy[idx] = updated
    writeJsonList(PREVIEW_GOALS_KEY, copy)
    return updated
  }

  const cleanPatch: Record<string, unknown> = {}
  if (patch.title !== undefined) cleanPatch.title = patch.title.trim()
  if (patch.description !== undefined) {
    cleanPatch.description = patch.description?.trim() ? patch.description.trim() : null
  }
  if (patch.area_id !== undefined) cleanPatch.area_id = patch.area_id || null
  if (patch.target_date !== undefined) cleanPatch.target_date = patch.target_date || null
  if (patch.status !== undefined) cleanPatch.status = patch.status

  const { data, error } = await supabase
    .from('goals')
    .update(cleanPatch)
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data as Goal
}

export async function deleteGoalRecord(id: string, isPreview: boolean): Promise<void> {
  if (isPreview) {
    const goals = readJsonList<Goal>(PREVIEW_GOALS_KEY).filter((g) => g.id !== id)
    writeJsonList(PREVIEW_GOALS_KEY, goals)

    // Mirror Postgres `on delete set null` on tasks referencing this goal.
    const tasks = readJsonList<Task>(PREVIEW_TASKS_KEY).map((t) =>
      t.goal_id === id ? { ...t, goal_id: null } : t,
    )
    writeJsonList(PREVIEW_TASKS_KEY, tasks)
    return
  }

  const { error } = await supabase.from('goals').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export async function fetchTasks(isPreview: boolean): Promise<Task[]> {
  if (isPreview) {
    return readJsonList<Task>(PREVIEW_TASKS_KEY).sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    )
  }
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as Task[]
}

export async function createTaskRecord(input: TaskInput, isPreview: boolean): Promise<Task> {
  if (isPreview) {
    const now = new Date().toISOString()
    const tasks = readJsonList<Task>(PREVIEW_TASKS_KEY)
    const next: Task = {
      id: crypto.randomUUID(),
      user_id: PREVIEW_USER_ID,
      title: input.title.trim(),
      description: input.description?.trim() ? input.description.trim() : null,
      status: input.status,
      priority: input.priority,
      due_date: input.due_date || null,
      area_id: input.area_id || null,
      goal_id: input.goal_id || null,
      position: Date.now(),
      completed_at: input.status === 'done' ? now : null,
      created_at: now,
      updated_at: now,
    }
    writeJsonList(PREVIEW_TASKS_KEY, [next, ...tasks])
    return next
  }

  const payload = {
    title: input.title.trim(),
    description: input.description?.trim() ? input.description.trim() : null,
    status: input.status,
    priority: input.priority,
    due_date: input.due_date || null,
    area_id: input.area_id || null,
    goal_id: input.goal_id || null,
  }
  const { data, error } = await supabase.from('tasks').insert(payload).select('*').single()
  if (error) throw new Error(error.message)
  return data as Task
}

export async function updateTaskRecord(
  id: string,
  patch: TaskPatch,
  isPreview: boolean,
): Promise<Task> {
  if (isPreview) {
    const tasks = readJsonList<Task>(PREVIEW_TASKS_KEY)
    const idx = tasks.findIndex((t) => t.id === id)
    if (idx === -1) throw new Error('Task tidak ditemukan.')
    const current = tasks[idx]
    const now = new Date().toISOString()
    const nextStatus = patch.status ?? current.status

    // Mirror the Postgres tasks_before_write trigger for completed_at.
    let completedAt = current.completed_at
    if (nextStatus === 'done' && current.status !== 'done') {
      completedAt = now
    } else if (nextStatus !== 'done') {
      completedAt = null
    }

    const updated: Task = {
      ...current,
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.description !== undefined
        ? { description: patch.description?.trim() ? patch.description.trim() : null }
        : {}),
      status: nextStatus,
      priority: patch.priority ?? current.priority,
      ...(patch.due_date !== undefined ? { due_date: patch.due_date || null } : {}),
      ...(patch.area_id !== undefined ? { area_id: patch.area_id || null } : {}),
      ...(patch.goal_id !== undefined ? { goal_id: patch.goal_id || null } : {}),
      ...(patch.position !== undefined ? { position: patch.position } : {}),
      completed_at: completedAt,
      updated_at: now,
    }
    const copy = [...tasks]
    copy[idx] = updated
    writeJsonList(PREVIEW_TASKS_KEY, copy)
    return updated
  }

  const cleanPatch: Record<string, unknown> = {}
  if (patch.title !== undefined) cleanPatch.title = patch.title.trim()
  if (patch.description !== undefined) {
    cleanPatch.description = patch.description?.trim() ? patch.description.trim() : null
  }
  if (patch.status !== undefined) cleanPatch.status = patch.status
  if (patch.priority !== undefined) cleanPatch.priority = patch.priority
  if (patch.due_date !== undefined) cleanPatch.due_date = patch.due_date || null
  if (patch.area_id !== undefined) cleanPatch.area_id = patch.area_id || null
  if (patch.goal_id !== undefined) cleanPatch.goal_id = patch.goal_id || null
  if (patch.position !== undefined) cleanPatch.position = patch.position

  const { data, error } = await supabase
    .from('tasks')
    .update(cleanPatch)
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data as Task
}

export async function deleteTaskRecord(id: string, isPreview: boolean): Promise<void> {
  if (isPreview) {
    const tasks = readJsonList<Task>(PREVIEW_TASKS_KEY)
    writeJsonList(
      PREVIEW_TASKS_KEY,
      tasks.filter((t) => t.id !== id),
    )
    return
  }
  const { error } = await supabase.from('tasks').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

function cleanText(val: string | null | undefined): string | null {
  if (!val) return null
  const trimmed = val.trim()
  return trimmed.length > 0 ? trimmed : null
}

export async function fetchWeeklyReviews(isPreview: boolean): Promise<WeeklyReview[]> {
  if (isPreview) {
    return readJsonList<WeeklyReview>(PREVIEW_WEEKLY_REVIEWS_KEY).sort((a, b) =>
      b.week_start.localeCompare(a.week_start),
    )
  }
  const { data, error } = await supabase
    .from('weekly_reviews')
    .select('*')
    .order('week_start', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as WeeklyReview[]
}

export async function upsertWeeklyReviewRecord(
  input: WeeklyReviewInput,
  userId: string | null,
  isPreview: boolean,
): Promise<WeeklyReview> {
  const payload = {
    week_start: input.week_start,
    progress: cleanText(input.progress),
    regress: cleanText(input.regress),
    next_plan: cleanText(input.next_plan),
    score: input.score,
  }

  if (isPreview) {
    const now = new Date().toISOString()
    const list = readJsonList<WeeklyReview>(PREVIEW_WEEKLY_REVIEWS_KEY)
    const idx = list.findIndex((r) => r.week_start === input.week_start)
    if (idx !== -1) {
      const updated: WeeklyReview = {
        ...list[idx],
        ...payload,
        updated_at: now,
      }
      const copy = [...list]
      copy[idx] = updated
      writeJsonList(PREVIEW_WEEKLY_REVIEWS_KEY, copy)
      return updated
    }
    const created: WeeklyReview = {
      id: crypto.randomUUID(),
      user_id: PREVIEW_USER_ID,
      ...payload,
      created_at: now,
      updated_at: now,
    }
    writeJsonList(PREVIEW_WEEKLY_REVIEWS_KEY, [created, ...list])
    return created
  }

  if (!userId) throw new Error('Sesi pengguna tidak ditemukan.')
  const { data, error } = await supabase
    .from('weekly_reviews')
    .upsert({ user_id: userId, ...payload }, { onConflict: 'user_id,week_start' })
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data as WeeklyReview
}

export async function fetchMonthlyReviews(isPreview: boolean): Promise<MonthlyReview[]> {
  if (isPreview) {
    return readJsonList<MonthlyReview>(PREVIEW_MONTHLY_REVIEWS_KEY).sort((a, b) =>
      b.month.localeCompare(a.month),
    )
  }
  const { data, error } = await supabase
    .from('monthly_reviews')
    .select('*')
    .order('month', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as MonthlyReview[]
}

export async function upsertMonthlyReviewRecord(
  input: MonthlyReviewInput,
  userId: string | null,
  isPreview: boolean,
): Promise<MonthlyReview> {
  const payload = {
    month: input.month,
    achievements: cleanText(input.achievements),
    shortcomings: cleanText(input.shortcomings),
    next_focus: cleanText(input.next_focus),
  }

  if (isPreview) {
    const now = new Date().toISOString()
    const list = readJsonList<MonthlyReview>(PREVIEW_MONTHLY_REVIEWS_KEY)
    const idx = list.findIndex((r) => r.month === input.month)
    if (idx !== -1) {
      const updated: MonthlyReview = {
        ...list[idx],
        ...payload,
        updated_at: now,
      }
      const copy = [...list]
      copy[idx] = updated
      writeJsonList(PREVIEW_MONTHLY_REVIEWS_KEY, copy)
      return updated
    }
    const created: MonthlyReview = {
      id: crypto.randomUUID(),
      user_id: PREVIEW_USER_ID,
      ...payload,
      created_at: now,
      updated_at: now,
    }
    writeJsonList(PREVIEW_MONTHLY_REVIEWS_KEY, [created, ...list])
    return created
  }

  if (!userId) throw new Error('Sesi pengguna tidak ditemukan.')
  const { data, error } = await supabase
    .from('monthly_reviews')
    .upsert({ user_id: userId, ...payload }, { onConflict: 'user_id,month' })
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data as MonthlyReview
}

function defaultUserSettings(userId: string): UserSettings {
  const now = new Date().toISOString()
  return {
    user_id: userId,
    email_reminder: true,
    timezone: 'Asia/Jakarta',
    last_reminder_sent_on: null,
    created_at: now,
    updated_at: now,
  }
}

function formatSettingsTableError(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('user_settings') && (lower.includes('does not exist') || lower.includes('could not find'))) {
    return 'Tabel user_settings belum dibuat di Supabase. Jalankan file supabase/migrations/0002_reminders.sql di SQL Editor.'
  }
  return message
}

export async function fetchUserSettings(
  userId: string | null,
  isPreview: boolean,
): Promise<UserSettings> {
  if (isPreview) {
    const raw = window.localStorage.getItem(PREVIEW_USER_SETTINGS_KEY)
    if (raw) {
      try {
        return JSON.parse(raw) as UserSettings
      } catch {
        // Re-create default settings when local preview JSON is invalid.
      }
    }
    const seeded = defaultUserSettings(PREVIEW_USER_ID)
    window.localStorage.setItem(PREVIEW_USER_SETTINGS_KEY, JSON.stringify(seeded))
    return seeded
  }

  if (!userId) return defaultUserSettings('anon')
  const { data, error } = await supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw new Error(formatSettingsTableError(error.message))
  if (!data) return defaultUserSettings(userId)
  return data as UserSettings
}

export async function upsertUserSettingsRecord(
  patch: UserSettingsPatch,
  userId: string | null,
  isPreview: boolean,
): Promise<UserSettings> {
  if (isPreview) {
    const current = await fetchUserSettings(PREVIEW_USER_ID, true)
    const updated: UserSettings = {
      ...current,
      ...(patch.email_reminder !== undefined ? { email_reminder: patch.email_reminder } : {}),
      ...(patch.timezone !== undefined ? { timezone: patch.timezone } : {}),
      updated_at: new Date().toISOString(),
    }
    window.localStorage.setItem(PREVIEW_USER_SETTINGS_KEY, JSON.stringify(updated))
    return updated
  }

  if (!userId) throw new Error('Sesi pengguna tidak ditemukan.')
  const { data, error } = await supabase
    .from('user_settings')
    .upsert(
      {
        user_id: userId,
        ...(patch.email_reminder !== undefined ? { email_reminder: patch.email_reminder } : {}),
        ...(patch.timezone !== undefined ? { timezone: patch.timezone } : {}),
      },
      { onConflict: 'user_id' },
    )
    .select('*')
    .single()

  if (error) throw new Error(formatSettingsTableError(error.message))
  return data as UserSettings
}

export interface TestReminderResult {
  recipient: string
  totalTasksInDigest: number
}

export async function invokeTestReminderEmail(isPreview: boolean): Promise<TestReminderResult> {
  if (isPreview) {
    throw new Error(
      'Pengiriman email uji membutuhkan koneksi akun Supabase Cloud dan Edge Function daily-reminder.',
    )
  }

  const { data, error } = await supabase.functions.invoke('daily-reminder', {
    body: { testSelf: true },
  })

  if (error) {
    let serverMessage: string | null = null
    const context = (error as { context?: Response }).context
    if (context && typeof context.json === 'function') {
      try {
        const errPayload = (await context.json()) as { error?: string } | null
        if (errPayload?.error) {
          serverMessage = errPayload.error
        }
      } catch {
        // Ignore JSON parse errors on non-JSON gateway responses.
      }
    }
    if (serverMessage) {
      throw new Error(serverMessage)
    }
    throw new Error(
      `Gagal memanggil Edge Function daily-reminder (${error.message}). Pastikan fungsi daily-reminder sudah di-deploy di Supabase dan opsi Verify JWT dimatikan.`,
    )
  }

  const payload = data as { error?: string; recipient?: string; totalTasksInDigest?: number } | null
  if (payload?.error) {
    throw new Error(payload.error)
  }

  return {
    recipient: payload?.recipient ?? 'email akun kamu',
    totalTasksInDigest: payload?.totalTasksInDigest ?? 0,
  }
}

function formatDailyTasksTableError(message: string): string {
  const lower = message.toLowerCase()
  if (
    (lower.includes('daily_tasks') || lower.includes('daily_task_logs')) &&
    (lower.includes('does not exist') || lower.includes('could not find'))
  ) {
    return 'Tabel daily_tasks belum dibuat di Supabase. Jalankan file supabase/migrations/0004_daily_tasks.sql di SQL Editor.'
  }
  return message
}

export async function fetchDailyTasks(isPreview: boolean): Promise<DailyTask[]> {
  if (isPreview) {
    return readJsonList<DailyTask>(PREVIEW_DAILY_TASKS_KEY)
      .map((dt) => ({ ...dt, days_of_week: normalizeWeekdays(dt.days_of_week) }))
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
  }
  const { data, error } = await supabase
    .from('daily_tasks')
    .select('*')
    .order('created_at', { ascending: true })
  if (error) throw new Error(formatDailyTasksTableError(error.message))
  return ((data ?? []) as DailyTask[]).map((dt) => ({
    ...dt,
    days_of_week: normalizeWeekdays(dt.days_of_week),
  }))
}

export async function createDailyTaskRecord(
  input: DailyTaskInput,
  isPreview: boolean,
): Promise<DailyTask> {
  const days = normalizeWeekdays(input.days_of_week)
  if (isPreview) {
    const now = new Date().toISOString()
    const list = readJsonList<DailyTask>(PREVIEW_DAILY_TASKS_KEY)
    const next: DailyTask = {
      id: crypto.randomUUID(),
      user_id: PREVIEW_USER_ID,
      title: input.title.trim(),
      area_id: input.area_id || null,
      days_of_week: days,
      created_at: now,
      updated_at: now,
    }
    writeJsonList(PREVIEW_DAILY_TASKS_KEY, [...list, next])
    return next
  }

  const { data, error } = await supabase
    .from('daily_tasks')
    .insert({
      title: input.title.trim(),
      area_id: input.area_id || null,
      days_of_week: days,
    })
    .select('*')
    .single()
  if (error) throw new Error(formatDailyTasksTableError(error.message))
  const row = data as DailyTask
  return { ...row, days_of_week: normalizeWeekdays(row.days_of_week) }
}

export async function updateDailyTaskRecord(
  id: string,
  patch: DailyTaskPatch,
  isPreview: boolean,
): Promise<DailyTask> {
  if (isPreview) {
    const list = readJsonList<DailyTask>(PREVIEW_DAILY_TASKS_KEY)
    const idx = list.findIndex((dt) => dt.id === id)
    if (idx === -1) throw new Error('Task harian tidak ditemukan.')
    const current = list[idx]
    const updated: DailyTask = {
      ...current,
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.area_id !== undefined ? { area_id: patch.area_id || null } : {}),
      ...(patch.days_of_week !== undefined
        ? { days_of_week: normalizeWeekdays(patch.days_of_week) }
        : {}),
      updated_at: new Date().toISOString(),
    }
    const copy = [...list]
    copy[idx] = updated
    writeJsonList(PREVIEW_DAILY_TASKS_KEY, copy)
    return updated
  }

  const cleanPatch: Record<string, unknown> = {}
  if (patch.title !== undefined) cleanPatch.title = patch.title.trim()
  if (patch.area_id !== undefined) cleanPatch.area_id = patch.area_id || null
  if (patch.days_of_week !== undefined) {
    cleanPatch.days_of_week = normalizeWeekdays(patch.days_of_week)
  }

  const { data, error } = await supabase
    .from('daily_tasks')
    .update(cleanPatch)
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw new Error(formatDailyTasksTableError(error.message))
  const row = data as DailyTask
  return { ...row, days_of_week: normalizeWeekdays(row.days_of_week) }
}

export async function deleteDailyTaskRecord(id: string, isPreview: boolean): Promise<void> {
  if (isPreview) {
    const tasks = readJsonList<DailyTask>(PREVIEW_DAILY_TASKS_KEY).filter((dt) => dt.id !== id)
    writeJsonList(PREVIEW_DAILY_TASKS_KEY, tasks)
    const logs = readJsonList<DailyTaskLog>(PREVIEW_DAILY_TASK_LOGS_KEY).filter(
      (log) => log.daily_task_id !== id,
    )
    writeJsonList(PREVIEW_DAILY_TASK_LOGS_KEY, logs)
    return
  }

  const { error } = await supabase.from('daily_tasks').delete().eq('id', id)
  if (error) throw new Error(formatDailyTasksTableError(error.message))
}

export async function fetchDailyTaskLogs(isPreview: boolean): Promise<DailyTaskLog[]> {
  if (isPreview) {
    return readJsonList<DailyTaskLog>(PREVIEW_DAILY_TASK_LOGS_KEY).sort((a, b) =>
      b.completed_on.localeCompare(a.completed_on),
    )
  }
  const { data, error } = await supabase
    .from('daily_task_logs')
    .select('*')
    .order('completed_on', { ascending: false })
  if (error) throw new Error(formatDailyTasksTableError(error.message))
  return (data ?? []) as DailyTaskLog[]
}

export async function setDailyTaskCompletionRecord(
  dailyTaskId: string,
  completedOn: DateString,
  completed: boolean,
  userId: string | null,
  isPreview: boolean,
): Promise<void> {
  if (isPreview) {
    const logs = readJsonList<DailyTaskLog>(PREVIEW_DAILY_TASK_LOGS_KEY)
    const filtered = logs.filter(
      (l) => !(l.daily_task_id === dailyTaskId && l.completed_on === completedOn),
    )
    if (completed) {
      const next: DailyTaskLog = {
        id: crypto.randomUUID(),
        user_id: PREVIEW_USER_ID,
        daily_task_id: dailyTaskId,
        completed_on: completedOn,
        created_at: new Date().toISOString(),
      }
      writeJsonList(PREVIEW_DAILY_TASK_LOGS_KEY, [next, ...filtered])
    } else {
      writeJsonList(PREVIEW_DAILY_TASK_LOGS_KEY, filtered)
    }
    return
  }

  if (completed) {
    if (!userId) throw new Error('Sesi pengguna tidak ditemukan.')
    const { error } = await supabase.from('daily_task_logs').upsert(
      {
        user_id: userId,
        daily_task_id: dailyTaskId,
        completed_on: completedOn,
      },
      { onConflict: 'daily_task_id,completed_on', ignoreDuplicates: true },
    )
    if (error) throw new Error(formatDailyTasksTableError(error.message))
    return
  }

  const { error } = await supabase
    .from('daily_task_logs')
    .delete()
    .eq('daily_task_id', dailyTaskId)
    .eq('completed_on', completedOn)
  if (error) throw new Error(formatDailyTasksTableError(error.message))
}
