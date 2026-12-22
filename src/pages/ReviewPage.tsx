import { useRef } from 'react'
import { useSearchParams } from 'react-router'
import { MonthlyReviewPanel } from '../components/reviews/MonthlyReviewPanel'
import { WeeklyReviewPanel } from '../components/reviews/WeeklyReviewPanel'
import { useAreas } from '../hooks/useAreas'
import { useDailyTaskLogs, useDailyTasks } from '../hooks/useDailyTasks'
import { useGoals } from '../hooks/useGoals'
import {
  useMonthlyReviews,
  useSaveMonthlyReview,
  useSaveWeeklyReview,
  useWeeklyReviews,
} from '../hooks/useReviews'
import { useTasks } from '../hooks/useTasks'
import { startOfMonth, startOfWeek, todayWib } from '../lib/dates'
import type {
  Area,
  DailyTask,
  DailyTaskLog,
  Goal,
  MonthlyReview,
  Task,
  WeeklyReview,
} from '../lib/types'

type ReviewTab = 'mingguan' | 'bulanan'

const EMPTY_TASKS: Task[] = []
const EMPTY_AREAS: Area[] = []
const EMPTY_GOALS: Goal[] = []
const EMPTY_DAILY_TASKS: DailyTask[] = []
const EMPTY_DAILY_LOGS: DailyTaskLog[] = []
const EMPTY_WEEKLY: WeeklyReview[] = []
const EMPTY_MONTHLY: MonthlyReview[] = []

function isValidIsoDate(raw: string | null): raw is string {
  return Boolean(raw && /^\d{4}-\d{2}-\d{2}$/.test(raw))
}

export function ReviewPage() {
  const today = todayWib()
  const [searchParams, setSearchParams] = useSearchParams()
  const weeklyTabRef = useRef<HTMLButtonElement>(null)
  const monthlyTabRef = useRef<HTMLButtonElement>(null)

  const tasksQuery = useTasks()
  const areasQuery = useAreas()
  const goalsQuery = useGoals()
  const dailyTasksQuery = useDailyTasks()
  const dailyLogsQuery = useDailyTaskLogs()
  const weeklyQuery = useWeeklyReviews()
  const monthlyQuery = useMonthlyReviews()

  const saveWeekly = useSaveWeeklyReview()
  const saveMonthly = useSaveMonthlyReview()

  const rawTab = searchParams.get('tab')
  const activeTab: ReviewTab = rawTab === 'bulanan' ? 'bulanan' : 'mingguan'

  const rawWeek = searchParams.get('week')
  const weekStart = startOfWeek(isValidIsoDate(rawWeek) ? rawWeek : today)

  const rawMonth = searchParams.get('month')
  const monthStart = startOfMonth(isValidIsoDate(rawMonth) ? rawMonth : today)

  const switchTab = (nextTab: ReviewTab, extraParams?: Record<string, string>) => {
    const next = new URLSearchParams(searchParams)
    if (nextTab === 'mingguan') next.delete('tab')
    else next.set('tab', 'bulanan')

    if (extraParams) {
      for (const [k, v] of Object.entries(extraParams)) {
        next.set(k, v)
      }
    }
    setSearchParams(next, { replace: true })
  }

  const handleWeekChange = (nextMonday: string) => {
    const next = new URLSearchParams(searchParams)
    next.set('week', startOfWeek(nextMonday))
    setSearchParams(next, { replace: true })
  }

  const handleMonthChange = (nextMonth: string) => {
    const next = new URLSearchParams(searchParams)
    next.set('tab', 'bulanan')
    next.set('month', startOfMonth(nextMonth))
    setSearchParams(next, { replace: true })
  }

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    if (activeTab === 'mingguan') {
      switchTab('bulanan')
      monthlyTabRef.current?.focus()
    } else {
      switchTab('mingguan')
      weeklyTabRef.current?.focus()
    }
  }

  const isLoading =
    tasksQuery.isLoading ||
    areasQuery.isLoading ||
    goalsQuery.isLoading ||
    weeklyQuery.isLoading ||
    monthlyQuery.isLoading

  const isError =
    tasksQuery.isError ||
    areasQuery.isError ||
    goalsQuery.isError ||
    weeklyQuery.isError ||
    monthlyQuery.isError

  const firstError =
    tasksQuery.error ??
    areasQuery.error ??
    goalsQuery.error ??
    weeklyQuery.error ??
    monthlyQuery.error

  const weeklySaveError = saveWeekly.error instanceof Error ? saveWeekly.error.message : null
  const monthlySaveError = saveMonthly.error instanceof Error ? saveMonthly.error.message : null
  const dailyHabitError =
    (dailyTasksQuery.error ?? dailyLogsQuery.error) instanceof Error
      ? ((dailyTasksQuery.error ?? dailyLogsQuery.error) as Error).message
      : null

  const weeklyList = weeklyQuery.data ?? EMPTY_WEEKLY
  const monthlyList = monthlyQuery.data ?? EMPTY_MONTHLY
  const dailyTasksList = dailyTasksQuery.data ?? EMPTY_DAILY_TASKS
  const dailyLogsList = dailyLogsQuery.data ?? EMPTY_DAILY_LOGS

  return (
    <div className="space-y-8">
      <header className="border-b border-[var(--border-subtle)] pb-5">
        <p className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
          REFLEKSI TERUKUR · PROGRESS, REGRESS & EVALUASI HIDUP
        </p>
        <h1 className="font-display mt-2 text-[clamp(1.85rem,4vw,2.75rem)] leading-[1.06] font-medium tracking-tight">
          Review & evaluasi
        </h1>
        <p className="font-editorial mt-2 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
          Catat kemajuan dan kemunduran setiap minggu, lalu tinjau grafik skor serta goal yang
          masih belum tercapai setiap akhir bulan.
        </p>

        <div
          role="tablist"
          aria-label="Periode evaluasi"
          onKeyDown={handleTabKeyDown}
          className="mt-5 inline-flex items-center gap-1 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-1"
        >
          <button
            ref={weeklyTabRef}
            role="tab"
            type="button"
            id="tab-mingguan"
            aria-selected={activeTab === 'mingguan'}
            aria-controls="panel-mingguan"
            tabIndex={activeTab === 'mingguan' ? 0 : -1}
            onClick={() => switchTab('mingguan')}
            className={`min-h-11 rounded-[6px] px-4 text-xs transition-colors active:translate-y-px ${
              activeTab === 'mingguan'
                ? 'bg-[var(--bg-focal)] font-semibold text-[var(--text-focal)]'
                : 'font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            Review Mingguan
          </button>

          <button
            ref={monthlyTabRef}
            role="tab"
            type="button"
            id="tab-bulanan"
            aria-selected={activeTab === 'bulanan'}
            aria-controls="panel-bulanan"
            tabIndex={activeTab === 'bulanan' ? 0 : -1}
            onClick={() => switchTab('bulanan')}
            className={`min-h-11 rounded-[6px] px-4 text-xs transition-colors active:translate-y-px ${
              activeTab === 'bulanan'
                ? 'bg-[var(--bg-focal)] font-semibold text-[var(--text-focal)]'
                : 'font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            Evaluasi Bulanan
          </button>
        </div>
      </header>

      {isLoading ? (
        <div
          role="status"
          className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 text-sm text-[var(--text-secondary)]"
        >
          Memuat statistik task dan catatan review...
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="rounded-[16px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] p-6 text-[var(--color-danger-text)]"
        >
          <p className="font-medium">
            Gagal memuat data review:{' '}
            {firstError instanceof Error ? firstError.message : 'Terjadi gangguan.'}
          </p>
          <button
            type="button"
            onClick={() => {
              void tasksQuery.refetch()
              void weeklyQuery.refetch()
              void monthlyQuery.refetch()
            }}
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--color-danger-text)]"
          >
            Coba muat ulang
          </button>
        </div>
      ) : (
        <>
          {dailyHabitError ? (
            <div
              role="alert"
              className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger-text)]"
            >
              Statistik task harian tetap belum termuat: {dailyHabitError}
            </div>
          ) : null}

          <div
            role="tabpanel"
            id="panel-mingguan"
            aria-labelledby="tab-mingguan"
            hidden={activeTab !== 'mingguan'}
          >
            {activeTab === 'mingguan' ? (
              <WeeklyReviewPanel
                key={weekStart}
                weekStart={weekStart}
                today={today}
                tasks={tasksQuery.data ?? EMPTY_TASKS}
                areas={areasQuery.data ?? EMPTY_AREAS}
                dailyTasks={dailyTasksList}
                dailyTaskLogs={dailyLogsList}
                reviews={weeklyList}
                saving={saveWeekly.isPending}
                saveError={weeklySaveError}
                onChangeWeek={handleWeekChange}
                onSave={async (input) => {
                  saveWeekly.reset()
                  await saveWeekly.mutateAsync(input)
                }}
              />
            ) : null}
          </div>

          <div
            role="tabpanel"
            id="panel-bulanan"
            aria-labelledby="tab-bulanan"
            hidden={activeTab !== 'bulanan'}
          >
            {activeTab === 'bulanan' ? (
              <MonthlyReviewPanel
                key={monthStart}
                month={monthStart}
                today={today}
                tasks={tasksQuery.data ?? EMPTY_TASKS}
                areas={areasQuery.data ?? EMPTY_AREAS}
                goals={goalsQuery.data ?? EMPTY_GOALS}
                dailyTasks={dailyTasksList}
                dailyTaskLogs={dailyLogsList}
                weeklyReviews={weeklyList}
                monthlyReviews={monthlyList}
                saving={saveMonthly.isPending}
                saveError={monthlySaveError}
                onChangeMonth={handleMonthChange}
                onOpenWeek={(targetMonday) => switchTab('mingguan', { week: targetMonday })}
                onSave={async (input) => {
                  saveMonthly.reset()
                  await saveMonthly.mutateAsync(input)
                }}
              />
            ) : null}
          </div>
        </>
      )}
    </div>
  )
}
