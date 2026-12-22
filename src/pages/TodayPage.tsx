import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { PlusIcon } from '../components/Icons'
import { ReminderBanner } from '../components/ReminderBanner'
import { DailyTasksSection } from '../components/daily-tasks/DailyTasksSection'
import { DeleteTaskDialog } from '../components/tasks/DeleteTaskDialog'
import { TaskFormDialog } from '../components/tasks/TaskFormDialog'
import { TaskRow } from '../components/tasks/TaskRow'
import { useAreas } from '../hooks/useAreas'
import { useGoals } from '../hooks/useGoals'
import { useMonthlyReviews, useWeeklyReviews } from '../hooks/useReviews'
import { useCreateTask, useDeleteTask, useTasks, useUpdateTask } from '../hooks/useTasks'
import {
  endOfWeek,
  formatDate,
  formatWeekRange,
  startOfWeek,
  todayWib,
  toWibDate,
} from '../lib/dates'
import {
  isDueOn,
  isOverdue,
  isWeeklyReviewFilled,
  periodStats,
  progressPercent,
} from '../lib/metrics'
import type {
  Area,
  Goal,
  MonthlyReview,
  Task,
  TaskInput,
  TaskPriority,
  TaskStatus,
  WeeklyReview,
} from '../lib/types'

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
}

const EMPTY_TASKS: Task[] = []
const EMPTY_AREAS: Area[] = []
const EMPTY_GOALS: Goal[] = []
const EMPTY_WEEKLY: WeeklyReview[] = []
const EMPTY_MONTHLY: MonthlyReview[] = []

export function TodayPage() {
  const today = todayWib()
  const tasksQuery = useTasks()
  const areasQuery = useAreas()
  const goalsQuery = useGoals()
  const weeklyReviewsQuery = useWeeklyReviews()
  const monthlyReviewsQuery = useMonthlyReviews()
  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
  const deleteTask = useDeleteTask()

  const [formOpen, setFormOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [deletingTask, setDeletingTask] = useState<Task | null>(null)
  const [inlineError, setInlineError] = useState<string | null>(null)

  const tasks = tasksQuery.data ?? EMPTY_TASKS
  const areas = areasQuery.data ?? EMPTY_AREAS
  const goals = goalsQuery.data ?? EMPTY_GOALS
  const weeklyReviews = weeklyReviewsQuery.data ?? EMPTY_WEEKLY
  const monthlyReviews = monthlyReviewsQuery.data ?? EMPTY_MONTHLY

  const currentMonday = startOfWeek(today)
  const currentSunday = endOfWeek(currentMonday)
  const thisWeekStats = useMemo(
    () => periodStats(tasks, currentMonday, currentSunday, today),
    [tasks, currentMonday, currentSunday, today],
  )
  const thisWeekReview = useMemo(
    () => weeklyReviews.find((r) => r.week_start === currentMonday) ?? null,
    [weeklyReviews, currentMonday],
  )

  const areaById = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas])
  const goalById = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals])
  const activeGoals = useMemo(
    () => goals.filter((g) => g.status === 'active'),
    [goals],
  )

  const { focusTasks, otherOpenTasks, completedToday, overdueCount, dueTodayCount, inProgressCount } =
    useMemo(() => {
      const overdueList: Task[] = []
      const dueTodayList: Task[] = []
      const activeInProgress: Task[] = []
      const otherOpen: Task[] = []
      const doneToday: Task[] = []

      for (const task of tasks) {
        if (task.status === 'done') {
          if (task.completed_at && toWibDate(task.completed_at) === today) {
            doneToday.push(task)
          }
          continue
        }
        if (isOverdue(task, today)) {
          overdueList.push(task)
        } else if (isDueOn(task, today)) {
          dueTodayList.push(task)
        } else if (task.status === 'in_progress') {
          activeInProgress.push(task)
        } else {
          otherOpen.push(task)
        }
      }

      const byUrgency = (a: Task, b: Task) => {
        if (a.due_date && b.due_date && a.due_date !== b.due_date) {
          return a.due_date.localeCompare(b.due_date)
        }
        return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]
      }

      overdueList.sort(byUrgency)
      dueTodayList.sort(byUrgency)
      activeInProgress.sort(byUrgency)
      otherOpen.sort(byUrgency)

      const combinedFocus = [...overdueList, ...dueTodayList, ...activeInProgress]
      const totalInProgress = tasks.filter((t) => t.status === 'in_progress').length

      return {
        focusTasks: combinedFocus,
        otherOpenTasks: otherOpen,
        completedToday: doneToday,
        overdueCount: overdueList.length,
        dueTodayCount: dueTodayList.length,
        inProgressCount: totalInProgress,
      }
    }, [tasks, today])

  const openCreateDialog = () => {
    createTask.reset()
    updateTask.reset()
    setEditingTask(null)
    setFormOpen(true)
  }

  const openEditDialog = (task: Task) => {
    createTask.reset()
    updateTask.reset()
    setEditingTask(task)
    setFormOpen(true)
  }

  const handleSaveTask = async (input: TaskInput) => {
    setInlineError(null)
    if (editingTask) {
      await updateTask.mutateAsync({ id: editingTask.id, patch: input })
    } else {
      await createTask.mutateAsync(input)
    }
    setFormOpen(false)
    setEditingTask(null)
  }

  const handleStatusChange = (task: Task, nextStatus: TaskStatus) => {
    setInlineError(null)
    updateTask.mutate(
      { id: task.id, patch: { status: nextStatus } },
      {
        onError: (err) => {
          setInlineError(err instanceof Error ? err.message : 'Gagal memperbarui status task.')
        },
      },
    )
  }

  const handleConfirmDelete = async (task: Task) => {
    setInlineError(null)
    await deleteTask.mutateAsync(task.id)
    setDeletingTask(null)
  }

  const submitError =
    (editingTask ? updateTask.error : createTask.error) instanceof Error
      ? ((editingTask ? updateTask.error : createTask.error) as Error).message
      : null

  const deleteError = deleteTask.error instanceof Error ? deleteTask.error.message : null

  return (
    <div className="space-y-8">
      <header className="border-b border-[var(--border-subtle)] pb-5">
        <p className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
          HARI INI · {formatDate(today).toUpperCase()} · WIB
        </p>
        <h1 className="font-display mt-2 text-[clamp(1.85rem,4vw,2.75rem)] leading-[1.06] font-medium tracking-tight">
          Fokus hari ini
        </h1>
        <p className="font-editorial mt-2 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
          Ringkasan pekerjaan yang sudah jatuh tempo, terlambat, atau sedang kamu kerjakan hari
          ini.
        </p>
      </header>

      {!tasksQuery.isLoading && !tasksQuery.isError ? (
        <ReminderBanner
          tasks={tasks}
          today={today}
          weeklyReviews={weeklyReviews}
          monthlyReviews={monthlyReviews}
        />
      ) : null}

      <section
        aria-label="Ringkasan beban kerja hari ini"
        className="rounded-[16px] bg-[var(--bg-focal)] p-5 text-[var(--text-focal)] sm:p-7"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="font-mono-label text-xs font-semibold text-[var(--color-primary)]">
              CATATAN HARIAN
            </p>
            {tasksQuery.isLoading ? (
              <p role="status" className="font-editorial mt-2 text-base text-[var(--text-focal-muted)]">
                Memuat daftar task kamu...
              </p>
            ) : tasksQuery.isError ? (
              <p className="font-editorial mt-2 text-base text-[var(--color-primary)]">
                Data belum dapat dimuat. Periksa pesan kesalahan di bawah.
              </p>
            ) : tasks.length === 0 ? (
              <p className="font-editorial mt-2 text-base leading-relaxed text-[var(--text-focal-muted)]">
                Belum ada task yang dicatat. Tambahkan satu pekerjaan yang ingin kamu selesaikan
                hari ini.
              </p>
            ) : (
              <p className="font-editorial mt-2 text-base leading-relaxed text-[var(--text-focal-muted)]">
                {overdueCount > 0
                  ? `Ada ${overdueCount} task melewati tenggat`
                  : 'Tidak ada task yang terlambat'}
                {dueTodayCount > 0
                  ? `, ${dueTodayCount} jatuh tempo hari ini`
                  : ', tidak ada tenggat hari ini'}
                {inProgressCount > 0 ? `, dan ${inProgressCount} sedang dikerjakan.` : '.'}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={openCreateDialog}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[8px] bg-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--color-primary-ink)] transition-colors hover:bg-[var(--color-primary-hover)] active:translate-y-px"
          >
            <PlusIcon width={18} height={18} />
            <span>Tambah task</span>
          </button>
        </div>

        {!tasksQuery.isLoading && !tasksQuery.isError && tasks.length > 0 ? (
          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-white/15 pt-5 sm:grid-cols-4">
            <div>
              <dt className="font-mono-label text-[11px] font-semibold text-[var(--text-focal-muted)]">
                TERLAMBAT
              </dt>
              <dd className="font-display mt-1 text-2xl font-semibold text-[var(--color-primary)]">
                {overdueCount}
              </dd>
            </div>
            <div>
              <dt className="font-mono-label text-[11px] font-semibold text-[var(--text-focal-muted)]">
                TENGGAT HARI INI
              </dt>
              <dd className="font-display mt-1 text-2xl font-semibold">{dueTodayCount}</dd>
            </div>
            <div>
              <dt className="font-mono-label text-[11px] font-semibold text-[var(--text-focal-muted)]">
                IN PROGRESS
              </dt>
              <dd className="font-display mt-1 text-2xl font-semibold">{inProgressCount}</dd>
            </div>
            <div>
              <dt className="font-mono-label text-[11px] font-semibold text-[var(--text-focal-muted)]">
                SELESAI HARI INI
              </dt>
              <dd className="font-display mt-1 text-2xl font-semibold text-[var(--color-accent)]">
                {completedToday.length}
              </dd>
            </div>
          </dl>
        ) : null}
      </section>

      {inlineError ? (
        <div
          role="alert"
          className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger-text)]"
        >
          {inlineError}
        </div>
      ) : null}

      <DailyTasksSection today={today} areas={areas} />

      {tasksQuery.isLoading ? (
        <div
          role="status"
          className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 text-sm text-[var(--text-secondary)]"
        >
          Memuat daftar task hari ini...
        </div>
      ) : tasksQuery.isError ? (
        <div
          role="alert"
          className="rounded-[16px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] p-6 text-[var(--color-danger-text)]"
        >
          <p className="font-medium">
            Gagal memuat task:{' '}
            {tasksQuery.error instanceof Error ? tasksQuery.error.message : 'Terjadi gangguan.'}
          </p>
          <p className="mt-1 text-sm">
            Pastikan koneksi internet stabil dan migrasi SQL sudah dijalankan di Supabase.
          </p>
          <button
            type="button"
            onClick={() => void tasksQuery.refetch()}
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--color-danger-text)] hover:opacity-90 active:translate-y-px"
          >
            Coba muat ulang
          </button>
        </div>
      ) : tasks.length === 0 ? (
        <section
          aria-label="Daftar kosong"
          className="rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-6 sm:p-8"
        >
          <h2 className="font-display text-lg font-semibold">Belum ada pekerjaan tercatat</h2>
          <p className="font-editorial mt-1.5 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
            Mulai dari tugas terdekat minggu ini, misalnya laporan kuliah atau target harian, agar
            progres minggu ini bisa dihitung otomatis.
          </p>
          <button
            type="button"
            onClick={openCreateDialog}
            className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px"
          >
            <PlusIcon width={16} height={16} />
            <span>Tambah task pertama</span>
          </button>
        </section>
      ) : (
        <>
          <section aria-labelledby="heading-prioritas-hari-ini">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-strong)] pb-2.5">
              <h2 id="heading-prioritas-hari-ini" className="font-display text-lg font-semibold">
                Perlu perhatian sekarang ({focusTasks.length})
              </h2>
              <Link
                to="/task"
                className="inline-flex min-h-11 items-center text-xs font-semibold underline underline-offset-4"
              >
                Lihat seluruh task ({tasks.length})
              </Link>
            </div>

            {focusTasks.length === 0 ? (
              <p className="font-editorial py-6 text-sm text-[var(--text-secondary)]">
                Tidak ada task yang terlambat, jatuh tempo hari ini, atau berstatus In Progress.
              </p>
            ) : (
              <ul>
                {focusTasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    today={today}
                    area={task.area_id ? (areaById.get(task.area_id) ?? null) : null}
                    goal={task.goal_id ? (goalById.get(task.goal_id) ?? null) : null}
                    busy={updateTask.isPending && updateTask.variables?.id === task.id}
                    onStatusChange={handleStatusChange}
                    onEdit={openEditDialog}
                    onDelete={(target) => {
                      deleteTask.reset()
                      setDeletingTask(target)
                    }}
                  />
                ))}
              </ul>
            )}
          </section>

          {otherOpenTasks.length > 0 ? (
            <section aria-labelledby="heading-antrean-lain">
              <div className="border-b border-[var(--border-subtle)] pb-2.5">
                <h2 id="heading-antrean-lain" className="font-display text-lg font-semibold">
                  Antrean berikutnya ({otherOpenTasks.length})
                </h2>
              </div>
              <ul>
                {otherOpenTasks.slice(0, 5).map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    today={today}
                    area={task.area_id ? (areaById.get(task.area_id) ?? null) : null}
                    goal={task.goal_id ? (goalById.get(task.goal_id) ?? null) : null}
                    busy={updateTask.isPending && updateTask.variables?.id === task.id}
                    onStatusChange={handleStatusChange}
                    onEdit={openEditDialog}
                    onDelete={(target) => {
                      deleteTask.reset()
                      setDeletingTask(target)
                    }}
                  />
                ))}
              </ul>
            </section>
          ) : null}

          {completedToday.length > 0 ? (
            <section aria-labelledby="heading-selesai-hari-ini">
              <div className="border-b border-[var(--border-subtle)] pb-2.5">
                <h2 id="heading-selesai-hari-ini" className="font-display text-lg font-semibold">
                  Selesai hari ini ({completedToday.length})
                </h2>
              </div>
              <ul>
                {completedToday.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    today={today}
                    area={task.area_id ? (areaById.get(task.area_id) ?? null) : null}
                    goal={task.goal_id ? (goalById.get(task.goal_id) ?? null) : null}
                    busy={updateTask.isPending && updateTask.variables?.id === task.id}
                    onStatusChange={handleStatusChange}
                    onEdit={openEditDialog}
                    onDelete={(target) => {
                      deleteTask.reset()
                      setDeletingTask(target)
                    }}
                  />
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}

      <section
        aria-labelledby="heading-ringkasan-minggu"
        className="flex flex-col gap-4 rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <p className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
            MINGGU BERJALAN · {formatWeekRange(currentMonday).toUpperCase()}
          </p>
          <h2 id="heading-ringkasan-minggu" className="font-display mt-1 text-lg font-semibold">
            {thisWeekStats.completed} task selesai minggu ini ({thisWeekStats.onTime} tepat waktu,{' '}
            {thisWeekStats.late} terlambat)
          </h2>
          <p className="font-editorial mt-1 text-sm text-[var(--text-secondary)]">
            {isWeeklyReviewFilled(thisWeekReview)
              ? `Catatan review minggu ini sudah tersimpan${thisWeekReview?.score ? ` dengan skor ${thisWeekReview.score}/5` : ''}.`
              : 'Catat progress dan regress minggu ini supaya evaluasi akhir bulan punya data lengkap.'}
          </p>
        </div>

        <Link
          to={`/review?tab=mingguan&week=${currentMonday}`}
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px"
        >
          {isWeeklyReviewFilled(thisWeekReview) ? 'Lihat review minggu ini' : 'Isi review mingguan'}
        </Link>
      </section>

      {activeGoals.length > 0 ? (
        <section aria-labelledby="heading-goal-aktif" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-strong)] pb-2.5">
            <h2 id="heading-goal-aktif" className="font-display text-lg font-semibold">
              Goal aktif ({activeGoals.length})
            </h2>
            <Link
              to="/goal"
              className="inline-flex min-h-11 items-center text-xs font-semibold underline underline-offset-4"
            >
              Kelola semua goal
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {activeGoals.slice(0, 4).map((goal) => {
              const linked = tasks.filter((t) => t.goal_id === goal.id)
              const done = linked.filter((t) => t.status === 'done').length
              const pct = progressPercent(linked)
              const area = goal.area_id ? (areaById.get(goal.area_id) ?? null) : null
              return (
                <Link
                  key={goal.id}
                  to={`/goal/${goal.id}`}
                  className="block rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 transition-colors hover:bg-[var(--bg-subtle)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-label inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                      {area ? (
                        <>
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-2.5 shrink-0 rounded-full border border-[var(--border-strong)]"
                            style={{ backgroundColor: area.color }}
                          />
                          <span>{area.name}</span>
                        </>
                      ) : (
                        <span>Tanpa area</span>
                      )}
                    </span>
                    <span className="font-mono-label text-xs font-semibold text-[var(--text-primary)]">
                      {pct}%
                    </span>
                  </div>
                  <p className="font-display mt-1.5 text-sm font-semibold break-words">
                    {goal.title}
                  </p>
                  <p className="font-mono-label mt-2 text-[11px] font-semibold text-[var(--text-secondary)]">
                    {linked.length === 0
                      ? 'BELUM ADA TASK'
                      : `${done}/${linked.length} TASK SELESAI`}
                  </p>
                </Link>
              )
            })}
          </div>
        </section>
      ) : null}

      <TaskFormDialog
        open={formOpen}
        initialTask={editingTask}
        areas={areas}
        goals={goals}
        submitting={createTask.isPending || updateTask.isPending}
        submitError={submitError}
        onClose={() => {
          setFormOpen(false)
          setEditingTask(null)
        }}
        onSubmit={handleSaveTask}
      />

      <DeleteTaskDialog
        task={deletingTask}
        deleting={deleteTask.isPending}
        deleteError={deleteError}
        onCancel={() => setDeletingTask(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
