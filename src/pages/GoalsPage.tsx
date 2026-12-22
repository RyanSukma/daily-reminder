import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { PlusIcon } from '../components/Icons'
import { DeleteGoalDialog } from '../components/goals/DeleteGoalDialog'
import { GoalFormDialog } from '../components/goals/GoalFormDialog'
import { useAreas } from '../hooks/useAreas'
import { useCreateGoal, useDeleteGoal, useGoals, useUpdateGoal } from '../hooks/useGoals'
import { useTasks } from '../hooks/useTasks'
import { formatDate, todayWib } from '../lib/dates'
import { progressPercent } from '../lib/metrics'
import {
  GOAL_STATUS_LABEL,
  type Area,
  type Goal,
  type GoalInput,
  type GoalStatus,
  type Task,
} from '../lib/types'

type GoalStatusFilter = 'all' | GoalStatus

const EMPTY_AREAS: Area[] = []
const EMPTY_GOALS: Goal[] = []
const EMPTY_TASKS: Task[] = []

const STATUS_TABS: { value: GoalStatusFilter; label: string }[] = [
  { value: 'active', label: 'Aktif' },
  { value: 'achieved', label: 'Tercapai' },
  { value: 'cancelled', label: 'Dibatalkan' },
  { value: 'all', label: 'Semua' },
]

export function GoalsPage() {
  const today = todayWib()
  const areaFilterId = useId()
  const areasQuery = useAreas()
  const goalsQuery = useGoals()
  const tasksQuery = useTasks()

  const createGoal = useCreateGoal()
  const updateGoal = useUpdateGoal()
  const deleteGoal = useDeleteGoal()

  const [statusFilter, setStatusFilter] = useState<GoalStatusFilter>('active')
  const [areaFilter, setAreaFilter] = useState<string>('all')
  const [formOpen, setFormOpen] = useState(false)
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null)
  const [deletingGoal, setDeletingGoal] = useState<Goal | null>(null)

  const areas = areasQuery.data ?? EMPTY_AREAS
  const goals = goalsQuery.data ?? EMPTY_GOALS
  const tasks = tasksQuery.data ?? EMPTY_TASKS

  const tasksByGoal = useMemo(() => {
    const map = new Map<string, Task[]>()
    for (const task of tasks) {
      if (!task.goal_id) continue
      const list = map.get(task.goal_id)
      if (list) list.push(task)
      else map.set(task.goal_id, [task])
    }
    return map
  }, [tasks])

  const activeCount = useMemo(
    () => goals.filter((g) => g.status === 'active').length,
    [goals],
  )

  const filteredGoals = useMemo(() => {
    return goals.filter((goal) => {
      if (statusFilter !== 'all' && goal.status !== statusFilter) return false
      if (areaFilter === 'none' && goal.area_id !== null) return false
      if (areaFilter !== 'all' && areaFilter !== 'none' && goal.area_id !== areaFilter) {
        return false
      }
      return true
    })
  }, [goals, statusFilter, areaFilter])

  const groupedSections = useMemo(() => {
    const byArea = new Map<string | null, Goal[]>()
    for (const goal of filteredGoals) {
      const key = goal.area_id
      const list = byArea.get(key)
      if (list) list.push(goal)
      else byArea.set(key, [goal])
    }

    const sections: { key: string; area: Area | null; items: Goal[] }[] = []
    for (const area of areas) {
      const items = byArea.get(area.id)
      if (items && items.length > 0) {
        sections.push({ key: area.id, area, items })
        byArea.delete(area.id)
      }
    }
    const unlinked = byArea.get(null)
    if (unlinked && unlinked.length > 0) {
      sections.push({ key: 'unlinked', area: null, items: unlinked })
    }
    return sections
  }, [areas, filteredGoals])

  const openCreate = () => {
    createGoal.reset()
    updateGoal.reset()
    setEditingGoal(null)
    setFormOpen(true)
  }

  const openEdit = (goal: Goal) => {
    createGoal.reset()
    updateGoal.reset()
    setEditingGoal(goal)
    setFormOpen(true)
  }

  const handleSave = async (input: GoalInput) => {
    if (editingGoal) {
      await updateGoal.mutateAsync({ id: editingGoal.id, patch: input })
    } else {
      await createGoal.mutateAsync(input)
    }
    setFormOpen(false)
    setEditingGoal(null)
  }

  const handleConfirmDelete = async (goal: Goal) => {
    await deleteGoal.mutateAsync(goal.id)
    setDeletingGoal(null)
  }

  const isLoading = goalsQuery.isLoading || areasQuery.isLoading || tasksQuery.isLoading
  const isError = goalsQuery.isError || areasQuery.isError || tasksQuery.isError
  const errorMessage =
    (goalsQuery.error ?? areasQuery.error ?? tasksQuery.error) instanceof Error
      ? ((goalsQuery.error ?? areasQuery.error ?? tasksQuery.error) as Error).message
      : 'Terjadi gangguan.'

  const submitError =
    (editingGoal ? updateGoal.error : createGoal.error) instanceof Error
      ? ((editingGoal ? updateGoal.error : createGoal.error) as Error).message
      : null
  const deleteError = deleteGoal.error instanceof Error ? deleteGoal.error.message : null

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
            TARGET HIDUP · {activeCount} GOAL AKTIF
          </p>
          <h1 className="font-display mt-2 text-[clamp(1.85rem,4vw,2.75rem)] leading-[1.06] font-medium tracking-tight">
            Goal per area hidup
          </h1>
          <p className="font-editorial mt-2 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
            Hubungkan pekerjaan harianmu ke target jangka menengah agar kemajuan tiap area hidup
            terukur otomatis.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[8px] border border-[var(--color-primary-ink)]/20 bg-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--color-primary-ink)] transition-colors hover:bg-[var(--color-primary-hover)] active:translate-y-px"
        >
          <PlusIcon width={18} height={18} />
          <span>Tambah goal</span>
        </button>
      </header>

      {!isLoading && !isError && goals.length > 0 ? (
        <section
          aria-label="Filter daftar goal"
          className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-end sm:justify-between"
        >
          <div>
            <span className="font-mono-label block text-[11px] font-semibold text-[var(--text-secondary)]">
              STATUS GOAL
            </span>
            <div
              role="group"
              aria-label="Saring status goal"
              className="mt-1.5 inline-flex flex-wrap items-center gap-1 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-1"
            >
              {STATUS_TABS.map((tab) => {
                const active = statusFilter === tab.value
                return (
                  <button
                    key={tab.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(tab.value)}
                    className={`min-h-11 rounded-[6px] px-3.5 text-xs transition-colors active:translate-y-px ${
                      active
                        ? 'bg-[var(--bg-focal)] font-semibold text-[var(--text-focal)]'
                        : 'font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="sm:w-64">
            <label
              htmlFor={areaFilterId}
              className="font-mono-label block text-[11px] font-semibold text-[var(--text-secondary)]"
            >
              AREA HIDUP
            </label>
            <select
              id={areaFilterId}
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="all">Semua area</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
              <option value="none">Tanpa area</option>
            </select>
          </div>
        </section>
      ) : null}

      {isLoading ? (
        <div
          role="status"
          className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 text-sm text-[var(--text-secondary)]"
        >
          Memuat daftar goal dan perhitungan progres...
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="rounded-[16px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] p-6 text-[var(--color-danger-text)]"
        >
          <p className="font-medium">Gagal memuat goal: {errorMessage}</p>
          <button
            type="button"
            onClick={() => {
              void goalsQuery.refetch()
              void areasQuery.refetch()
              void tasksQuery.refetch()
            }}
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--color-danger-text)]"
          >
            Coba muat ulang
          </button>
        </div>
      ) : goals.length === 0 ? (
        <section
          aria-label="Daftar goal kosong"
          className="rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-6 sm:p-8"
        >
          <h2 className="font-display text-lg font-semibold">Belum ada goal yang ditetapkan</h2>
          <p className="font-editorial mt-1.5 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
            Tetapkan satu goal untuk area hidup yang ingin kamu majukan bulan ini, lalu pecah
            menjadi beberapa task konkret.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px"
            >
              <PlusIcon width={16} height={16} />
              <span>Tambah goal pertama</span>
            </button>
            <Link
              to="/pengaturan"
              className="inline-flex min-h-11 items-center px-2 text-xs font-semibold underline underline-offset-4"
            >
              Atur area hidup di Pengaturan
            </Link>
          </div>
        </section>
      ) : groupedSections.length === 0 ? (
        <section
          aria-label="Hasil filter goal kosong"
          className="rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-6 sm:p-8"
        >
          <h2 className="font-display text-lg font-semibold">
            Tidak ada goal pada saringan ini
          </h2>
          <p className="font-editorial mt-1.5 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
            Tampilkan semua status atau ganti pilihan area hidup untuk melihat goal lainnya.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('all')
              setAreaFilter('all')
            }}
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)]"
          >
            Tampilkan semua goal
          </button>
        </section>
      ) : (
        <div className="space-y-10">
          {groupedSections.map((section) => (
            <section
              key={section.key}
              aria-labelledby={`heading-area-${section.key}`}
              className="space-y-4"
            >
              <div className="flex items-center justify-between gap-3 border-b border-[var(--border-strong)] pb-2.5">
                <div className="flex items-center gap-2.5">
                  {section.area ? (
                    <span
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 rounded-full border border-[var(--border-strong)]"
                      style={{ backgroundColor: section.area.color }}
                    />
                  ) : null}
                  <h2
                    id={`heading-area-${section.key}`}
                    className="font-display text-lg font-semibold"
                  >
                    {section.area ? section.area.name : 'Tanpa area'} ({section.items.length})
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {section.items.map((goal) => {
                  const linked = tasksByGoal.get(goal.id) ?? []
                  const doneCount = linked.filter((t) => t.status === 'done').length
                  const pct = progressPercent(linked)
                  const pastTarget =
                    goal.status === 'active' &&
                    goal.target_date !== null &&
                    goal.target_date < today

                  return (
                    <article
                      key={goal.id}
                      className="flex flex-col justify-between rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-5"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <GoalStatusBadge status={goal.status} />

                          {goal.target_date ? (
                            <span
                              className={`font-mono-label inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                pastTarget
                                  ? 'border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]'
                                  : 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                              }`}
                            >
                              {pastTarget
                                ? `Lewat target · ${formatDate(goal.target_date)}`
                                : `Target ${formatDate(goal.target_date)}`}
                            </span>
                          ) : null}
                        </div>

                        <h3 className="font-display mt-3 text-lg leading-snug font-semibold break-words">
                          <Link
                            to={`/goal/${goal.id}`}
                            className="underline-offset-4 hover:underline"
                          >
                            {goal.title}
                          </Link>
                        </h3>

                        {goal.description ? (
                          <p className="font-editorial mt-1.5 line-clamp-2 text-sm leading-relaxed break-words text-[var(--text-secondary)]">
                            {goal.description}
                          </p>
                        ) : null}
                      </div>

                      <div className="mt-5 space-y-4">
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
                              {linked.length === 0
                                ? 'BELUM ADA TASK TERHUBUNG'
                                : `${doneCount}/${linked.length} TASK SELESAI`}
                            </span>
                            <span className="font-mono-label text-sm font-semibold text-[var(--text-primary)]">
                              {pct}%
                            </span>
                          </div>
                          <div
                            role="progressbar"
                            aria-label={`Progres ${goal.title}`}
                            aria-valuenow={pct}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            className="mt-1.5 h-3 w-full overflow-hidden rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)]"
                          >
                            <div
                              className={`h-full transition-all ${
                                pct === 100 || goal.status === 'achieved'
                                  ? 'bg-[var(--color-accent)]'
                                  : 'bg-[var(--color-primary)]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3.5">
                          <Link
                            to={`/goal/${goal.id}`}
                            className="inline-flex min-h-11 items-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px"
                          >
                            Detail & task
                          </Link>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEdit(goal)}
                              aria-label={`Ubah goal ${goal.title}`}
                              className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] active:translate-y-px"
                            >
                              Ubah
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                deleteGoal.reset()
                                setDeletingGoal(goal)
                              }}
                              aria-label={`Hapus goal ${goal.title}`}
                              className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--color-danger-text)] transition-colors hover:bg-[var(--color-danger-bg)] active:translate-y-px"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <GoalFormDialog
        open={formOpen}
        areas={areas}
        initialGoal={editingGoal}
        submitting={createGoal.isPending || updateGoal.isPending}
        submitError={submitError}
        onClose={() => {
          setFormOpen(false)
          setEditingGoal(null)
        }}
        onSubmit={handleSave}
      />

      <DeleteGoalDialog
        goal={deletingGoal}
        deleting={deleteGoal.isPending}
        deleteError={deleteError}
        onCancel={() => setDeletingGoal(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}

function GoalStatusBadge({ status }: { status: GoalStatus }) {
  if (status === 'achieved') {
    return (
      <span className="font-mono-label inline-flex items-center rounded-full bg-[var(--color-accent)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-accent-ink)]">
        {GOAL_STATUS_LABEL.achieved}
      </span>
    )
  }
  if (status === 'cancelled') {
    return (
      <span className="font-mono-label inline-flex items-center rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
        {GOAL_STATUS_LABEL.cancelled}
      </span>
    )
  }
  return (
    <span className="font-mono-label inline-flex items-center rounded-full bg-[var(--bg-focal)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-focal)]">
      {GOAL_STATUS_LABEL.active}
    </span>
  )
}
