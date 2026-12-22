import { useMemo, useState } from 'react'
import {
  useCreateDailyTask,
  useDailyTaskLogs,
  useDailyTasks,
  useDeleteDailyTask,
  useToggleDailyTaskCompletion,
  useUpdateDailyTask,
} from '../../hooks/useDailyTasks'
import {
  buildCompletedDateMap,
  computeDailyTaskStreak,
  formatScheduleDays,
  isDailyTaskScheduledOn,
} from '../../lib/daily-tasks'
import type { Area, DailyTask, DailyTaskInput, DailyTaskLog, DateString } from '../../lib/types'
import { CheckIcon, PlusIcon } from '../Icons'
import { DailyTaskFormDialog } from './DailyTaskFormDialog'
import { DeleteDailyTaskDialog } from './DeleteDailyTaskDialog'

interface DailyTasksSectionProps {
  today: DateString
  areas: Area[]
}

const EMPTY_DAILY_TASKS: DailyTask[] = []
const EMPTY_DAILY_LOGS: DailyTaskLog[] = []

export function DailyTasksSection({ today, areas }: DailyTasksSectionProps) {
  const dailyTasksQuery = useDailyTasks()
  const logsQuery = useDailyTaskLogs()

  const createDailyTask = useCreateDailyTask()
  const updateDailyTask = useUpdateDailyTask()
  const deleteDailyTask = useDeleteDailyTask()
  const toggleCompletion = useToggleDailyTaskCompletion()

  const [formOpen, setFormOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<DailyTask | null>(null)
  const [deletingTask, setDeletingTask] = useState<DailyTask | null>(null)
  const [showAllSchedules, setShowAllSchedules] = useState(false)
  const [inlineError, setInlineError] = useState<string | null>(null)

  const dailyTasks = dailyTasksQuery.data ?? EMPTY_DAILY_TASKS
  const logs = logsQuery.data ?? EMPTY_DAILY_LOGS

  const areaById = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas])
  const completedMap = useMemo(() => buildCompletedDateMap(logs), [logs])

  const { scheduledToday, offScheduleTasks, doneTodayCount } = useMemo(() => {
    const todayList: DailyTask[] = []
    const otherList: DailyTask[] = []
    let doneCount = 0

    for (const dt of dailyTasks) {
      if (isDailyTaskScheduledOn(dt, today)) {
        todayList.push(dt)
        if (completedMap.get(dt.id)?.has(today)) {
          doneCount++
        }
      } else {
        otherList.push(dt)
      }
    }

    return {
      scheduledToday: todayList,
      offScheduleTasks: otherList,
      doneTodayCount: doneCount,
    }
  }, [dailyTasks, completedMap, today])

  const openCreate = () => {
    createDailyTask.reset()
    updateDailyTask.reset()
    setEditingTask(null)
    setFormOpen(true)
  }

  const openEdit = (task: DailyTask) => {
    createDailyTask.reset()
    updateDailyTask.reset()
    setEditingTask(task)
    setFormOpen(true)
  }

  const handleSave = async (input: DailyTaskInput) => {
    setInlineError(null)
    if (editingTask) {
      await updateDailyTask.mutateAsync({ id: editingTask.id, patch: input })
    } else {
      await createDailyTask.mutateAsync(input)
    }
    setFormOpen(false)
    setEditingTask(null)
  }

  const handleToggleToday = (task: DailyTask, currentlyDone: boolean) => {
    setInlineError(null)
    toggleCompletion.mutate(
      {
        dailyTaskId: task.id,
        completedOn: today,
        completed: !currentlyDone,
      },
      {
        onError: (err) => {
          setInlineError(
            err instanceof Error ? err.message : 'Gagal memperbarui status centang harian.',
          )
        },
      },
    )
  }

  const handleConfirmDelete = async (task: DailyTask) => {
    setInlineError(null)
    await deleteDailyTask.mutateAsync(task.id)
    setDeletingTask(null)
  }

  const isLoading = dailyTasksQuery.isLoading || logsQuery.isLoading
  const isError = dailyTasksQuery.isError || logsQuery.isError
  const fetchError =
    (dailyTasksQuery.error ?? logsQuery.error) instanceof Error
      ? ((dailyTasksQuery.error ?? logsQuery.error) as Error).message
      : 'Terjadi gangguan.'

  const submitError =
    (editingTask ? updateDailyTask.error : createDailyTask.error) instanceof Error
      ? ((editingTask ? updateDailyTask.error : createDailyTask.error) as Error).message
      : null
  const deleteError = deleteDailyTask.error instanceof Error ? deleteDailyTask.error.message : null

  const visibleTasks = showAllSchedules ? dailyTasks : scheduledToday

  return (
    <section aria-labelledby="heading-task-harian-tetap" className="space-y-4">
      <div className="flex flex-col gap-3 border-b border-[var(--border-strong)] pb-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-label text-[11px] font-semibold text-[var(--text-secondary)]">
            KEBIASAAN HARIAN · RESET TIAP 00.00 WIB
          </p>
          <h2 id="heading-task-harian-tetap" className="font-display mt-1 text-lg font-semibold">
            Task harian tetap{' '}
            {!isLoading && !isError && scheduledToday.length > 0
              ? `(${doneTodayCount}/${scheduledToday.length} selesai hari ini)`
              : ''}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {offScheduleTasks.length > 0 ? (
            <button
              type="button"
              aria-pressed={showAllSchedules}
              onClick={() => setShowAllSchedules((prev) => !prev)}
              className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] active:translate-y-px"
            >
              {showAllSchedules
                ? 'Hanya jadwal hari ini'
                : `Lihat jadwal lain (${offScheduleTasks.length})`}
            </button>
          ) : null}

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] active:translate-y-px"
          >
            <PlusIcon width={16} height={16} />
            <span>Tambah task harian</span>
          </button>
        </div>
      </div>

      {inlineError ? (
        <div
          role="alert"
          className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger-text)]"
        >
          {inlineError}
        </div>
      ) : null}

      {isLoading ? (
        <p
          role="status"
          className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 text-sm text-[var(--text-secondary)]"
        >
          Memuat daftar task harian tetap...
        </p>
      ) : isError ? (
        <div
          role="alert"
          className="rounded-[16px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] p-5 text-[var(--color-danger-text)]"
        >
          <p className="font-medium">Gagal memuat task harian: {fetchError}</p>
          <button
            type="button"
            onClick={() => {
              void dailyTasksQuery.refetch()
              void logsQuery.refetch()
            }}
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--color-danger-text)]"
          >
            Coba muat ulang
          </button>
        </div>
      ) : dailyTasks.length === 0 ? (
        <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-5">
          <p className="font-display text-sm font-semibold">Belum ada task harian tetap</p>
          <p className="font-editorial mt-1 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
            Tambahkan rutinitas yang ingin dijaga konsistensinya, misalnya membaca materi kuliah
            Senin sampai Jumat atau olahraga pagi setiap hari.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-3.5 inline-flex min-h-11 items-center justify-center gap-2 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px"
          >
            <PlusIcon width={15} height={15} />
            <span>Tambah task harian pertama</span>
          </button>
        </div>
      ) : visibleTasks.length === 0 ? (
        <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-5">
          <p className="font-editorial text-sm text-[var(--text-secondary)]">
            Tidak ada task harian yang dijadwalkan untuk hari ini. Ada {offScheduleTasks.length}{' '}
            task harian pada jadwal hari lain.
          </p>
          <button
            type="button"
            onClick={() => setShowAllSchedules(true)}
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)]"
          >
            Lihat seluruh jadwal ({dailyTasks.length})
          </button>
        </div>
      ) : (
        <ul>
          {visibleTasks.map((dt) => {
            const completedDates = completedMap.get(dt.id)
            const scheduledTodayFlag = isDailyTaskScheduledOn(dt, today)
            const isDoneToday = Boolean(completedDates?.has(today))
            const streak = computeDailyTaskStreak(dt, completedDates, today)
            const area = dt.area_id ? (areaById.get(dt.area_id) ?? null) : null
            const togglingThis =
              toggleCompletion.isPending && toggleCompletion.variables?.dailyTaskId === dt.id

            return (
              <li
                key={dt.id}
                className="border-b border-[var(--border-subtle)] py-3.5 last:border-b-0"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 flex-1 items-start gap-2">
                    <button
                      type="button"
                      disabled={togglingThis}
                      aria-pressed={isDoneToday}
                      aria-label={
                        isDoneToday
                          ? `Batalkan centang hari ini untuk "${dt.title}"`
                          : `Tandai task harian "${dt.title}" selesai hari ini`
                      }
                      onClick={() => handleToggleToday(dt, isDoneToday)}
                      className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[8px] transition-colors hover:bg-[var(--bg-subtle)] active:translate-y-px disabled:opacity-60"
                    >
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-[6px] border-2 ${
                          isDoneToday
                            ? 'border-[var(--color-accent-ink)] bg-[var(--color-accent)] text-[var(--color-accent-ink)]'
                            : 'border-[var(--border-strong)] bg-[var(--bg-canvas)]'
                        }`}
                      >
                        {isDoneToday ? <CheckIcon width={15} height={15} /> : null}
                      </span>
                    </button>

                    <div className="min-w-0 flex-1 pt-2">
                      <p
                        className={`font-display text-base font-medium leading-snug break-words ${
                          isDoneToday
                            ? 'text-[var(--text-secondary)] line-through'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {dt.title}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {area ? (
                          <span className="font-mono-label inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-primary)]">
                            <span
                              aria-hidden="true"
                              className="h-2.5 w-2.5 shrink-0 rounded-full border border-[var(--border-strong)]"
                              style={{ backgroundColor: area.color }}
                            />
                            <span>{area.name}</span>
                          </span>
                        ) : null}

                        <span className="font-mono-label inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
                          {formatScheduleDays(dt.days_of_week)}
                          {!scheduledTodayFlag ? ' · Libur hari ini' : ''}
                        </span>

                        {streak > 0 ? (
                          <span className="font-mono-label inline-flex items-center rounded-full bg-[var(--color-done-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-done-text)]">
                            Streak {streak} hari
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pl-13 sm:shrink-0 sm:pl-0">
                    <button
                      type="button"
                      onClick={() => openEdit(dt)}
                      aria-label={`Ubah task harian ${dt.title}`}
                      className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] active:translate-y-px"
                    >
                      Ubah
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        deleteDailyTask.reset()
                        setDeletingTask(dt)
                      }}
                      aria-label={`Hapus task harian ${dt.title}`}
                      className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--color-danger-text)] transition-colors hover:bg-[var(--color-danger-bg)] active:translate-y-px"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <DailyTaskFormDialog
        open={formOpen}
        areas={areas}
        initialTask={editingTask}
        submitting={createDailyTask.isPending || updateDailyTask.isPending}
        submitError={submitError}
        onClose={() => {
          setFormOpen(false)
          setEditingTask(null)
        }}
        onSubmit={handleSave}
      />

      <DeleteDailyTaskDialog
        task={deletingTask}
        deleting={deleteDailyTask.isPending}
        deleteError={deleteError}
        onCancel={() => setDeletingTask(null)}
        onConfirm={handleConfirmDelete}
      />
    </section>
  )
}
