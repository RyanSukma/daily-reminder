import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { PlusIcon } from '../components/Icons'
import { DeleteGoalDialog } from '../components/goals/DeleteGoalDialog'
import { GoalFormDialog } from '../components/goals/GoalFormDialog'
import { DeleteTaskDialog } from '../components/tasks/DeleteTaskDialog'
import { TaskFormDialog } from '../components/tasks/TaskFormDialog'
import { TaskRow } from '../components/tasks/TaskRow'
import { useAreas } from '../hooks/useAreas'
import { useDeleteGoal, useGoals, useUpdateGoal } from '../hooks/useGoals'
import { useCreateTask, useDeleteTask, useTasks, useUpdateTask } from '../hooks/useTasks'
import { formatDate, todayWib } from '../lib/dates'
import { sortTasks } from '../lib/filters'
import { progressPercent } from '../lib/metrics'
import {
  GOAL_STATUS_LABEL,
  type Area,
  type Goal,
  type GoalInput,
  type GoalStatus,
  type Task,
  type TaskInput,
  type TaskStatus,
} from '../lib/types'

const EMPTY_AREAS: Area[] = []
const EMPTY_GOALS: Goal[] = []
const EMPTY_TASKS: Task[] = []

export function GoalDetailPage() {
  const { goalId } = useParams<{ goalId: string }>()
  const navigate = useNavigate()
  const today = todayWib()

  const areasQuery = useAreas()
  const goalsQuery = useGoals()
  const tasksQuery = useTasks()

  const updateGoal = useUpdateGoal()
  const deleteGoal = useDeleteGoal()
  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
  const deleteTask = useDeleteTask()

  const [goalFormOpen, setGoalFormOpen] = useState(false)
  const [confirmDeleteGoal, setConfirmDeleteGoal] = useState(false)
  const [taskFormOpen, setTaskFormOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [deletingTask, setDeletingTask] = useState<Task | null>(null)
  const [inlineError, setInlineError] = useState<string | null>(null)

  const areas = areasQuery.data ?? EMPTY_AREAS
  const goals = goalsQuery.data ?? EMPTY_GOALS
  const tasks = tasksQuery.data ?? EMPTY_TASKS

  const goal: Goal | null = useMemo(
    () => goals.find((g) => g.id === goalId) ?? null,
    [goals, goalId],
  )

  useEffect(() => {
    document.title = goal ? `${goal.title} · Goal · Progres` : 'Detail Goal · Progres'
  }, [goal])

  const areaById = useMemo(() => {
    const map = new Map<string, Area>()
    for (const a of areas) map.set(a.id, a)
    return map
  }, [areas])

  const goalById = useMemo(() => {
    const map = new Map<string, Goal>()
    for (const g of goals) map.set(g.id, g)
    return map
  }, [goals])

  const linkedTasks = useMemo(() => {
    if (!goal) return []
    return sortTasks(
      tasks.filter((t) => t.goal_id === goal.id),
      'due',
    )
  }, [tasks, goal])

  const doneCount = useMemo(
    () => linkedTasks.filter((t) => t.status === 'done').length,
    [linkedTasks],
  )
  const pct = useMemo(() => progressPercent(linkedTasks), [linkedTasks])

  const isLoading = goalsQuery.isLoading || areasQuery.isLoading || tasksQuery.isLoading
  const isError = goalsQuery.isError || areasQuery.isError || tasksQuery.isError

  if (isLoading) {
    return (
      <div
        role="status"
        className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 text-sm text-[var(--text-secondary)]"
      >
        Memuat detail goal dan daftar task terkait...
      </div>
    )
  }

  if (isError) {
    const msg =
      (goalsQuery.error ?? areasQuery.error ?? tasksQuery.error) instanceof Error
        ? ((goalsQuery.error ?? areasQuery.error ?? tasksQuery.error) as Error).message
        : 'Terjadi gangguan.'
    return (
      <div
        role="alert"
        className="rounded-[16px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] p-6 text-[var(--color-danger-text)]"
      >
        <p className="font-medium">Gagal memuat detail goal: {msg}</p>
        <button
          type="button"
          onClick={() => {
            void goalsQuery.refetch()
            void tasksQuery.refetch()
          }}
          className="mt-4 inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--color-danger-text)]"
        >
          Coba muat ulang
        </button>
      </div>
    )
  }

  if (!goal) {
    return (
      <div className="space-y-4">
        <Link
          to="/goal"
          className="inline-flex min-h-11 items-center text-xs font-semibold underline underline-offset-4"
        >
          Kembali ke daftar Goal
        </Link>
        <section className="rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-6">
          <h1 className="font-display text-xl font-semibold">Goal tidak ditemukan</h1>
          <p className="font-editorial mt-1.5 text-sm text-[var(--text-secondary)]">
            Goal ini mungkin sudah dihapus atau tautannya tidak lagi berlaku.
          </p>
        </section>
      </div>
    )
  }

  const area = goal.area_id ? (areaById.get(goal.area_id) ?? null) : null
  const pastTarget =
    goal.status === 'active' && goal.target_date !== null && goal.target_date < today

  const handleGoalSave = async (input: GoalInput) => {
    setInlineError(null)
    await updateGoal.mutateAsync({ id: goal.id, patch: input })
    setGoalFormOpen(false)
  }

  const handleToggleGoalAchieved = (nextStatus: GoalStatus) => {
    setInlineError(null)
    updateGoal.mutate(
      { id: goal.id, patch: { status: nextStatus } },
      {
        onError: (err) => {
          setInlineError(err instanceof Error ? err.message : 'Gagal memperbarui status goal.')
        },
      },
    )
  }

  const handleDeleteGoal = async (target: Goal) => {
    await deleteGoal.mutateAsync(target.id)
    setConfirmDeleteGoal(false)
    void navigate('/goal', { replace: true })
  }

  const handleSaveTask = async (input: TaskInput) => {
    setInlineError(null)
    if (editingTask) {
      await updateTask.mutateAsync({ id: editingTask.id, patch: input })
    } else {
      await createTask.mutateAsync(input)
    }
    setTaskFormOpen(false)
    setEditingTask(null)
  }

  const handleTaskStatusChange = (task: Task, nextStatus: TaskStatus) => {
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

  const handleConfirmDeleteTask = async (task: Task) => {
    setInlineError(null)
    await deleteTask.mutateAsync(task.id)
    setDeletingTask(null)
  }

  const goalSubmitError = updateGoal.error instanceof Error ? updateGoal.error.message : null
  const goalDeleteError = deleteGoal.error instanceof Error ? deleteGoal.error.message : null
  const taskSubmitError =
    (editingTask ? updateTask.error : createTask.error) instanceof Error
      ? ((editingTask ? updateTask.error : createTask.error) as Error).message
      : null
  const taskDeleteError = deleteTask.error instanceof Error ? deleteTask.error.message : null
  const busyTaskId = updateTask.isPending ? (updateTask.variables?.id ?? null) : null

  return (
    <div className="space-y-8">
      <div>
        <Link
          to="/goal"
          className="font-mono-label inline-flex min-h-11 items-center text-xs font-semibold text-[var(--text-secondary)] underline underline-offset-4 hover:text-[var(--text-primary)]"
        >
          Kembali ke daftar Goal
        </Link>
      </div>

      <section
        aria-label="Ringkasan goal"
        className="rounded-[16px] bg-[var(--bg-focal)] p-6 text-[var(--text-focal)] sm:p-8"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          {area ? (
            <span className="font-mono-label inline-flex items-center gap-2 rounded-full border border-white/25 px-3 py-0.5 text-xs font-semibold text-[var(--text-focal)]">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full border border-white/70"
                style={{ backgroundColor: area.color }}
              />
              <span>{area.name}</span>
            </span>
          ) : (
            <span className="font-mono-label inline-flex items-center rounded-full border border-white/25 px-3 py-0.5 text-xs font-semibold text-[var(--text-focal-muted)]">
              Tanpa area
            </span>
          )}

          <span
            className={`font-mono-label inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold ${
              goal.status === 'achieved'
                ? 'bg-[var(--color-accent)] text-[var(--color-accent-ink)]'
                : 'bg-white/15 text-[var(--text-focal)]'
            }`}
          >
            Status: {GOAL_STATUS_LABEL[goal.status]}
          </span>

          {goal.target_date ? (
            <span
              className={`font-mono-label inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold ${
                pastTarget
                  ? 'bg-[var(--color-primary)] text-[var(--color-primary-ink)]'
                  : 'border border-white/25 text-[var(--text-focal-muted)]'
              }`}
            >
              {pastTarget
                ? `Lewat target · ${formatDate(goal.target_date)}`
                : `Target ${formatDate(goal.target_date)}`}
            </span>
          ) : null}
        </div>

        <h1 className="font-display mt-4 text-[clamp(1.75rem,3.6vw,2.5rem)] leading-[1.08] font-medium tracking-tight break-words">
          {goal.title}
        </h1>

        {goal.description ? (
          <p className="font-editorial mt-3 max-w-2xl text-base leading-relaxed break-words text-[var(--text-focal-muted)]">
            {goal.description}
          </p>
        ) : null}

        <div className="mt-6 border-t border-white/15 pt-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-mono-label text-xs font-semibold text-[var(--text-focal-muted)]">
              {linkedTasks.length === 0
                ? 'BELUM ADA TASK TERKAIT (0%)'
                : `${doneCount} DARI ${linkedTasks.length} TASK SELESAI`}
            </span>
            <span className="font-display text-3xl font-semibold text-[var(--color-accent)]">
              {pct}%
            </span>
          </div>

          <div
            role="progressbar"
            aria-label={`Progres ${goal.title}`}
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-2 h-3.5 w-full overflow-hidden rounded-full border border-white/35 bg-black/25"
          >
            <div
              className="h-full bg-[var(--color-accent)] transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-5">
          <button
            type="button"
            onClick={() => {
              createTask.reset()
              updateTask.reset()
              setEditingTask(null)
              setTaskFormOpen(true)
            }}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[8px] bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-[var(--color-primary-ink)] transition-colors hover:bg-[var(--color-primary-hover)] active:translate-y-px"
          >
            <PlusIcon width={16} height={16} />
            <span>Tambah task untuk goal ini</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {goal.status !== 'achieved' ? (
              <button
                type="button"
                disabled={updateGoal.isPending}
                onClick={() => handleToggleGoalAchieved('achieved')}
                className="inline-flex min-h-11 items-center justify-center rounded-[8px] bg-[var(--color-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--color-accent-ink)] active:translate-y-px disabled:opacity-60"
              >
                Tandai tercapai
              </button>
            ) : (
              <button
                type="button"
                disabled={updateGoal.isPending}
                onClick={() => handleToggleGoalAchieved('active')}
                className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-white/40 px-3.5 py-2 text-xs font-semibold text-[var(--text-focal)] hover:bg-white/10 active:translate-y-px disabled:opacity-60"
              >
                Aktifkan kembali
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                updateGoal.reset()
                setGoalFormOpen(true)
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-white/40 px-3.5 py-2 text-xs font-semibold text-[var(--text-focal)] hover:bg-white/10 active:translate-y-px"
            >
              Ubah goal
            </button>

            <button
              type="button"
              onClick={() => {
                deleteGoal.reset()
                setConfirmDeleteGoal(true)
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--color-primary)] hover:bg-white/10 active:translate-y-px"
            >
              Hapus goal
            </button>
          </div>
        </div>
      </section>

      {inlineError ? (
        <div
          role="alert"
          className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger-text)]"
        >
          {inlineError}
        </div>
      ) : null}

      <section aria-labelledby="heading-task-terkait">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-strong)] pb-2.5">
          <h2 id="heading-task-terkait" className="font-display text-lg font-semibold">
            Task terkait ({linkedTasks.length})
          </h2>
          <Link
            to={`/task?goal=${goal.id}`}
            className="inline-flex min-h-11 items-center text-xs font-semibold underline underline-offset-4"
          >
            Buka di Semua Task atau Kanban
          </Link>
        </div>

        {linkedTasks.length === 0 ? (
          <div className="py-6">
            <p className="font-editorial text-sm text-[var(--text-secondary)]">
              Belum ada task yang terhubung ke goal ini. Tambahkan langkah kerja pertama supaya
              persentase progres mulai bergerak.
            </p>
          </div>
        ) : (
          <ul>
            {linkedTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                today={today}
                area={task.area_id ? (areaById.get(task.area_id) ?? null) : null}
                goal={task.goal_id ? (goalById.get(task.goal_id) ?? null) : null}
                hideGoalBadge
                busy={busyTaskId === task.id}
                onStatusChange={handleTaskStatusChange}
                onEdit={(target) => {
                  createTask.reset()
                  updateTask.reset()
                  setEditingTask(target)
                  setTaskFormOpen(true)
                }}
                onDelete={(target) => {
                  deleteTask.reset()
                  setDeletingTask(target)
                }}
              />
            ))}
          </ul>
        )}
      </section>

      <GoalFormDialog
        open={goalFormOpen}
        areas={areas}
        initialGoal={goal}
        submitting={updateGoal.isPending}
        submitError={goalSubmitError}
        onClose={() => setGoalFormOpen(false)}
        onSubmit={handleGoalSave}
      />

      <DeleteGoalDialog
        goal={confirmDeleteGoal ? goal : null}
        deleting={deleteGoal.isPending}
        deleteError={goalDeleteError}
        onCancel={() => setConfirmDeleteGoal(false)}
        onConfirm={handleDeleteGoal}
      />

      <TaskFormDialog
        open={taskFormOpen}
        initialTask={editingTask}
        areas={areas}
        goals={goals}
        defaultAreaId={goal.area_id}
        defaultGoalId={goal.id}
        submitting={createTask.isPending || updateTask.isPending}
        submitError={taskSubmitError}
        onClose={() => {
          setTaskFormOpen(false)
          setEditingTask(null)
        }}
        onSubmit={handleSaveTask}
      />

      <DeleteTaskDialog
        task={deletingTask}
        deleting={deleteTask.isPending}
        deleteError={taskDeleteError}
        onCancel={() => setDeletingTask(null)}
        onConfirm={handleConfirmDeleteTask}
      />
    </div>
  )
}
