import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  computeDailyHabitPeriodSummary,
  formatScheduleDays,
} from '../../lib/daily-tasks'
import {
  addMonths,
  endOfMonth,
  formatDate,
  formatMonthYear,
  formatShortDate,
  formatWeekRange,
  startOfMonth,
  toWibDate,
  weeksOfMonth,
} from '../../lib/dates'
import {
  areaPeriodBreakdown,
  isMonthlyReviewFilled,
  isWeeklyReviewFilled,
  periodStats,
  progressPercent,
} from '../../lib/metrics'
import { useTheme } from '../../lib/theme-context'
import {
  GOAL_STATUS_LABEL,
  type Area,
  type DailyTask,
  type DailyTaskLog,
  type DateString,
  type Goal,
  type MonthlyReview,
  type MonthlyReviewInput,
  type Task,
  type WeeklyReview,
} from '../../lib/types'

interface MonthlyReviewPanelProps {
  month: DateString
  today: DateString
  tasks: Task[]
  areas: Area[]
  goals: Goal[]
  dailyTasks: DailyTask[]
  dailyTaskLogs: DailyTaskLog[]
  weeklyReviews: WeeklyReview[]
  monthlyReviews: MonthlyReview[]
  saving: boolean
  saveError: string | null
  onChangeMonth: (nextMonthStart: DateString) => void
  onOpenWeek: (weekStart: DateString) => void
  onSave: (input: MonthlyReviewInput) => Promise<void>
}

export function MonthlyReviewPanel({
  month,
  today,
  tasks,
  areas,
  goals,
  dailyTasks,
  dailyTaskLogs,
  weeklyReviews,
  monthlyReviews,
  saving,
  saveError,
  onChangeMonth,
  onOpenWeek,
  onSave,
}: MonthlyReviewPanelProps) {
  const idPrefix = useId()
  const { resolved } = useTheme()
  const firstDay = startOfMonth(month)
  const lastDay = endOfMonth(firstDay)
  const currentMonth = startOfMonth(today)
  const isCurrentMonth = firstDay === currentMonth
  const asOf = lastDay < today ? lastDay : today
  const monthLabel = formatMonthYear(firstDay)

  const existing = useMemo(
    () => monthlyReviews.find((r) => r.month === firstDay) ?? null,
    [monthlyReviews, firstDay],
  )

  const [achievements, setAchievements] = useState<string>(existing?.achievements ?? '')
  const [shortcomings, setShortcomings] = useState<string>(existing?.shortcomings ?? '')
  const [nextFocus, setNextFocus] = useState<string>(existing?.next_focus ?? '')
  const [savedNotice, setSavedNotice] = useState<string | null>(null)

  const stats = useMemo(
    () => periodStats(tasks, firstDay, lastDay, asOf),
    [tasks, firstDay, lastDay, asOf],
  )

  const mondays = useMemo(() => weeksOfMonth(firstDay), [firstDay])
  const weeklyMap = useMemo(
    () => new Map(weeklyReviews.map((r) => [r.week_start, r])),
    [weeklyReviews],
  )

  const weeklyScoreSeries = useMemo(() => {
    return mondays.map((monday, idx) => {
      const review = weeklyMap.get(monday)
      return {
        weekStart: monday,
        name: `M${idx + 1} (${formatShortDate(monday)})`,
        skor: review?.score ?? null,
        review: review ?? null,
      }
    })
  }, [mondays, weeklyMap])

  const scoredWeeks = useMemo(
    () => weeklyScoreSeries.filter((item) => item.skor !== null),
    [weeklyScoreSeries],
  )

  const averageScore = useMemo(() => {
    if (scoredWeeks.length === 0) return null
    const sum = scoredWeeks.reduce((acc, item) => acc + (item.skor ?? 0), 0)
    return (sum / scoredWeeks.length).toFixed(1)
  }, [scoredWeeks])

  const areaBreakdown = useMemo(
    () => areaPeriodBreakdown(tasks, areas, firstDay, lastDay, asOf),
    [tasks, areas, firstDay, lastDay, asOf],
  )

  const activeAreaChartData = useMemo(
    () =>
      areaBreakdown
        .filter((b) => b.onTimeOrNoDue > 0 || b.lateOrOverdue > 0)
        .map((b) => ({
          name: b.name,
          tepatWaktu: b.onTimeOrNoDue,
          terlambat: b.lateOrOverdue,
        })),
    [areaBreakdown],
  )

  const areaById = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas])

  const habitSummary = useMemo(
    () => computeDailyHabitPeriodSummary(dailyTasks, dailyTaskLogs, areas, firstDay, lastDay, asOf),
    [dailyTasks, dailyTaskLogs, areas, firstDay, lastDay, asOf],
  )

  const { unachievedGoals, achievedGoals } = useMemo(() => {
    const unachieved: {
      goal: Goal
      pct: number
      done: number
      total: number
      pastTarget: boolean
    }[] = []
    const achieved: { goal: Goal; pct: number; done: number; total: number }[] = []

    for (const goal of goals) {
      if (goal.status === 'cancelled') continue
      const linked = tasks.filter((t) => t.goal_id === goal.id)
      const done = linked.filter((t) => t.status === 'done').length
      const pct = progressPercent(linked)
      if (goal.status === 'achieved') {
        achieved.push({ goal, pct, done, total: linked.length })
      } else {
        const pastTarget = goal.target_date !== null && goal.target_date <= asOf && pct < 100
        unachieved.push({ goal, pct, done, total: linked.length, pastTarget })
      }
    }

    unachieved.sort((a, b) => {
      if (a.pastTarget !== b.pastTarget) return a.pastTarget ? -1 : 1
      return a.pct - b.pct
    })

    return { unachievedGoals: unachieved, achievedGoals: achieved }
  }, [goals, tasks, asOf])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setSavedNotice(null)
    await onSave({
      month: firstDay,
      achievements,
      shortcomings,
      next_focus: nextFocus,
    })
    setSavedNotice(`Evaluasi bulan ${monthLabel} berhasil disimpan.`)
  }

  // Contrast-verified chart colors (>= 3.29:1 against both chart background and sibling series)
  const axisColor = resolved === 'dark' ? '#d8c3c3' : '#4b5563'
  const gridColor = resolved === 'dark' ? '#472626' : '#e5e7eb'
  const lineStroke = resolved === 'dark' ? '#ff8a8a' : '#3a1d1d'
  const onTimeBarFill = resolved === 'dark' ? '#8affb1' : '#3a1d1d'
  const lateBarFill = '#cc5a5a'
  const tooltipBg = resolved === 'dark' ? '#281414' : '#ffffff'
  const tooltipBorder = resolved === 'dark' ? '#a68282' : '#7a6565'

  const achId = `${idPrefix}-achievements`
  const shortId = `${idPrefix}-shortcomings`
  const focusId = `${idPrefix}-focus`

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-4 rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
              EVALUASI BULANAN
            </span>
            {isCurrentMonth ? (
              <span className="font-mono-label rounded-full bg-[var(--bg-focal)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-focal)]">
                Bulan berjalan
              </span>
            ) : null}
            {isMonthlyReviewFilled(existing) ? (
              <span className="font-mono-label rounded-full bg-[var(--color-accent)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-accent-ink)]">
                Sudah tercatat
              </span>
            ) : null}
          </div>
          <h2 className="font-display mt-1.5 text-xl font-semibold capitalize sm:text-2xl">
            {monthLabel}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeMonth(addMonths(firstDay, -1))}
            className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px"
          >
            Bulan sebelumnya
          </button>

          {!isCurrentMonth ? (
            <button
              type="button"
              onClick={() => onChangeMonth(currentMonth)}
              className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px"
            >
              Bulan ini
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => onChangeMonth(addMonths(firstDay, 1))}
            className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px"
          >
            Bulan berikutnya
          </button>
        </div>
      </div>

      <section
        aria-label="Ringkasan angka bulanan"
        className="rounded-[16px] bg-[var(--bg-focal)] p-5 text-[var(--text-focal)] sm:p-7"
      >
        <p className="font-mono-label text-xs font-semibold text-[var(--color-primary)]">
          IKHTISAR BULAN {monthLabel.toUpperCase()}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <dt className="font-mono-label text-[11px] font-semibold text-[var(--text-focal-muted)]">
              RATA-RATA SKOR
            </dt>
            <dd className="font-display mt-1 text-2xl font-semibold text-[var(--color-accent)]">
              {averageScore ? `${averageScore}/5` : 'Belum ada'}
            </dd>
          </div>
          <div>
            <dt className="font-mono-label text-[11px] font-semibold text-[var(--text-focal-muted)]">
              TASK SELESAI
            </dt>
            <dd className="font-display mt-1 text-2xl font-semibold">{stats.completed}</dd>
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
              GOAL BELUM TERCAPAI
            </dt>
            <dd className="font-display mt-1 text-2xl font-semibold text-[var(--color-primary)]">
              {unachievedGoals.length}
            </dd>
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
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="chart-skor-mingguan"
          className="rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-5"
        >
          <h3 id="chart-skor-mingguan" className="font-display text-base font-semibold">
            Bagaimana tren skor produktivitas mingguanmu sepanjang {monthLabel}?
          </h3>
          <p className="font-editorial mt-1 text-xs text-[var(--text-secondary)]">
            Skala penilaian diri 1 (sangat kurang) sampai 5 (sangat produktif) untuk setiap Senin di
            bulan ini.
          </p>

          {scoredWeeks.length === 0 ? (
            <p className="font-editorial mt-6 rounded-[8px] border border-dashed border-[var(--border-strong)] p-5 text-xs leading-relaxed text-[var(--text-secondary)]">
              Belum ada skor review mingguan yang diisi pada {monthLabel}. Isi skor pada tab
              Mingguan untuk menampilkan grafik tren.
            </p>
          ) : (
            <div className="mt-4 h-60 w-full">
              <ResponsiveContainer
                width="100%"
                height={240}
                initialDimension={{ width: 520, height: 240 }}
              >
                <LineChart data={weeklyScoreSeries} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                  <XAxis dataKey="name" stroke={axisColor} tick={{ fontSize: 11 }} />
                  <YAxis
                    domain={[1, 5]}
                    ticks={[1, 2, 3, 4, 5]}
                    stroke={axisColor}
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="skor"
                    name="Skor minggu"
                    stroke={lineStroke}
                    strokeWidth={2.5}
                    connectNulls
                    dot={{ r: 5, fill: '#ff8a8a', stroke: lineStroke, strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section
          aria-labelledby="chart-area-task"
          className="rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-5"
        >
          <h3 id="chart-area-task" className="font-display text-base font-semibold">
            Area hidup mana yang paling banyak tuntas tepat waktu dibanding terlambat?
          </h3>
          <p className="font-editorial mt-1 text-xs text-[var(--text-secondary)]">
            Perbandingan jumlah task selesai tepat waktu/tanpa tenggat dengan task yang terlambat
            atau masih melewati tenggat.
          </p>

          {activeAreaChartData.length === 0 ? (
            <p className="font-editorial mt-6 rounded-[8px] border border-dashed border-[var(--border-strong)] p-5 text-xs leading-relaxed text-[var(--text-secondary)]">
              Belum ada task selesai atau melewati tenggat pada {monthLabel}.
            </p>
          ) : (
            <div className="mt-4 h-60 w-full">
              <ResponsiveContainer
                width="100%"
                height={240}
                initialDimension={{ width: 520, height: 240 }}
              >
                <BarChart data={activeAreaChartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                  <XAxis dataKey="name" stroke={axisColor} tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} stroke={axisColor} tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="tepatWaktu"
                    name="Tepat waktu / tanpa tenggat"
                    fill={onTimeBarFill}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="terlambat"
                    name="Terlambat / lewat tenggat"
                    fill={lateBarFill}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      <section aria-labelledby="heading-konsistensi-harian-bulan" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-strong)] pb-2.5">
          <h3 id="heading-konsistensi-harian-bulan" className="font-display text-lg font-semibold">
            Konsistensi task harian tetap ({monthLabel})
          </h3>
          {habitSummary.totalScheduled > 0 ? (
            <span className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
              {habitSummary.totalCompleted}/{habitSummary.totalScheduled} JADWAL (
              {habitSummary.consistencyPercent ?? 0}%)
            </span>
          ) : null}
        </div>

        {habitSummary.items.length === 0 ? (
          <p className="font-editorial text-sm text-[var(--text-secondary)]">
            Belum ada task harian tetap yang dicatat. Tambahkan kebiasaan harian di halaman Hari Ini
            agar tingkat konsistensinya terhitung otomatis setiap bulan.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)] border-b border-[var(--border-subtle)]">
            {habitSummary.items.map((item) => {
              const pct = item.ratePercent ?? 0
              return (
                <li
                  key={item.task.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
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
                        <span className="font-mono-label rounded-full bg-[var(--color-done-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-done-text)]">
                          Streak {item.currentStreak} hari
                        </span>
                      ) : null}
                    </div>
                    <p className="font-display mt-1 text-base font-semibold break-words">
                      {item.task.title}
                    </p>
                  </div>

                  <div className="w-full sm:w-56">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-mono-label font-semibold text-[var(--text-secondary)]">
                        {item.scheduledDays === 0
                          ? 'BELUM DIJADWALKAN'
                          : `${item.completedDays}/${item.scheduledDays} HARI`}
                      </span>
                      <span className="font-mono-label font-semibold">
                        {item.ratePercent !== null ? `${pct}%` : '-'}
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`Konsistensi ${item.task.title}`}
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)]"
                    >
                      <div
                        className={`h-full ${
                          pct >= 80 ? 'bg-[var(--color-accent)]' : 'bg-[var(--color-primary)]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="heading-goal-evaluasi" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-strong)] pb-2.5">
          <h3 id="heading-goal-evaluasi" className="font-display text-lg font-semibold">
            Apa yang masih kurang dan belum tercapai ({unachievedGoals.length} goal aktif)
          </h3>
          <Link
            to="/goal"
            className="inline-flex min-h-11 items-center text-xs font-semibold underline underline-offset-4"
          >
            Kelola halaman Goal
          </Link>
        </div>

        {unachievedGoals.length === 0 && achievedGoals.length === 0 ? (
          <p className="font-editorial text-sm text-[var(--text-secondary)]">
            Belum ada goal yang dicatat. Tambahkan goal di halaman Goal agar evaluasi bulanan dapat
            mengukur ketercapaian tiap area hidup.
          </p>
        ) : (
          <div className="space-y-6">
            {unachievedGoals.length === 0 ? (
              <p className="font-editorial text-sm text-[var(--color-done-text)]">
                Seluruh goal yang tercatat saat ini sudah ditandai Tercapai.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)] border-b border-[var(--border-subtle)]">
                {unachievedGoals.map(({ goal, pct, done, total, pastTarget }) => {
                  const area = goal.area_id ? (areaById.get(goal.area_id) ?? null) : null
                  return (
                    <li
                      key={goal.id}
                      className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {area ? (
                            <span className="font-mono-label inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                              <span
                                aria-hidden="true"
                                className="h-2.5 w-2.5 rounded-full border border-[var(--border-strong)]"
                                style={{ backgroundColor: area.color }}
                              />
                              <span>{area.name}</span>
                            </span>
                          ) : (
                            <span className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
                              Tanpa area
                            </span>
                          )}

                          {pastTarget && goal.target_date ? (
                            <span className="font-mono-label rounded-full border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-danger-text)]">
                              Lewat target {formatDate(goal.target_date)}
                            </span>
                          ) : goal.target_date ? (
                            <span className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
                              · Target {formatDate(goal.target_date)}
                            </span>
                          ) : null}
                        </div>

                        <Link
                          to={`/goal/${goal.id}`}
                          className="font-display mt-1 inline-block text-base font-semibold break-words underline-offset-4 hover:underline"
                        >
                          {goal.title}
                        </Link>
                      </div>

                      <div className="w-full sm:w-56">
                        <div className="flex items-baseline justify-between text-xs">
                          <span className="font-mono-label font-semibold text-[var(--text-secondary)]">
                            {done}/{total} TASK
                          </span>
                          <span className="font-mono-label font-semibold">{pct}%</span>
                        </div>
                        <div
                          role="progressbar"
                          aria-label={`Progres ${goal.title}`}
                          aria-valuenow={pct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)]"
                        >
                          <div
                            className="h-full bg-[var(--color-primary)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}

            {achievedGoals.length > 0 ? (
              <div>
                <p className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
                  SUDAH TERCAPAI ({achievedGoals.length})
                </p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {achievedGoals.map(({ goal, pct }) => (
                    <li key={goal.id}>
                      <Link
                        to={`/goal/${goal.id}`}
                        className="font-mono-label inline-flex min-h-11 items-center gap-2 rounded-[8px] bg-[var(--color-done-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--color-done-text)] underline-offset-2 hover:underline"
                      >
                        <span>
                          {goal.title} ({GOAL_STATUS_LABEL.achieved} · {pct}%)
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </section>

      <section aria-labelledby="heading-rangkuman-mingguan" className="space-y-4">
        <div className="border-b border-[var(--border-strong)] pb-2.5">
          <h3 id="heading-rangkuman-mingguan" className="font-display text-lg font-semibold">
            Rangkuman {mondays.length} review mingguan di bulan {monthLabel}
          </h3>
        </div>

        <ul className="divide-y divide-[var(--border-subtle)] border-b border-[var(--border-subtle)]">
          {mondays.map((monday, idx) => {
            const review = weeklyMap.get(monday)
            const filled = isWeeklyReviewFilled(review)
            return (
              <li key={monday} className="space-y-2 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-semibold">
                      Minggu {idx + 1}: {formatWeekRange(monday)}
                    </span>
                    {review?.score ? (
                      <span className="font-mono-label rounded-full bg-[var(--bg-focal)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-focal)]">
                        Skor {review.score}/5
                      </span>
                    ) : (
                      <span className="font-mono-label rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                        {filled ? 'Tanpa skor' : 'Belum diisi'}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenWeek(monday)}
                    className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] active:translate-y-px"
                  >
                    {filled ? 'Lihat atau ubah minggu ini' : 'Isi minggu ini'}
                  </button>
                </div>

                {filled ? (
                  <div className="grid grid-cols-1 gap-3 pt-1 text-sm sm:grid-cols-2">
                    <div>
                      <span className="font-mono-label text-[11px] font-semibold text-[var(--text-secondary)]">
                        PROGRESS
                      </span>
                      <p className="font-editorial mt-0.5 leading-relaxed break-words text-[var(--text-primary)]">
                        {review?.progress ?? 'Tidak dicatat.'}
                      </p>
                    </div>
                    <div>
                      <span className="font-mono-label text-[11px] font-semibold text-[var(--text-secondary)]">
                        REGRESS
                      </span>
                      <p className="font-editorial mt-0.5 leading-relaxed break-words text-[var(--text-primary)]">
                        {review?.regress ?? 'Tidak dicatat.'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="font-editorial text-xs text-[var(--text-secondary)]">
                    Belum ada catatan progress dan regress pada minggu ini.
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
        <div className="border-b border-[var(--border-strong)] pb-2.5">
          <h3 className="font-display text-lg font-semibold">
            Refleksi bulanan ({monthLabel})
          </h3>
        </div>

        {saveError ? (
          <div
            role="alert"
            className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger-text)]"
          >
            Gagal menyimpan evaluasi bulanan: {saveError}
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
          <label htmlFor={achId} className="font-display block text-base font-semibold">
            Pencapaian utama bulan ini
          </label>
          <textarea
            id={achId}
            rows={4}
            value={achievements}
            onChange={(e) => setAchievements(e.target.value)}
            placeholder="Apa kemajuan paling berarti yang berhasil kamu wujudkan bulan ini?"
            className="mt-2 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
          />
        </div>

        <div>
          <label htmlFor={shortId} className="font-display block text-base font-semibold">
            Apa yang masih kurang atau belum tercapai
          </label>
          <textarea
            id={shortId}
            rows={4}
            value={shortcomings}
            onChange={(e) => setShortcomings(e.target.value)}
            placeholder="Area hidup atau goal mana yang tertinggal, dan pola penghambat apa yang paling sering muncul?"
            className="mt-2 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
          />
        </div>

        <div>
          <label htmlFor={focusId} className="font-display block text-base font-semibold">
            Fokus utama bulan depan
          </label>
          <textarea
            id={focusId}
            rows={4}
            value={nextFocus}
            onChange={(e) => setNextFocus(e.target.value)}
            placeholder="Tetapkan fokus terpenting bulan depan beserta kebiasaan yang ingin diperbaiki..."
            className="mt-2 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
          <span className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
            {existing
              ? `TERAKHIR DISIMPAN: ${formatDate(toWibDate(existing.updated_at)).toUpperCase()}`
              : 'BELUM ADA EVALUASI BULANAN TERSIMPAN'}
          </span>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-primary-ink)]/20 bg-[var(--color-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--color-primary-ink)] transition-colors hover:bg-[var(--color-primary-hover)] active:translate-y-px disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan evaluasi bulanan'}
          </button>
        </div>
      </form>
    </div>
  )
}
