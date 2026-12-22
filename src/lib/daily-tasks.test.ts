import { describe, expect, it } from 'vitest'
import {
  computeDailyHabitPeriodSummary,
  computeDailyTaskStreak,
  formatScheduleDays,
  isDailyTaskScheduledOn,
  normalizeWeekdays,
} from './daily-tasks'
import type { DailyTask, DailyTaskLog } from './types'

function makeDailyTask(overrides: Partial<DailyTask> & { id: string; title: string }): DailyTask {
  return {
    user_id: 'u1',
    area_id: null,
    days_of_week: [1, 2, 3, 4, 5, 6, 7],
    created_at: '2026-12-01T01:00:00Z',
    updated_at: '2026-12-01T01:00:00Z',
    ...overrides,
  }
}

function makeLog(dailyTaskId: string, completedOn: string): DailyTaskLog {
  return {
    id: `${dailyTaskId}-${completedOn}`,
    user_id: 'u1',
    daily_task_id: dailyTaskId,
    completed_on: completedOn,
    created_at: `${completedOn}T08:00:00Z`,
  }
}

describe('daily task schedule helpers', () => {
  it('normalizes and formats schedule day labels', () => {
    expect(normalizeWeekdays([5, 1, 3, 1])).toEqual([1, 3, 5])
    expect(formatScheduleDays([1, 2, 3, 4, 5, 6, 7])).toBe('Setiap hari')
    expect(formatScheduleDays([1, 2, 3, 4, 5])).toBe('Sen - Jum')
    expect(formatScheduleDays([6, 7])).toBe('Sabtu & Minggu')
    expect(formatScheduleDays([1, 3, 5])).toBe('Sen, Rab, Jum')
  })

  it('checks scheduled weekdays accurately in WIB', () => {
    // 2026-12-22 is Tuesday (2), 2026-12-26 is Saturday (6)
    const monFri = makeDailyTask({ id: '1', title: 'Kuliah', days_of_week: [1, 2, 3, 4, 5] })
    expect(isDailyTaskScheduledOn(monFri, '2026-12-22')).toBe(true)
    expect(isDailyTaskScheduledOn(monFri, '2026-12-26')).toBe(false)
  })
})

describe('computeDailyTaskStreak', () => {
  it('counts consecutive scheduled days and preserves streak across unscheduled weekends', () => {
    // 2026-12-21 is Monday. Fri 18, Thu 17 were completed; Sat 19 & Sun 20 are unscheduled.
    const monFri = makeDailyTask({ id: '1', title: 'Baca', days_of_week: [1, 2, 3, 4, 5] })

    expect(computeDailyTaskStreak(monFri, new Set(['2026-12-17', '2026-12-18']), '2026-12-21')).toBe(
      2,
    )
    expect(
      computeDailyTaskStreak(
        monFri,
        new Set(['2026-12-17', '2026-12-18', '2026-12-21']),
        '2026-12-21',
      ),
    ).toBe(3)
    // Missing Friday breaks the streak on Monday even if Thursday was done
    expect(computeDailyTaskStreak(monFri, new Set(['2026-12-17']), '2026-12-21')).toBe(0)
  })

  it('counts daily habits properly when today is not checked yet vs checked', () => {
    const everyday = makeDailyTask({ id: '2', title: 'Olahraga' })
    expect(
      computeDailyTaskStreak(everyday, new Set(['2026-12-20', '2026-12-21']), '2026-12-22'),
    ).toBe(2)
    expect(
      computeDailyTaskStreak(
        everyday,
        new Set(['2026-12-20', '2026-12-21', '2026-12-22']),
        '2026-12-22',
      ),
    ).toBe(3)
  })
})

describe('computeDailyHabitPeriodSummary', () => {
  it('computes scheduled vs completed counts capped at asOf and creation date', () => {
    const tasks = [
      makeDailyTask({
        id: 'd1',
        title: 'Olahraga',
        days_of_week: [1, 2, 3, 4, 5, 6, 7],
        created_at: '2026-12-20T01:00:00Z',
      }),
      makeDailyTask({
        id: 'd2',
        title: 'Baca materi',
        days_of_week: [1, 2, 3, 4, 5],
        // Created on Wednesday 2026-12-23 in WIB (UTC+7 -> 2026-12-23 09:00 WIB)
        created_at: '2026-12-23T02:00:00Z',
      }),
    ]
    const logs = [
      makeLog('d1', '2026-12-21'),
      makeLog('d1', '2026-12-22'),
      makeLog('d1', '2026-12-24'),
      makeLog('d2', '2026-12-23'),
    ]

    // Evaluating Monday 2026-12-21 .. Sunday 2026-12-27 as of Thursday 2026-12-24:
    // d1 has 4 scheduled days (21, 22, 23, 24) -> 3 done
    // d2 created 23rd, so 2 scheduled days (23, 24) -> 1 done
    const summary = computeDailyHabitPeriodSummary(
      tasks,
      logs,
      [],
      '2026-12-21',
      '2026-12-27',
      '2026-12-24',
    )

    expect(summary.totalScheduled).toBe(6)
    expect(summary.totalCompleted).toBe(4)
    expect(summary.consistencyPercent).toBe(67)
    expect(summary.items[0]).toMatchObject({ scheduledDays: 4, completedDays: 3, ratePercent: 75 })
    expect(summary.items[1]).toMatchObject({ scheduledDays: 2, completedDays: 1, ratePercent: 50 })
  })
})
