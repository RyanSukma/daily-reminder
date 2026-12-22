export type TaskStatus = 'todo' | 'in_progress' | 'done'
export type TaskPriority = 'low' | 'medium' | 'high'
export type GoalStatus = 'active' | 'achieved' | 'cancelled'

/** Calendar date in WIB, formatted YYYY-MM-DD. */
export type DateString = string

export interface Area {
  id: string
  user_id: string
  name: string
  color: string
  sort_order: number
  created_at: string
}

export interface Goal {
  id: string
  user_id: string
  area_id: string | null
  title: string
  description: string | null
  target_date: DateString | null
  status: GoalStatus
  created_at: string
  updated_at: string
}

export interface Task {
  id: string
  user_id: string
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  due_date: DateString | null
  area_id: string | null
  goal_id: string | null
  position: number
  completed_at: string | null
  created_at: string
  updated_at: string
}

export type TaskInput = Pick<Task, 'title' | 'description' | 'status' | 'priority' | 'due_date'> &
  Partial<Pick<Task, 'area_id' | 'goal_id'>>

export type TaskPatch = Partial<TaskInput> & {
  position?: number
}

export type AreaInput = Pick<Area, 'name' | 'color'> & {
  sort_order?: number
}

export type AreaPatch = Partial<AreaInput>

export type GoalInput = Pick<Goal, 'title' | 'description' | 'area_id' | 'target_date' | 'status'>

export type GoalPatch = Partial<GoalInput>

export interface WeeklyReview {
  id: string
  user_id: string
  week_start: DateString
  progress: string | null
  regress: string | null
  next_plan: string | null
  score: number | null
  created_at: string
  updated_at: string
}

export interface MonthlyReview {
  id: string
  user_id: string
  month: DateString
  achievements: string | null
  shortcomings: string | null
  next_focus: string | null
  created_at: string
  updated_at: string
}

export type WeeklyReviewInput = Pick<
  WeeklyReview,
  'week_start' | 'progress' | 'regress' | 'next_plan' | 'score'
>

export type MonthlyReviewInput = Pick<
  MonthlyReview,
  'month' | 'achievements' | 'shortcomings' | 'next_focus'
>

export interface UserSettings {
  user_id: string
  email_reminder: boolean
  timezone: string
  last_reminder_sent_on: DateString | null
  created_at: string
  updated_at: string
}

export type UserSettingsPatch = Partial<Pick<UserSettings, 'email_reminder' | 'timezone'>>

/** ISO weekday number: 1 = Monday .. 7 = Sunday. */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

export interface DailyTask {
  id: string
  user_id: string
  title: string
  area_id: string | null
  days_of_week: IsoWeekday[]
  created_at: string
  updated_at: string
}

export type DailyTaskInput = Pick<DailyTask, 'title' | 'area_id' | 'days_of_week'>

export type DailyTaskPatch = Partial<DailyTaskInput>

export interface DailyTaskLog {
  id: string
  user_id: string
  daily_task_id: string
  completed_on: DateString
  created_at: string
}

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
}

export const PRIORITY_LABEL: Record<TaskPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
}

export const GOAL_STATUS_LABEL: Record<GoalStatus, string> = {
  active: 'Aktif',
  achieved: 'Tercapai',
  cancelled: 'Dibatalkan',
}
