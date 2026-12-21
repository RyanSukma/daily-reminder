import { useMemo, useState } from 'react'
import { PlusIcon } from '../components/Icons'
import { DeleteTaskDialog } from '../components/tasks/DeleteTaskDialog'
import { TaskFormDialog } from '../components/tasks/TaskFormDialog'
import { TaskRow } from '../components/tasks/TaskRow'
import { useCreateTask, useDeleteTask, useTasks, useUpdateTask } from '../hooks/useTasks'
import { todayWib } from '../lib/dates'
import type { Task, TaskInput, TaskPriority, TaskStatus } from '../lib/types'

const STATUS_WEIGHT: Record<TaskStatus, number> = {
  in_progress: 0,
  todo: 1,
  done: 2,
}

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
}

const EMPTY_TASKS: Task[] = []

export function TasksPage() {
  const today = todayWib()
  const tasksQuery = useTasks()
  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
  const deleteTask = useDeleteTask()

  const [formOpen, setFormOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [deletingTask, setDeletingTask] = useState<Task | null>(null)
  const [inlineError, setInlineError] = useState<string | null>(null)

  const tasks = tasksQuery.data ?? EMPTY_TASKS

  const { openTasks, doneTasks } = useMemo(() => {
    const active: Task[] = []
    const completed: Task[] = []

    for (const task of tasks) {
      if (task.status === 'done') completed.push(task)
      else active.push(task)
    }

    active.sort((a, b) => {
      if (STATUS_WEIGHT[a.status] !== STATUS_WEIGHT[b.status]) {
        return STATUS_WEIGHT[a.status] - STATUS_WEIGHT[b.status]
      }
      if (a.due_date && b.due_date && a.due_date !== b.due_date) {
        return a.due_date.localeCompare(b.due_date)
      }
      if (a.due_date && !b.due_date) return -1
      if (!a.due_date && b.due_date) return 1
      if (PRIORITY_WEIGHT[a.priority] !== PRIORITY_WEIGHT[b.priority]) {
        return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]
      }
      return b.created_at.localeCompare(a.created_at)
    })

    completed.sort((a, b) =>
      (b.completed_at ?? b.updated_at).localeCompare(a.completed_at ?? a.updated_at),
    )

    return { openTasks: active, doneTasks: completed }
  }, [tasks])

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
      <header className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
            BUKU DAFTAR · {tasks.length} TASK TERCATAT
          </p>
          <h1 className="font-display mt-2 text-[clamp(1.85rem,4vw,2.75rem)] leading-[1.06] font-medium tracking-tight">
            Semua task
          </h1>
          <p className="font-editorial mt-2 max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
            Kelola seluruh daftar pekerjaan, perbarui status pengerjaan, atau tandai selesai.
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

      {inlineError ? (
        <div
          role="alert"
          className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger-text)]"
        >
          {inlineError}
        </div>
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
                Semua task yang tercatat sudah selesai dikerjakan.
              </p>
            ) : (
              <ul>
                {openTasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    today={today}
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
        </div>
      )}

      <TaskFormDialog
        open={formOpen}
        initialTask={editingTask}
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
