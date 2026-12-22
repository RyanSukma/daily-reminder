import { useId, useMemo, useState } from 'react'
import {
  buildCompletedDateMap,
  computeDailyHabitPeriodSummary,
  formatScheduleDays,
  isDailyTaskScheduledOn,
  WEEKDAY_SHORT_LABEL,
} from '../../lib/daily-tasks'
import {
  addDays,
  endOfWeek,
  formatDate,
  formatWeekRange,
  isoDayOfWeek,
  startOfWeek,
  toWibDate,
} from '../../lib/dates'
import { areaPeriodBreakdown, isWeeklyReviewFilled, periodStats } from '../../lib/metrics'
import type {
  Area,
  DailyTask,
  DailyTaskLog,
  DateString,
  IsoWeekday,
  Task,
  WeeklyReview,
  WeeklyReviewInput,
} from '../../lib/types'

interface WeeklyReviewPanelProps {
  weekStart: DateString
  today: DateString
  tasks: Task[]
  areas: Area[]
  dailyTasks: DailyTask[]
  dailyTaskLogs: DailyTaskLog[]
  reviews: WeeklyReview[]
  saving: boolean
  saveError: string | null
  onChangeWeek: (nextMonday: DateString) => void
  onSave: (input: WeeklyReviewInput) => Promise<void>
}

const SCORE_OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: '1 · Sangat kurang' },
  { value: 2, label: '2 · Kurang' },
  { value: 3, label: '3 · Cukup' },
  { value: 4, label: '4 · Baik' },
  { value: 5, label: '5 · Sangat produktif' },
]

export function WeeklyReviewPanel({
  weekStart,
  today,
  tasks,
  areas,
  dailyTasks,
  dailyTaskLogs,
  reviews,
  saving,
  saveError,
  onChangeWeek,
  onSave,
}: WeeklyReviewPanelProps) {
  const idPrefix = useId()
  const monday = startOfWeek(weekStart)
  const sunday = endOfWeek(monday)
  const currentMonday = startOfWeek(today)
  const isCurrentWeek = monday === currentMonday
  const isLastWeek = monday === addDays(currentMonday, -7)
  const asOf = sunday < today ? sunday : today

  const existing = useMemo(
    () => reviews.find((r) => r.week_start === monday) ?? null,
    [reviews, monday],
  )

  const [score, setScore] = useState<number | null>(existing?.score ?? null)
  const [progress, setProgress] = useState<string>(existing?.progress ?? '')
  const [regress, setRegress] = useState<string>(existing?.regress ?? '')
  const [nextPlan, setNextPlan] = useState<string>(existing?.next_plan ?? '')
  const [savedNotice, setSavedNotice] = useState<string | null>(null)

  const stats = useMemo(
    () => periodStats(tasks, monday, sunday, asOf),
    [tasks, monday, sunday, asOf],
  )

  const areaStats = useMemo(
    () =>
      areaPeriodBreakdown(tasks, areas, monday, sunday, asOf).filter(
        (b) => b.completed > 0 || b.overdue > 0,
      ),
    [tasks, areas, monday, sunday, asOf],
  )

  const habitSummary = useMemo(
    () => computeDailyHabitPeriodSummary(dailyTasks, dailyTaskLogs, areas, monday, sunday, asOf),
    [dailyTasks, dailyTaskLogs, areas, monday, sunday, asOf],
  )

  const completedDateMap = useMemo(() => buildCompletedDateMap(dailyTaskLogs), [dailyTaskLogs])
  const weekDates = useMemo(
    () => Array.from({ length: 7 }, (_, idx) => addDays(monday, idx)),
    [monday],
  )

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setSavedNotice(null)
    await onSave({
      week_start: monday,
      progress,
      regress,
      next_plan: nextPlan,
      score,
    })
    setSavedNotice(`Review minggu ${formatWeekRange(monday)} berhasil disimpan.`)
  }

  const progressId = `${idPrefix}-progress`
  const regressId = `${idPrefix}-regress`
  const planId = `${idPrefix}-plan`

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
              PERIODE SENIN SAMPAI MINGGU
            </span>
            {isCurrentWeek ? (
              <span className="font-mono-label rounded-full bg-[var(--bg-focal)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-focal)]">
                Minggu berjalan
              </span>
            ) : isLastWeek ? (
              <span className="font-mono-label rounded-full border border-[var(--border-strong)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
                Minggu lalu
              </span>
            ) : null}
            {isWeeklyReviewFilled(existing) ? (
              <span className="font-mono-label rounded-full bg-[var(--color-accent)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-accent-ink)]">
                Sudah tercatat
              </span>
            ) : null}
          </div>
          <h2 className="font-display mt-1.5 text-xl font-semibold sm:text-2xl">
            {formatWeekRange(monday)}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeWeek(addDays(monday, -7))}
            className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px"
          >
            Minggu sebelumnya
          </button>

          {!isCurrentWeek ? (
            <button
              type="button"
              onClick={() => onChangeWeek(currentMonday)}
              className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px"
            >
              Minggu ini
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => onChangeWeek(addDays(monday, 7))}
            className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px"
          >
            Minggu berikutnya
          </button>
        </div>
      </div>

      <section
        aria-label="Statistik otomatis minggu ini"
        className="rounded-[16px] bg-[var(--bg-focal)] p-5 text-[var(--text-focal)] sm:p-7"
      >
        <p className="font-mono-label text-xs font-semibold text-[var(--color-primary)]">
          DATA OTOMATIS DARI TASK ({formatWeekRange(monday).toUpperCase()})
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <dt className="font-mono-label text-[11px] font-semibold text-[var(--text-focal-muted)]">
              TOTAL SELESAI
            </dt>
            <dd className="font-display mt-1 text-2xl font-semibold text-[var(--color-accent)]">
              {stats.completed}
            </dd>
          </div>
          <div>
            <dt className="font-mono-label text-[11px] font-semibold text-[var(--text-focal-muted)]">
              TEPAT WAKTU
            </dt>
            <dd className="font-display mt-1 text-2xl font-semibold">{stats.onTime}</dd>
          </div>
          <div>
            <dt className="font-mono-label text-[11px] font-semibold text-[var(--text-focal-muted)]">
              SELESAI TERLAMBAT
            </dt>
            <dd className="font-display mt-1 text-2xl font-semibold text-[var(--color-primary)]">
              {stats.late}
            </dd>
          </div>
          <div>
            <dt className="font-mono-label text-[11px] font-semibold text-[var(--text-focal-muted)]">
              MASIH LEWAT TENGGAT
            </dt>
            <dd className="font-display mt-1 text-2xl font-semibold text-[var(--color-primary)]">
              {stats.overdue}
            </dd>
          </div>
          <div>
            <dt className="font-mono-label text-[11px] font-semibold text-[var(--text-focal-muted)]">
              DIBUAT MINGGU INI
            </dt>
            <dd className="font-display mt-1 text-2xl font-semibold">{stats.created}</dd>
          </div>
          <div>
            <dt className="font-mono-label text-[11px] font-semibold text-[var(--text-focal-muted)]">
              KONSISTENSI HARIAN
            </dt>
            <dd className="font-display mt-1 text-2xl font-semibold text-[var(--color-accent)]">
              {habitSummary.consistencyPercent !== null
                ? `${habitSummary.consistencyPercent}%`
                : 'Belum ada'}
            </dd>
          </div>
        </dl>

        {areaStats.length > 0 ? (
          <div className="mt-5 border-t border-white/15 pt-4">
            <p className="font-mono-label text-[11px] font-semibold text-[var(--text-focal-muted)]">
              GERAK PER AREA HIDUP
            </p>
            <ul className="mt-2.5 flex flex-wrap gap-2">
              {areaStats.map((item) => (
                <li
                  key={item.areaId ?? 'none'}
                  className="font-mono-label inline-flex items-center gap-2 rounded-full border border-white/25 px-3 py-1 text-xs font-semibold"
                >
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full border border-white/70"
                    style={{ backgroundColor: item.color }}
                  />
                  <span>
                    {item.name}: {item.completed} selesai
                    {item.overdue > 0 ? `, ${item.overdue} lewat tenggat` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {habitSummary.items.length > 0 ? (
        <section aria-labelledby="heading-konsistensi-harian-minggu" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-strong)] pb-2.5">
            <h3 id="heading-konsistensi-harian-minggu" className="font-display text-lg font-semibold">
              Konsistensi task harian tetap
            </h3>
            <span className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
              {habitSummary.totalScheduled === 0
                ? 'TIDAK ADA JADWAL PADA RENTANG INI'
                : `${habitSummary.totalCompleted}/${habitSummary.totalScheduled} JADWAL TERCENTANG (${habitSummary.consistencyPercent ?? 0}%)`}
            </span>
          </div>

          <ul className="divide-y divide-[var(--border-subtle)] border-b border-[var(--border-subtle)]">
            {habitSummary.items.map((item) => {
              const dates = completedDateMap.get(item.task.id)
              return (
                <li
                  key={item.task.id}
                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.area ? (
                        <span className="font-mono-label inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-2.5 rounded-full border border-[var(--border-strong)]"
                            style={{ backgroundColor: item.area.color }}
                          />
                          <span>{item.area.name}</span>
                        </span>
                      ) : null}
                      <span className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
                        {formatScheduleDays(item.task.days_of_week)}
                      </span>
                      {item.currentStreak > 0 ? (
                        <span className="font-mono-label rounded-full bg-[var(--color-done-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-done-text)]">
                          Streak {item.currentStreak} hari
                        </span>
                      ) : null}
                    </div>
                    <p className="font-display mt-1 text-sm font-semibold break-words">
                      {item.task.title}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {weekDates.map((d) => {
                      const dow = isoDayOfWeek(d) as IsoWeekday
                      const scheduled = isDailyTaskScheduledOn(item.task, d)
                      const done = Boolean(dates?.has(d))
                      const isFuture = d > today
                      const label = WEEKDAY_SHORT_LABEL[dow]

                      return (
                        <span
                          key={d}
                          title={`${label} ${formatDate(d)}: ${
                            done
                              ? 'Selesai'
                              : !scheduled
                                ? 'Tidak dijadwalkan'
                                : isFuture
                                  ? 'Mendatang'
                                  : 'Terlewat'
                          }`}
                          className={`font-mono-label inline-flex min-w-9 items-center justify-center rounded-[6px] border px-2 py-1 text-[11px] font-semibold ${
                            done
                              ? 'border-[var(--color-accent-ink)] bg-[var(--color-accent)] text-[var(--color-accent-ink)]'
                              : !scheduled || isFuture
                                ? 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                                : 'border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]'
                          }`}
                        >
                          {label}
                        </span>
                      )
                    })}

                    <span className="font-mono-label ml-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      {item.completedDays}/{item.scheduledDays}
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
        {saveError ? (
          <div
            role="alert"
            className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger-text)]"
          >
            Gagal menyimpan review mingguan: {saveError}
          </div>
        ) : null}

        {savedNotice ? (
          <div
            role="status"
            className="rounded-[8px] border border-[var(--border-strong)] bg-[var(--color-done-bg)] px-4 py-3 text-sm font-medium text-[var(--color-done-text)]"
          >
            {savedNotice}
          </div>
        ) : null}

        <div>
          <span className="font-display block text-base font-semibold">
            Skor produktivitas minggu ini (1 sampai 5)
          </span>
          <p className="font-editorial mt-0.5 text-sm text-[var(--text-secondary)]">
            Nilai kejujuran minggu ini sebagai bahan grafik tren bulananmu.
          </p>
          <div
            role="group"
            aria-label="Skor produktivitas minggu ini"
            className="mt-3 flex flex-wrap gap-2"
          >
            {SCORE_OPTIONS.map((opt) => {
              const active = score === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setScore(active ? null : opt.value)}
                  className={`min-h-11 rounded-[8px] border px-3.5 py-2 text-xs transition-colors active:translate-y-px ${
                    active
                      ? 'border-[var(--bg-focal)] bg-[var(--bg-focal)] font-semibold text-[var(--text-focal)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <label htmlFor={progressId} className="font-display block text-base font-semibold">
            Progress (apa yang berhasil dan maju)
          </label>
          <textarea
            id={progressId}
            rows={4}
            value={progress}
            onChange={(e) => setProgress(e.target.value)}
            placeholder="Catat tugas penting yang tuntas, kebiasaan baik yang terjaga, atau target yang bergerak maju..."
            className="mt-2 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
          />
        </div>

        <div>
          <label htmlFor={regressId} className="font-display block text-base font-semibold">
            Regress (apa yang mundur, tertunda, atau gagal)
          </label>
          <textarea
            id={regressId}
            rows={4}
            value={regress}
            onChange={(e) => setRegress(e.target.value)}
            placeholder="Catat dengan jujur apa yang tertunda beserta penyebab utamanya agar tidak berulang..."
            className="mt-2 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
          />
        </div>

        <div>
          <label htmlFor={planId} className="font-display block text-base font-semibold">
            Rencana minggu depan
          </label>
          <textarea
            id={planId}
            rows={4}
            value={nextPlan}
            onChange={(e) => setNextPlan(e.target.value)}
            placeholder="Tulis 1 sampai 3 langkah paling penting yang harus dikerjakan minggu depan..."
            className="mt-2 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
          <span className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
            {existing
              ? `TERAKHIR DISIMPAN: ${formatDate(toWibDate(existing.updated_at)).toUpperCase()}`
              : 'BELUM ADA CATATAN TERSIMPAN UNTUK MINGGU INI'}
          </span>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-primary-ink)]/20 bg-[var(--color-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--color-primary-ink)] transition-colors hover:bg-[var(--color-primary-hover)] active:translate-y-px disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan review mingguan'}
          </button>
        </div>
      </form>
    </div>
  )
}
