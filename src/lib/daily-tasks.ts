import { addDays, isoDayOfWeek, toWibDate } from './dates'
import type { Area, DailyTask, DailyTaskLog, DateString, IsoWeekday } from './types'

export const ALL_ISO_WEEKDAYS: IsoWeekday[] = [1, 2, 3, 4, 5, 6, 7]
export const WORKWEEK_ISO_WEEKDAYS: IsoWeekday[] = [1, 2, 3, 4, 5]

export const WEEKDAY_SHORT_LABEL: Record<IsoWeekday, string> = {
  1: 'Sen',
  2: 'Sel',
  3: 'Rab',
  4: 'Kam',
  5: 'Jum',
  6: 'Sab',
  7: 'Min',
}

export const WEEKDAY_FULL_LABEL: Record<IsoWeekday, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
  7: 'Minggu',
}

export function normalizeWeekdays(days: number[]): IsoWeekday[] {
  const valid = new Set<IsoWeekday>()
  for (const day of days) {
    if (Number.isInteger(day) && day >= 1 && day <= 7) {
      valid.add(day as IsoWeekday)
    }
  }
  const sorted = Array.from(valid).sort((a, b) => a - b)
  return sorted.length > 0 ? sorted : [...ALL_ISO_WEEKDAYS]
}

export function isDailyTaskScheduledOn(
  task: Pick<DailyTask, 'days_of_week'>,
  date: DateString,
): boolean {
  const dow = isoDayOfWeek(date) as IsoWeekday
  return task.days_of_week.includes(dow)
}

export function formatScheduleDays(days: IsoWeekday[]): string {
  const normalized = normalizeWeekdays(days)
  if (normalized.length === 7) return 'Setiap hari'
  if (
    normalized.length === 5 &&
    normalized[0] === 1 &&
    normalized[1] === 2 &&
    normalized[2] === 3 &&
    normalized[3] === 4 &&
    normalized[4] === 5
  ) {
    return 'Sen - Jum'
  }
  if (normalized.length === 2 && normalized[0] === 6 && normalized[1] === 7) {
    return 'Sabtu & Minggu'
  }
  return normalized.map((d) => WEEKDAY_SHORT_LABEL[d]).join(', ')
}

export function buildCompletedDateMap(logs: DailyTaskLog[]): Map<string, Set<DateString>> {
  const map = new Map<string, Set<DateString>>()
  for (const log of logs) {
    let set = map.get(log.daily_task_id)
    if (!set) {
      set = new Set<DateString>()
      map.set(log.daily_task_id, set)
    }
    set.add(log.completed_on)
  }
  return map
}

/**
 * Counts consecutive scheduled completions ending on `today` (or the most recent
 * scheduled day before `today` if today has not been checked off yet).
 * Unscheduled days (e.g. weekends for a Mon-Fri task) never break the streak.
 */
export function computeDailyTaskStreak(
  task: Pick<DailyTask, 'days_of_week'>,
  completedDates: ReadonlySet<DateString> | undefined,
  today: DateString,
): number {
  if (!completedDates || completedDates.size === 0) return 0
  const days = normalizeWeekdays(task.days_of_week)
  const daySet = new Set<number>(days)

  let streak = 0
  if (completedDates.has(today)) {
    streak = 1
  }

  let cursor = addDays(today, -1)
  for (let step = 0; step < 3660; step++) {
    if (completedDates.has(cursor)) {
      streak++
      cursor = addDays(cursor, -1)
      continue
    }
    if (daySet.has(isoDayOfWeek(cursor))) {
      break
    }
    cursor = addDays(cursor, -1)
  }

  return streak
}

export interface DailyTaskPeriodItem {
  task: DailyTask
  area: Area | null
  scheduledDays: number
  completedDays: number
  ratePercent: number | null
  currentStreak: number
}

export interface DailyHabitPeriodSummary {
  totalScheduled: number
  totalCompleted: number
  consistencyPercent: number | null
  items: DailyTaskPeriodItem[]
}

/**
 * Computes habit consistency for the inclusive WIB date range `[start, end]`,
 * capped at `asOf` so future dates are not counted as missed.
 */
export function computeDailyHabitPeriodSummary(
  tasks: DailyTask[],
  logs: DailyTaskLog[],
  areas: Area[],
  start: DateString,
  end: DateString,
  asOf: DateString,
): DailyHabitPeriodSummary {
  const effectiveEnd = end < asOf ? end : asOf
  const completedMap = buildCompletedDateMap(logs)
  const areaById = new Map(areas.map((a) => [a.id, a]))

  if (tasks.length === 0 || effectiveEnd < start) {
    return {
      totalScheduled: 0,
      totalCompleted: 0,
      consistencyPercent: null,
      items: [],
    }
  }

  let totalScheduled = 0
  let totalCompleted = 0
  const items: DailyTaskPeriodItem[] = []

  for (const task of tasks) {
    const completedSet = completedMap.get(task.id)
    const createdOn = toWibDate(task.created_at)

    let earliestLog: DateString | null = null
    if (completedSet) {
      for (const date of completedSet) {
        if (!earliestLog || date < earliestLog) earliestLog = date
      }
    }

    const activeFrom = earliestLog && earliestLog < createdOn ? earliestLog : createdOn
    const taskStart = activeFrom > start ? activeFrom : start

    let scheduledDays = 0
    let completedDays = 0

    if (taskStart <= effectiveEnd) {
      const normalized = new Set<number>(normalizeWeekdays(task.days_of_week))
      let cursor = taskStart
      while (cursor <= effectiveEnd) {
        if (normalized.has(isoDayOfWeek(cursor))) {
          scheduledDays++
          if (completedSet?.has(cursor)) {
            completedDays++
          }
        }
        cursor = addDays(cursor, 1)
      }
    }

    totalScheduled += scheduledDays
    totalCompleted += completedDays

    items.push({
      task,
      area: task.area_id ? (areaById.get(task.area_id) ?? null) : null,
      scheduledDays,
      completedDays,
      ratePercent: scheduledDays === 0 ? null : Math.round((completedDays / scheduledDays) * 100),
      currentStreak: computeDailyTaskStreak(task, completedSet, asOf),
    })
  }

  return {
    totalScheduled,
    totalCompleted,
    consistencyPercent:
      totalScheduled === 0 ? null : Math.round((totalCompleted / totalScheduled) * 100),
    items,
  }
}
