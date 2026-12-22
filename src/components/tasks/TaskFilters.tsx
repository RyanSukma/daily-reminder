import { useId } from 'react'
import {
  hasActiveFilters,
  type DueFilter,
  type PriorityFilter,
  type StatusFilter,
  type TaskFilterState,
  type TaskSortBy,
  type TaskViewMode,
} from '../../lib/filters'
import { PRIORITY_LABEL, STATUS_LABEL, type Area, type Goal } from '../../lib/types'
import { SearchIcon } from '../Icons'

interface TaskFiltersProps {
  filters: TaskFilterState
  areas: Area[]
  goals: Goal[]
  totalCount: number
  filteredCount: number
  onChange: (patch: Partial<TaskFilterState>) => void
  onReset: () => void
}

const VIEW_OPTIONS: { value: TaskViewMode; label: string }[] = [
  { value: 'list', label: 'Daftar' },
  { value: 'kanban', label: 'Kanban' },
]

const DUE_OPTIONS: { value: DueFilter; label: string }[] = [
  { value: 'all', label: 'Semua tenggat' },
  { value: 'overdue', label: 'Terlambat' },
  { value: 'today', label: 'Hari ini' },
  { value: 'tomorrow', label: 'Besok' },
  { value: 'week', label: 'Minggu ini' },
  { value: 'no_date', label: 'Tanpa tenggat' },
]

const SORT_OPTIONS: { value: TaskSortBy; label: string }[] = [
  { value: 'due', label: 'Tenggat terdekat' },
  { value: 'priority', label: 'Prioritas tertinggi' },
  { value: 'newest', label: 'Terbaru dibuat' },
]

export function TaskFilters({
  filters,
  areas,
  goals,
  totalCount,
  filteredCount,
  onChange,
  onReset,
}: TaskFiltersProps) {
  const idPrefix = useId()
  const searchId = `${idPrefix}-search`
  const statusId = `${idPrefix}-status`
  const priorityId = `${idPrefix}-priority`
  const dueId = `${idPrefix}-due`
  const areaId = `${idPrefix}-area`
  const goalId = `${idPrefix}-goal`
  const sortId = `${idPrefix}-sort`

  const filtersActive = hasActiveFilters(filters)

  return (
    <section
      aria-label="Filter dan tampilan task"
      className="space-y-4 border-b border-[var(--border-subtle)] pb-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono-label block text-[11px] font-semibold text-[var(--text-secondary)]">
            MODE TAMPILAN
          </span>
          <div
            role="group"
            aria-label="Pilih tampilan task"
            className="mt-1.5 inline-flex items-center gap-1 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-1"
          >
            {VIEW_OPTIONS.map((option) => {
              const active = filters.view === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ view: option.value })}
                  className={`min-h-11 rounded-[6px] px-4 text-xs transition-colors active:translate-y-px ${
                    active
                      ? 'bg-[var(--bg-focal)] font-semibold text-[var(--text-focal)]'
                      : 'font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="min-w-0 flex-1 sm:max-w-sm">
          <label
            htmlFor={searchId}
            className="font-mono-label block text-[11px] font-semibold text-[var(--text-secondary)]"
          >
            CARI JUDUL ATAU DESKRIPSI
          </label>
          <div className="relative mt-1.5">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[var(--text-secondary)]">
              <SearchIcon width={16} height={16} />
            </span>
            <input
              id={searchId}
              type="search"
              value={filters.q}
              onChange={(event) => onChange({ q: event.target.value })}
              placeholder="Ketik kata kunci task..."
              className="min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] py-2 pr-3.5 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label
            htmlFor={statusId}
            className="font-mono-label block text-[11px] font-semibold text-[var(--text-secondary)]"
          >
            STATUS
          </label>
          <select
            id={statusId}
            value={filters.status}
            onChange={(event) => onChange({ status: event.target.value as StatusFilter })}
            className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="all">Semua status</option>
            <option value="todo">{STATUS_LABEL.todo}</option>
            <option value="in_progress">{STATUS_LABEL.in_progress}</option>
            <option value="done">{STATUS_LABEL.done}</option>
          </select>
        </div>

        <div>
          <label
            htmlFor={priorityId}
            className="font-mono-label block text-[11px] font-semibold text-[var(--text-secondary)]"
          >
            PRIORITAS
          </label>
          <select
            id={priorityId}
            value={filters.priority}
            onChange={(event) => onChange({ priority: event.target.value as PriorityFilter })}
            className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="all">Semua prioritas</option>
            <option value="high">{PRIORITY_LABEL.high}</option>
            <option value="medium">{PRIORITY_LABEL.medium}</option>
            <option value="low">{PRIORITY_LABEL.low}</option>
          </select>
        </div>

        <div>
          <label
            htmlFor={dueId}
            className="font-mono-label block text-[11px] font-semibold text-[var(--text-secondary)]"
          >
            JATUH TEMPO
          </label>
          <select
            id={dueId}
            value={filters.due}
            onChange={(event) => onChange({ due: event.target.value as DueFilter })}
            className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            {DUE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={areaId}
            className="font-mono-label block text-[11px] font-semibold text-[var(--text-secondary)]"
          >
            AREA HIDUP
          </label>
          <select
            id={areaId}
            value={filters.area}
            onChange={(event) => onChange({ area: event.target.value })}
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

        <div>
          <label
            htmlFor={goalId}
            className="font-mono-label block text-[11px] font-semibold text-[var(--text-secondary)]"
          >
            GOAL
          </label>
          <select
            id={goalId}
            value={filters.goal}
            onChange={(event) => onChange({ goal: event.target.value })}
            className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="all">Semua goal</option>
            {goals.map((goal) => (
              <option key={goal.id} value={goal.id}>
                {goal.title}
              </option>
            ))}
            <option value="none">Tanpa goal</option>
          </select>
        </div>

        {filters.view === 'list' ? (
          <div>
            <label
              htmlFor={sortId}
              className="font-mono-label block text-[11px] font-semibold text-[var(--text-secondary)]"
            >
              URUTKAN DAFTAR
            </label>
            <select
              id={sortId}
              value={filters.sort}
              onChange={(event) => onChange({ sort: event.target.value as TaskSortBy })}
              className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <p role="status" className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
          {filtersActive
            ? `MENAMPILKAN ${filteredCount} DARI ${totalCount} TASK`
            : `${totalCount} TASK TERCATAT`}
          {filters.view === 'kanban' ? ' · GESER PEGANGAN KARTU ATAU KLIK PINDAH' : ''}
        </p>

        {filtersActive ? (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] active:translate-y-px"
          >
            Reset filter
          </button>
        ) : null}
      </div>
    </section>
  )
}
