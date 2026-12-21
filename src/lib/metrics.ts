import { isWithin, toWibDate } from './dates'
import type { DateString, Task } from './types'

type TaskLike = Pick<Task, 'status' | 'due_date' | 'completed_at' | 'created_at'>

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
  const stats: PeriodStats = { completed: 0, onTime: 0, late: 0, noDeadline: 0, created: 0, overdue: 0 }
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

/** Share of done tasks, 0 to 100. A goal with no tasks has 0% progress. */
export function progressPercent(tasks: Pick<Task, 'status'>[]): number {
  if (tasks.length === 0) return 0
  const done = tasks.filter((t) => t.status === 'done').length
  return Math.round((done / tasks.length) * 100)
}
