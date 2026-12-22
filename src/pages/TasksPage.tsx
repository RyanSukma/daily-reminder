import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { PlusIcon } from '../components/Icons'
import { ReminderBanner } from '../components/ReminderBanner'
import { DeleteTaskDialog } from '../components/tasks/DeleteTaskDialog'
import { KanbanBoard } from '../components/tasks/KanbanBoard'
import { TaskFilters } from '../components/tasks/TaskFilters'
import { TaskFormDialog } from '../components/tasks/TaskFormDialog'
import { TaskRow } from '../components/tasks/TaskRow'
import { useAreas } from '../hooks/useAreas'
import { useGoals } from '../hooks/useGoals'
import { useMonthlyReviews, useWeeklyReviews } from '../hooks/useReviews'
import { useCreateTask, useDeleteTask, useTasks, useUpdateTask } from '../hooks/useTasks'
import { todayWib } from '../lib/dates'
import {
  DEFAULT_TASK_FILTERS,
  filterTasks,
  hasActiveFilters,
  parseTaskFilters,
  serializeTaskFilters,
  sortTasks,
  type TaskFilterState,
} from '../lib/filters'
import {
  STATUS_LABEL,
  type Area,
  type Goal,
  type MonthlyReview,
  type Task,
  type TaskInput,
  type TaskPatch,
  type TaskStatus,
  type WeeklyReview,
} from '../lib/types'

const EMPTY_TASKS: Task[] = []
const EMPTY_AREAS: Area[] = []
const EMPTY_GOALS: Goal[] = []
const EMPTY_WEEKLY: WeeklyReview[] = []
const EMPTY_MONTHLY: MonthlyReview[] = []

export function TasksPage() {
  const today = todayWib()
  const [searchParams, setSearchParams] = useSearchParams()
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
  const areaById = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas])
  const goalById = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals])
  const filters = useMemo(() => parseTaskFilters(searchParams), [searchParams])
  const filtersActive = hasActiveFilters(filters)

  const filteredTasks = useMemo(
    () => filterTasks(tasks, filters, today),
    [tasks, filters, today],
  )

  const sortedFilteredTasks = useMemo(
    () => sortTasks(filteredTasks, filters.sort),
    [filteredTasks, filters.sort],
  )

  const { openTasks, doneTasks } = useMemo(() => {
    const active: Task[] = []
    const completed: Task[] = []
    for (const task of sortedFilteredTasks) {
      if (task.status === 'done') completed.push(task)
      else active.push(task)
    }
    return { openTasks: active, doneTasks: completed }
  }, [sortedFilteredTasks])

  const updateFilters = (patch: Partial<TaskFilterState>) => {
    const next: TaskFilterState = { ...filters, ...patch }
    setSearchParams(serializeTaskFilters(next), { replace: true })
  }

  const resetFilters = () => {
    const next: TaskFilterState = {
      ...DEFAULT_TASK_FILTERS,
      view: filters.view,
      sort: filters.sort,
    }
    setSearchParams(serializeTaskFilters(next), { replace: true })
  }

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

  const handlePatchTask = (task: Task, patch: TaskPatch) => {
    setInlineError(null)
    updateTask.mutate(
      { id: task.id, patch },
      {
        onError: (err) => {
          setInlineError(err instanceof Error ? err.message : 'Gagal memperbarui task.')
        },
      },
    )
  }

  const handleStatusChange = (task: Task, nextStatus: TaskStatus) => {
    handlePatchTask(task, { status: nextStatus })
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
  const busyTaskId = updateTask.isPending ? (updateTask.variables?.id ?? null) : null

  return (
    <div className="space-y-7">
      <header className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
            BUKU DAFTAR · {tasks.length} TASK TERCATAT
          </p>
          <h1 className="font-display mt-2 text-[clamp(1.85rem,4vw,2.75rem)] leading-[1.06] font-medium tracking-tight">
            Semua task
          </h1>
          <p className="font-editorial mt-2 max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
            Saring berdasarkan tenggat dan prioritas, atau beralih antara tampilan Daftar dan papan
            Kanban.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateDialog}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[8px] border border-[var(--color-primary-ink)]/20 bg-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--color-primary-ink)] transition-colors hover:bg-[var(--color-primary-hover)] active:translate-y-px"
        >
          <PlusIcon width={18} height={18} />
          <span>Tambah task</span>
        </button>
      </header>

      {!tasksQuery.isLoading && !tasksQuery.isError ? (
        <ReminderBanner
          tasks={tasks}
          today={today}
          weeklyReviews={weeklyReviewsQuery.data ?? EMPTY_WEEKLY}
          monthlyReviews={monthlyReviewsQuery.data ?? EMPTY_MONTHLY}
        />
      ) : null}

      {inlineError ? (
        <div
          role="alert"
          className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger-text)]"
        >
          {inlineError}
        </div>
      ) : null}

      {!tasksQuery.isLoading && !tasksQuery.isError && (tasks.length > 0 || filtersActive) ? (
        <TaskFilters
          filters={filters}
          areas={areas}
          goals={goals}
          totalCount={tasks.length}
          filteredCount={filteredTasks.length}
          onChange={updateFilters}
          onReset={resetFilters}
        />
      ) : null}

      {tasksQuery.isLoading ? (
        <div
          role="status"
          className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 text-sm text-[var(--text-secondary)]"
        >
          Memuat seluruh daftar task...
        </div>
      ) : tasksQuery.isError ? (
        <div
          role="alert"
          className="rounded-[16px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] p-6 text-[var(--color-danger-text)]"
        >
          <p className="font-medium">
            Gagal memuat daftar task:{' '}
            {tasksQuery.error instanceof Error ? tasksQuery.error.message : 'Terjadi gangguan.'}
          </p>
          <p className="mt-1 text-sm">
            Periksa koneksi Supabase kamu lalu tekan tombol muat ulang.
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
          aria-label="Daftar task kosong"
          className="rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-6 sm:p-8"
        >
          <h2 className="font-display text-lg font-semibold">Daftar task masih kosong</h2>
          <p className="font-editorial mt-1.5 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
            Tambahkan tugas kuliah, pekerjaan harian, atau langkah kecil yang ingin diselesaikan
            minggu ini.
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
      ) : filteredTasks.length === 0 ? (
        <section
          aria-label="Hasil pencarian kosong"
          className="rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-6 sm:p-8"
        >
          <h2 className="font-display text-lg font-semibold">
            Tidak ada task yang sesuai filter
          </h2>
          <p className="font-editorial mt-1.5 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
            Ubah kata kunci pencarian atau hapus salah satu saringan status, prioritas, dan jatuh
            tempo untuk melihat kembali daftar task kamu.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px"
          >
            Reset semua filter
          </button>
        </section>
      ) : filters.view === 'kanban' ? (
        <KanbanBoard
          tasks={filteredTasks}
          today={today}
          areaById={areaById}
          goalById={goalById}
          busyTaskId={busyTaskId}
          onMoveTask={handlePatchTask}
          onEdit={openEditDialog}
          onDelete={(target) => {
            deleteTask.reset()
            setDeletingTask(target)
          }}
        />
      ) : filters.status !== 'all' ? (
        <section aria-labelledby="heading-task-tersaring">
          <div className="border-b border-[var(--border-strong)] pb-2.5">
            <h2 id="heading-task-tersaring" className="font-display text-lg font-semibold">
              Status {STATUS_LABEL[filters.status]} ({sortedFilteredTasks.length})
            </h2>
          </div>
          <ul>
            {sortedFilteredTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                today={today}
                area={task.area_id ? (areaById.get(task.area_id) ?? null) : null}
                goal={task.goal_id ? (goalById.get(task.goal_id) ?? null) : null}
                busy={busyTaskId === task.id}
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
      ) : (
        <div className="space-y-10">
          <section aria-labelledby="heading-task-aktif">
            <div className="border-b border-[var(--border-strong)] pb-2.5">
              <h2 id="heading-task-aktif" className="font-display text-lg font-semibold">
                Belum selesai ({openTasks.length})
              </h2>
            </div>

            {openTasks.length === 0 ? (
              <p className="font-editorial py-6 text-sm text-[var(--text-secondary)]">
                Semua task yang sesuai filter sudah selesai dikerjakan.
              </p>
            ) : (
              <ul>
                {openTasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    today={today}
                    area={task.area_id ? (areaById.get(task.area_id) ?? null) : null}
                    goal={task.goal_id ? (goalById.get(task.goal_id) ?? null) : null}
                    busy={busyTaskId === task.id}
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

          {doneTasks.length > 0 ? (
            <section aria-labelledby="heading-task-selesai">
              <div className="border-b border-[var(--border-subtle)] pb-2.5">
                <h2 id="heading-task-selesai" className="font-display text-lg font-semibold">
                  Selesai ({doneTasks.length})
                </h2>
              </div>
              <ul>
                {doneTasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    today={today}
                    area={task.area_id ? (areaById.get(task.area_id) ?? null) : null}
                    goal={task.goal_id ? (goalById.get(task.goal_id) ?? null) : null}
                    busy={busyTaskId === task.id}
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
        </div>
      )}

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
