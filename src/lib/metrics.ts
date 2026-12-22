import {
  addDays,
  addMonths,
  dayOfMonth,
  formatMonthYear,
  formatWeekRange,
  isoDayOfWeek,
  isWithin,
  startOfMonth,
  startOfWeek,
  toWibDate,
} from './dates'
import type {
  Area,
  DateString,
  MonthlyReview,
  Task,
  WeeklyReview,
} from './types'

type TaskLike = Pick<Task, 'status' | 'due_date' | 'completed_at' | 'created_at'>
type AreaTaskLike = TaskLike & Pick<Task, 'area_id'>

export function isOverdue(task: TaskLike, today: DateString): boolean {
  return task.status !== 'done' && task.due_date !== null && task.due_date < today
}

export function isDueOn(task: TaskLike, date: DateString): boolean {
  return task.status !== 'done' && task.due_date === date
}

export interface PeriodStats {
  completed: number
  onTime: number
  late: number
  noDeadline: number
  created: number
  overdue: number
}

/**
 * Stats for the inclusive WIB date range [start, end].
 * `overdue` counts open tasks whose deadline passed before `asOf`
 * (pass the end of the period, or today if the period is still running).
 */
export function periodStats(
  tasks: TaskLike[],
  start: DateString,
  end: DateString,
  asOf: DateString,
): PeriodStats {
  const stats: PeriodStats = {
    completed: 0,
    onTime: 0,
    late: 0,
    noDeadline: 0,
    created: 0,
    overdue: 0,
  }
  for (const task of tasks) {
    if (isWithin(toWibDate(task.created_at), start, end)) stats.created++
    if (task.completed_at) {
      const doneOn = toWibDate(task.completed_at)
      if (isWithin(doneOn, start, end)) {
        stats.completed++
        if (task.due_date === null) stats.noDeadline++
        else if (doneOn <= task.due_date) stats.onTime++
        else stats.late++
      }
    }
    if (isOverdue(task, asOf)) stats.overdue++
  }
  return stats
}

export interface AreaPeriodBreakdown {
  areaId: string | null
  name: string
  color: string
  completed: number
  onTimeOrNoDue: number
  late: number
  overdue: number
  lateOrOverdue: number
}

/** Groups completions and overdue tasks per life area for [start, end]. */
export function areaPeriodBreakdown(
  tasks: AreaTaskLike[],
  areas: Pick<Area, 'id' | 'name' | 'color' | 'sort_order'>[],
  start: DateString,
  end: DateString,
  asOf: DateString,
): AreaPeriodBreakdown[] {
  const orderedAreas = [...areas].sort((a, b) => a.sort_order - b.sort_order)
  const buckets = new Map<string | null, AreaPeriodBreakdown>()

  for (const area of orderedAreas) {
    buckets.set(area.id, {
      areaId: area.id,
      name: area.name,
      color: area.color,
      completed: 0,
      onTimeOrNoDue: 0,
      late: 0,
      overdue: 0,
      lateOrOverdue: 0,
    })
  }

  const getUnlinkedBucket = (): AreaPeriodBreakdown => {
    const existing = buckets.get(null)
    if (existing) return existing
    const created: AreaPeriodBreakdown = {
      areaId: null,
      name: 'Tanpa area',
      color: '#64748b',
      completed: 0,
      onTimeOrNoDue: 0,
      late: 0,
      overdue: 0,
      lateOrOverdue: 0,
    }
    buckets.set(null, created)
    return created
  }

  for (const task of tasks) {
    const bucket =
      task.area_id && buckets.has(task.area_id)
        ? buckets.get(task.area_id)!
        : getUnlinkedBucket()

    if (task.completed_at) {
      const doneOn = toWibDate(task.completed_at)
      if (isWithin(doneOn, start, end)) {
        bucket.completed++
        if (task.due_date === null || doneOn <= task.due_date) {
          bucket.onTimeOrNoDue++
        } else {
          bucket.late++
        }
      }
    }
    if (isOverdue(task, asOf)) {
      bucket.overdue++
    }
    bucket.lateOrOverdue = bucket.late + bucket.overdue
  }

  return Array.from(buckets.values())
}

/** Share of done tasks, 0 to 100. A goal with no tasks has 0% progress. */
export function progressPercent(tasks: Pick<Task, 'status'>[]): number {
  if (tasks.length === 0) return 0
  const done = tasks.filter((t) => t.status === 'done').length
  return Math.round((done / tasks.length) * 100)
}

export function isWeeklyReviewFilled(
  review: Pick<WeeklyReview, 'progress' | 'regress' | 'next_plan' | 'score'> | null | undefined,
): boolean {
  if (!review) return false
  return Boolean(
    review.score !== null ||
      review.progress?.trim() ||
      review.regress?.trim() ||
      review.next_plan?.trim(),
  )
}

export function isMonthlyReviewFilled(
  review: Pick<MonthlyReview, 'achievements' | 'shortcomings' | 'next_focus'> | null | undefined,
): boolean {
  if (!review) return false
  return Boolean(
    review.achievements?.trim() ||
      review.shortcomings?.trim() ||
      review.next_focus?.trim(),
  )
}

export interface PendingReviewReminders {
  weekly: {
    weekStart: DateString
    label: string
    isCurrentWeek: boolean
  } | null
  monthly: {
    month: DateString
    label: string
  } | null
}

/**
 * Returns pending reflection reminders:
 * - On Monday (ISO 1): prompts if last week's review is still empty.
 * - On Sunday (ISO 7): prompts if the current ending week's review is still empty.
 * - On days 1 to 3 of a month: prompts if last month's evaluation is still empty.
 */
export function getPendingReviewReminders(
  today: DateString,
  weeklyReviews: WeeklyReview[],
  monthlyReviews: MonthlyReview[],
): PendingReviewReminders {
  const dow = isoDayOfWeek(today)
  let weekly: PendingReviewReminders['weekly'] = null

  if (dow === 1) {
    const lastWeek = addDays(startOfWeek(today), -7)
    const found = weeklyReviews.find((r) => r.week_start === lastWeek)
    if (!isWeeklyReviewFilled(found)) {
      weekly = {
        weekStart: lastWeek,
        label: formatWeekRange(lastWeek),
        isCurrentWeek: false,
      }
    }
  } else if (dow === 7) {
    const currentWeek = startOfWeek(today)
    const found = weeklyReviews.find((r) => r.week_start === currentWeek)
    if (!isWeeklyReviewFilled(found)) {
      weekly = {
        weekStart: currentWeek,
        label: formatWeekRange(currentWeek),
        isCurrentWeek: true,
      }
    }
  }

  let monthly: PendingReviewReminders['monthly'] = null
  if (dayOfMonth(today) <= 3) {
    const prevMonth = addMonths(startOfMonth(today), -1)
    const found = monthlyReviews.find((r) => r.month === prevMonth)
    if (!isMonthlyReviewFilled(found)) {
      monthly = {
        month: prevMonth,
        label: formatMonthYear(prevMonth),
      }
    }
  }

  return { weekly, monthly }
}
