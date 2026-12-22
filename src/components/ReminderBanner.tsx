import { useState } from 'react'
import { Link } from 'react-router'
import { getDeadlineReminders } from '../lib/filters'
import { getPendingReviewReminders } from '../lib/metrics'
import type { DateString, MonthlyReview, Task, WeeklyReview } from '../lib/types'

interface ReminderBannerProps {
  tasks: Task[]
  today: DateString
  weeklyReviews?: WeeklyReview[]
  monthlyReviews?: MonthlyReview[]
}

const DISMISS_STORAGE_KEY = 'progres.reminder.dismissedSignature'
const EMPTY_WEEKLY: WeeklyReview[] = []
const EMPTY_MONTHLY: MonthlyReview[] = []

export function ReminderBanner({
  tasks,
  today,
  weeklyReviews = EMPTY_WEEKLY,
  monthlyReviews = EMPTY_MONTHLY,
}: ReminderBannerProps) {
  const reminders = getDeadlineReminders(tasks, today)
  const pendingReviews = getPendingReviewReminders(today, weeklyReviews, monthlyReviews)
  const hasReviewPrompts = Boolean(pendingReviews.weekly || pendingReviews.monthly)

  const signature = `${today}:${reminders.overdue.length}:${reminders.dueToday.length}:${reminders.dueTomorrow.length}:${pendingReviews.weekly?.weekStart ?? '-'}:${pendingReviews.monthly?.month ?? '-'}`

  const [dismissedSig, setDismissedSig] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null
    return window.sessionStorage.getItem(DISMISS_STORAGE_KEY)
  })

  if ((reminders.totalCount === 0 && !hasReviewPrompts) || dismissedSig === signature) {
    return null
  }

  const hasOverdue = reminders.overdue.length > 0

  const handleDismiss = () => {
    window.sessionStorage.setItem(DISMISS_STORAGE_KEY, signature)
    setDismissedSig(signature)
  }

  return (
    <aside
      aria-label="Pengingat tenggat waktu"
      className={`rounded-[16px] border p-4 sm:p-5 ${
        hasOverdue
          ? 'border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]'
          : 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono-label text-xs font-semibold">
            {hasOverdue
              ? 'PENGINGAT TENGGAT & EVALUASI · PERLU TINDAKAN'
              : 'PENGINGAT TENGGAT & EVALUASI'}
          </p>
          <p
            className={`font-editorial mt-1 text-sm leading-relaxed ${
              hasOverdue ? 'text-[var(--color-danger-text)]' : 'text-[var(--text-secondary)]'
            }`}
          >
            Pilih pengingat di bawah untuk menyaring task yang mendekati tenggat atau mengisi
            catatan refleksi periodikmu.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          className="inline-flex min-h-11 shrink-0 items-center justify-center self-start rounded-[8px] border border-current/40 bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px"
        >
          Sembunyikan
        </button>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
        {reminders.overdue.length > 0 ? (
          <Link
            to="/task?due=overdue"
            className="font-mono-label inline-flex min-h-11 items-center rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--color-danger-text)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px"
          >
            Terlambat ({reminders.overdue.length})
          </Link>
        ) : null}

        {reminders.dueToday.length > 0 ? (
          <Link
            to="/task?due=today"
            className="font-mono-label inline-flex min-h-11 items-center rounded-[8px] bg-[var(--bg-focal)] px-3.5 py-2 text-xs font-semibold text-[var(--text-focal)] transition-colors hover:opacity-95 active:translate-y-px"
          >
            Jatuh tempo hari ini ({reminders.dueToday.length})
          </Link>
        ) : null}

        {reminders.dueTomorrow.length > 0 ? (
          <Link
            to="/task?due=tomorrow"
            className="font-mono-label inline-flex min-h-11 items-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px"
          >
            Jatuh tempo besok ({reminders.dueTomorrow.length})
          </Link>
        ) : null}

        {pendingReviews.weekly ? (
          <Link
            to={`/review?tab=mingguan&week=${pendingReviews.weekly.weekStart}`}
            className="font-mono-label inline-flex min-h-11 items-center rounded-[8px] bg-[var(--color-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--color-primary-ink)] transition-colors hover:bg-[var(--color-primary-hover)] active:translate-y-px"
          >
            Isi review minggu {pendingReviews.weekly.label}
          </Link>
        ) : null}

        {pendingReviews.monthly ? (
          <Link
            to={`/review?tab=bulanan&month=${pendingReviews.monthly.month}`}
            className="font-mono-label inline-flex min-h-11 items-center rounded-[8px] bg-[var(--color-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--color-primary-ink)] transition-colors hover:bg-[var(--color-primary-hover)] active:translate-y-px"
          >
            Isi evaluasi {pendingReviews.monthly.label}
          </Link>
        ) : null}
      </div>
    </aside>
  )
}
