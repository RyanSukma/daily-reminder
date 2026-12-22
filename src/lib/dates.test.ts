import { describe, expect, it } from 'vitest'
import {
  addDays,
  addMonths,
  diffDays,
  dueLabel,
  endOfMonth,
  endOfWeek,
  formatMonthYear,
  formatWeekRange,
  isoDayOfWeek,
  startOfMonth,
  startOfWeek,
  toWibDate,
  weeksOfMonth,
} from './dates'

describe('toWibDate', () => {
  it('shifts late-UTC instants into the next WIB day', () => {
    expect(toWibDate('2026-12-21T17:30:00Z')).toBe('2026-12-22')
    expect(toWibDate('2026-12-21T16:59:59Z')).toBe('2026-12-21')
  })
})

describe('weeks start on Monday', () => {
  it('maps every day of the week to the same Monday', () => {
    // 2026-12-21 is a Monday
    for (let i = 0; i < 7; i++) {
      expect(startOfWeek(addDays('2026-12-21', i))).toBe('2026-12-21')
    }
  })

  it('treats Sunday as the last day of the week', () => {
    expect(startOfWeek('2026-12-27')).toBe('2026-12-21')
    expect(startOfWeek('2026-12-28')).toBe('2026-12-28')
  })

  it('handles weeks that cross month and year boundaries', () => {
    expect(startOfWeek('2027-01-01')).toBe('2026-12-28')
    expect(endOfWeek('2026-12-30')).toBe('2027-01-03')
  })
})

describe('months', () => {
  it('finds the first and last day', () => {
    expect(startOfMonth('2026-02-15')).toBe('2026-02-01')
    expect(endOfMonth('2026-02-15')).toBe('2026-02-28')
    expect(endOfMonth('2028-02-03')).toBe('2028-02-29')
    expect(endOfMonth('2026-12-21')).toBe('2026-12-31')
  })
})

describe('dueLabel', () => {
  const today = '2026-12-21'
  it('labels near dates relatively', () => {
    expect(dueLabel('2026-12-21', today)).toBe('Hari ini')
    expect(dueLabel('2026-12-22', today)).toBe('Besok')
    expect(dueLabel('2026-12-20', today)).toBe('Kemarin')
    expect(dueLabel('2026-12-18', today)).toBe('Terlambat 3 hari')
    expect(dueLabel('2026-12-25', today)).toBe('4 hari lagi')
  })

  it('computes day differences', () => {
    expect(diffDays('2027-01-01', '2026-12-31')).toBe(1)
  })
})

describe('review period helpers', () => {
  it('shifts months and lists all Mondays inside a month', () => {
    expect(addMonths('2026-12-22', -1)).toBe('2026-11-01')
    expect(addMonths('2026-12-01', 1)).toBe('2027-01-01')
    expect(weeksOfMonth('2026-12-01')).toEqual([
      '2026-12-07',
      '2026-12-14',
      '2026-12-21',
      '2026-12-28',
    ])
    expect(weeksOfMonth('2026-11-01')).toHaveLength(5)
  })

  it('formats week ranges and ISO weekday numbers cleanly', () => {
    expect(isoDayOfWeek('2026-12-21')).toBe(1)
    expect(isoDayOfWeek('2026-12-27')).toBe(7)
    expect(formatWeekRange('2026-12-21')).toContain('21 - 27')
    expect(formatWeekRange('2026-12-28')).toContain('2027')
    expect(formatMonthYear('2026-12-01')).toMatch(/Desember 2026/i)
  })
})
