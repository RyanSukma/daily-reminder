import type { DateString } from './types'

// All calendar logic runs in Asia/Jakarta. WIB is UTC+7 with no DST,
// so date strings can be handled with plain UTC arithmetic.
const TIME_ZONE = 'Asia/Jakarta'

const wibFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Converts an instant (Date or ISO timestamp) to its WIB calendar date. */
export function toWibDate(instant: Date | string): DateString {
  const date = typeof instant === 'string' ? new Date(instant) : instant
  return wibFormatter.format(date)
}

export function todayWib(now: Date = new Date()): DateString {
  return toWibDate(now)
}

function parse(date: DateString): Date {
  return new Date(`${date}T00:00:00Z`)
}

function format(date: Date): DateString {
  return date.toISOString().slice(0, 10)
}

export function addDays(date: DateString, days: number): DateString {
  const d = parse(date)
  d.setUTCDate(d.getUTCDate() + days)
  return format(d)
}

/** ISO day of week: 1 = Monday .. 7 = Sunday. */
export function isoDayOfWeek(date: DateString): number {
  const day = parse(date).getUTCDay()
  return day === 0 ? 7 : day
}

export function dayOfMonth(date: DateString): number {
  return parse(date).getUTCDate()
}

/** Monday of the week containing `date`. */
export function startOfWeek(date: DateString): DateString {
  const day = parse(date).getUTCDay()
  return addDays(date, -((day + 6) % 7))
}

export function endOfWeek(date: DateString): DateString {
  return addDays(startOfWeek(date), 6)
}

export function startOfMonth(date: DateString): DateString {
  return `${date.slice(0, 7)}-01`
}

export function endOfMonth(date: DateString): DateString {
  const d = parse(startOfMonth(date))
  d.setUTCMonth(d.getUTCMonth() + 1)
  d.setUTCDate(0)
  return format(d)
}

export function addMonths(date: DateString, months: number): DateString {
  const d = parse(startOfMonth(date))
  d.setUTCMonth(d.getUTCMonth() + months)
  return startOfMonth(format(d))
}

/** All Mondays (`week_start`) falling within the calendar month of `monthDate` (4 or 5 Mondays). */
export function weeksOfMonth(monthDate: DateString): DateString[] {
  const first = startOfMonth(monthDate)
  const last = endOfMonth(monthDate)
  let monday = startOfWeek(first)
  if (monday < first) {
    monday = addDays(monday, 7)
  }
  const mondays: DateString[] = []
  while (monday <= last) {
    mondays.push(monday)
    monday = addDays(monday, 7)
  }
  return mondays
}

export function isWithin(date: DateString, start: DateString, end: DateString): boolean {
  return date >= start && date <= end
}

/** Days from `from` to `to` (negative when `to` is earlier). */
export function diffDays(to: DateString, from: DateString): number {
  return Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000)
}

const dayMonth = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})
const dayMonthYear = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})
const monthYear = new Intl.DateTimeFormat('id-ID', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

export function formatDate(date: DateString): string {
  return dayMonthYear.format(parse(date))
}

export function formatShortDate(date: DateString): string {
  return dayMonth.format(parse(date))
}

export function formatMonthYear(monthDate: DateString): string {
  return monthYear.format(parse(startOfMonth(monthDate)))
}

/** Formats a Monday-to-Sunday range in Indonesian, e.g. "15 - 21 Des 2026". */
export function formatWeekRange(weekStart: DateString): string {
  const monday = startOfWeek(weekStart)
  const sunday = endOfWeek(monday)
  const sameYear = monday.slice(0, 4) === sunday.slice(0, 4)
  const sameMonth = sameYear && monday.slice(5, 7) === sunday.slice(5, 7)

  if (sameMonth) {
    return `${parse(monday).getUTCDate()} - ${dayMonthYear.format(parse(sunday))}`
  }
  if (sameYear) {
    return `${dayMonth.format(parse(monday))} - ${dayMonthYear.format(parse(sunday))}`
  }
  return `${dayMonthYear.format(parse(monday))} - ${dayMonthYear.format(parse(sunday))}`
}

/** Short relative label for a due date, e.g. "Hari ini", "Besok", "Terlambat 3 hari". */
export function dueLabel(due: DateString, today: DateString): string {
  const diff = diffDays(due, today)
  if (diff === 0) return 'Hari ini'
  if (diff === 1) return 'Besok'
  if (diff === -1) return 'Kemarin'
  if (diff < 0) return `Terlambat ${-diff} hari`
  if (diff < 7) return `${diff} hari lagi`
  return dayMonth.format(parse(due))
}
