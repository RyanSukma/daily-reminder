import { addDays, endOfWeek, isWithin, startOfWeek } from './dates'
import { isDueOn, isOverdue } from './metrics'
import type { DateString, Task, TaskPriority, TaskStatus } from './types'

export type TaskViewMode = 'list' | 'kanban'
export type TaskSortBy = 'due' | 'priority' | 'newest'
export type StatusFilter = 'all' | TaskStatus
export type PriorityFilter = 'all' | TaskPriority
export type DueFilter = 'all' | 'overdue' | 'today' | 'tomorrow' | 'week' | 'no_date'
/** `'all'` = all items, `'none'` = items without area/goal, or a specific UUID/id. */
export type EntityFilter = 'all' | 'none' | string

export interface TaskFilterState {
  view: TaskViewMode
  q: string
  status: StatusFilter
  priority: PriorityFilter
  due: DueFilter
  area: EntityFilter
  goal: EntityFilter
  sort: TaskSortBy
}

export const DEFAULT_TASK_FILTERS: TaskFilterState = {
  view: 'list',
  q: '',
  status: 'all',
  priority: 'all',
  due: 'all',
  area: 'all',
  goal: 'all',
  sort: 'due',
}

const VALID_VIEWS = new Set<TaskViewMode>(['list', 'kanban'])
const VALID_STATUSES = new Set<StatusFilter>(['all', 'todo', 'in_progress', 'done'])
const VALID_PRIORITIES = new Set<PriorityFilter>(['all', 'low', 'medium', 'high'])
const VALID_DUES = new Set<DueFilter>(['all', 'overdue', 'today', 'tomorrow', 'week', 'no_date'])
const VALID_SORTS = new Set<TaskSortBy>(['due', 'priority', 'newest'])

export function parseTaskFilters(params: URLSearchParams): TaskFilterState {
  const rawView = params.get('view') as TaskViewMode | null
  const rawStatus = params.get('status') as StatusFilter | null
  const rawPriority = params.get('priority') as PriorityFilter | null
  const rawDue = params.get('due') as DueFilter | null
  const rawArea = params.get('area')?.trim() || DEFAULT_TASK_FILTERS.area
  const rawGoal = params.get('goal')?.trim() || DEFAULT_TASK_FILTERS.goal
  const rawSort = params.get('sort') as TaskSortBy | null
  const rawQuery = params.get('q') ?? ''

  return {
    view: rawView && VALID_VIEWS.has(rawView) ? rawView : DEFAULT_TASK_FILTERS.view,
    q: rawQuery,
    status: rawStatus && VALID_STATUSES.has(rawStatus) ? rawStatus : DEFAULT_TASK_FILTERS.status,
    priority:
      rawPriority && VALID_PRIORITIES.has(rawPriority)
        ? rawPriority
        : DEFAULT_TASK_FILTERS.priority,
    due: rawDue && VALID_DUES.has(rawDue) ? rawDue : DEFAULT_TASK_FILTERS.due,
    area: rawArea,
    goal: rawGoal,
    sort: rawSort && VALID_SORTS.has(rawSort) ? rawSort : DEFAULT_TASK_FILTERS.sort,
  }
}

export function serializeTaskFilters(state: TaskFilterState): URLSearchParams {
  const params = new URLSearchParams()
  if (state.view !== DEFAULT_TASK_FILTERS.view) params.set('view', state.view)
  if (state.q.trim() !== '') params.set('q', state.q.trim())
  if (state.status !== DEFAULT_TASK_FILTERS.status) params.set('status', state.status)
  if (state.priority !== DEFAULT_TASK_FILTERS.priority) params.set('priority', state.priority)
  if (state.due !== DEFAULT_TASK_FILTERS.due) params.set('due', state.due)
  if (state.area !== DEFAULT_TASK_FILTERS.area) params.set('area', state.area)
  if (state.goal !== DEFAULT_TASK_FILTERS.goal) params.set('goal', state.goal)
  if (state.sort !== DEFAULT_TASK_FILTERS.sort) params.set('sort', state.sort)
  return params
}

export function hasActiveFilters(state: TaskFilterState): boolean {
  return (
    state.q.trim() !== '' ||
    state.status !== 'all' ||
    state.priority !== 'all' ||
    state.due !== 'all' ||
    state.area !== 'all' ||
    state.goal !== 'all'
  )
}

function matchesDueFilter(task: Task, due: DueFilter, today: DateString): boolean {
  if (due === 'all') return true
  if (due === 'no_date') return task.due_date === null
  if (due === 'overdue') return isOverdue(task, today)
  if (due === 'today') return isDueOn(task, today)
  if (due === 'tomorrow') return isDueOn(task, addDays(today, 1))
  if (due === 'week') {
    if (!task.due_date) return false
    return isWithin(task.due_date, startOfWeek(today), endOfWeek(today))
  }
  return true
}

export function filterTasks(
  tasks: Task[],
  filters: Pick<TaskFilterState, 'q' | 'status' | 'priority' | 'due'> &
    Partial<Pick<TaskFilterState, 'area' | 'goal'>>,
  today: DateString,
): Task[] {
  const needle = filters.q.trim().toLowerCase()
  const areaFilter = filters.area ?? 'all'
  const goalFilter = filters.goal ?? 'all'

  return tasks.filter((task) => {
    if (filters.status !== 'all' && task.status !== filters.status) return false
    if (filters.priority !== 'all' && task.priority !== filters.priority) return false
    if (!matchesDueFilter(task, filters.due, today)) return false
    if (areaFilter === 'none' && task.area_id !== null) return false
    if (areaFilter !== 'all' && areaFilter !== 'none' && task.area_id !== areaFilter) return false
    if (goalFilter === 'none' && task.goal_id !== null) return false
    if (goalFilter !== 'all' && goalFilter !== 'none' && task.goal_id !== goalFilter) return false
    if (needle !== '') {
      const inTitle = task.title.toLowerCase().includes(needle)
      const inDesc = (task.description ?? '').toLowerCase().includes(needle)
      if (!inTitle && !inDesc) return false
    }
    return true
  })
}

const PRIORITY_RANK: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
}

function compareDueAscNullsLast(a: Task, b: Task): number {
  if (a.due_date && b.due_date && a.due_date !== b.due_date) {
    return a.due_date.localeCompare(b.due_date)
  }
  if (a.due_date && !b.due_date) return -1
  if (!a.due_date && b.due_date) return 1
  return 0
}

export function sortTasks(tasks: Task[], sortBy: TaskSortBy): Task[] {
  const copy = [...tasks]
  copy.sort((a, b) => {
    if (sortBy === 'newest') {
      return b.created_at.localeCompare(a.created_at)
    }
    if (sortBy === 'priority') {
      const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
      if (pDiff !== 0) return pDiff
      const dDiff = compareDueAscNullsLast(a, b)
      if (dDiff !== 0) return dDiff
      return b.created_at.localeCompare(a.created_at)
    }
    const dDiff = compareDueAscNullsLast(a, b)
    if (dDiff !== 0) return dDiff
    const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
    if (pDiff !== 0) return pDiff
    return b.created_at.localeCompare(a.created_at)
  })
  return copy
}

export function sortKanbanColumn(tasks: Task[]): Task[] {
  const copy = [...tasks]
  copy.sort((a, b) => {
    if (a.position !== b.position) return a.position - b.position
    const dDiff = compareDueAscNullsLast(a, b)
    if (dDiff !== 0) return dDiff
    return b.created_at.localeCompare(a.created_at)
  })
  return copy
}

/**
 * Calculates a floating-point `position` so moving a card to `targetIndex`
 * inside `orderedSiblings` (excluding the dragged task itself) only updates one row.
 */
export function computeKanbanPosition(
  orderedSiblings: Pick<Task, 'position'>[],
  targetIndex: number,
): number {
  if (orderedSiblings.length === 0) return 1000
  const clamped = Math.max(0, Math.min(targetIndex, orderedSiblings.length))
  if (clamped === 0) {
    return orderedSiblings[0].position - 1000
  }
  if (clamped === orderedSiblings.length) {
    return orderedSiblings[orderedSiblings.length - 1].position + 1000
  }
  const prev = orderedSiblings[clamped - 1].position
  const next = orderedSiblings[clamped].position
  if (prev === next) return prev + 0.5
  return (prev + next) / 2
}

export interface DeadlineReminders {
  overdue: Task[]
  dueToday: Task[]
  dueTomorrow: Task[]
  urgentCount: number
  totalCount: number
}

export function getDeadlineReminders(tasks: Task[], today: DateString): DeadlineReminders {
  const tomorrow = addDays(today, 1)
  const overdue: Task[] = []
  const dueToday: Task[] = []
  const dueTomorrow: Task[] = []

  for (const task of tasks) {
    if (task.status === 'done') continue
    if (isOverdue(task, today)) overdue.push(task)
    else if (isDueOn(task, today)) dueToday.push(task)
    else if (isDueOn(task, tomorrow)) dueTomorrow.push(task)
  }

  return {
    overdue,
    dueToday,
    dueTomorrow,
    urgentCount: overdue.length + dueToday.length,
    totalCount: overdue.length + dueToday.length + dueTomorrow.length,
  }
}
