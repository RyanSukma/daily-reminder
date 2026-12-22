import { supabase } from './supabase'
import type { Area, Task, TaskInput, TaskPatch } from './types'

const PREVIEW_TASKS_KEY = 'progres.preview.tasks'
const PREVIEW_AREAS_KEY = 'progres.preview.areas'
export const PREVIEW_USER_ID = 'local-preview-user'

const DEFAULT_AREAS: Omit<Area, 'id' | 'user_id' | 'created_at'>[] = [
  { name: 'Kuliah', color: '#3b82f6', sort_order: 1 },
  { name: 'Kesehatan', color: '#22c55e', sort_order: 2 },
  { name: 'Keuangan', color: '#eab308', sort_order: 3 },
  { name: 'Karier', color: '#a855f7', sort_order: 4 },
  { name: 'Relasi', color: '#ec4899', sort_order: 5 },
  { name: 'Pengembangan Diri', color: '#f97316', sort_order: 6 },
]

function readPreviewTasks(): Task[] {
  const raw = window.localStorage.getItem(PREVIEW_TASKS_KEY)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as Task[]) : []
  } catch {
    return []
  }
}

function writePreviewTasks(tasks: Task[]): void {
  window.localStorage.setItem(PREVIEW_TASKS_KEY, JSON.stringify(tasks))
}

function ensurePreviewAreas(): Area[] {
  const raw = window.localStorage.getItem(PREVIEW_AREAS_KEY)
  if (raw) {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed as Area[]
    } catch {
      // Fall through to re-seed corrupted local preview data.
    }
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
  window.localStorage.setItem(PREVIEW_AREAS_KEY, JSON.stringify(seeded))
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
  if (error) throw new Error(error.message)
  return (data ?? []) as Area[]
}

export async function fetchTasks(isPreview: boolean): Promise<Task[]> {
  if (isPreview) {
    return readPreviewTasks().sort((a, b) => b.created_at.localeCompare(a.created_at))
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
    const tasks = readPreviewTasks()
    const next: Task = {
      id: crypto.randomUUID(),
      user_id: PREVIEW_USER_ID,
      title: input.title.trim(),
      description: input.description?.trim() ? input.description.trim() : null,
      status: input.status,
      priority: input.priority,
      due_date: input.due_date || null,
      area_id: input.area_id ?? null,
      goal_id: input.goal_id ?? null,
      position: Date.now(),
      completed_at: input.status === 'done' ? now : null,
      created_at: now,
      updated_at: now,
    }
    writePreviewTasks([next, ...tasks])
    return next
  }

  const payload = {
    title: input.title.trim(),
    description: input.description?.trim() ? input.description.trim() : null,
    status: input.status,
    priority: input.priority,
    due_date: input.due_date || null,
    area_id: input.area_id ?? null,
    goal_id: input.goal_id ?? null,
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
    const tasks = readPreviewTasks()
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
      ...(patch.area_id !== undefined ? { area_id: patch.area_id ?? null } : {}),
      ...(patch.goal_id !== undefined ? { goal_id: patch.goal_id ?? null } : {}),
      ...(patch.position !== undefined ? { position: patch.position } : {}),
      completed_at: completedAt,
      updated_at: now,
    }
    const copy = [...tasks]
    copy[idx] = updated
    writePreviewTasks(copy)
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
  if (patch.area_id !== undefined) cleanPatch.area_id = patch.area_id
  if (patch.goal_id !== undefined) cleanPatch.goal_id = patch.goal_id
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
    const tasks = readPreviewTasks()
    writePreviewTasks(tasks.filter((t) => t.id !== id))
    return
  }
  const { error } = await supabase.from('tasks').delete().eq('id', id)
  if (error) throw new Error(error.message)
}
