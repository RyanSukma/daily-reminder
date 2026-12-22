import { Link } from 'react-router'
import { dueLabel, formatDate, toWibDate } from '../../lib/dates'
import { isOverdue } from '../../lib/metrics'
import {
  PRIORITY_LABEL,
  STATUS_LABEL,
  type Area,
  type DateString,
  type Goal,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '../../lib/types'
import { CheckIcon } from '../Icons'

interface TaskRowProps {
  task: Task
  today: DateString
  area?: Area | null
  goal?: Goal | null
  hideGoalBadge?: boolean
  busy?: boolean
  onStatusChange: (task: Task, nextStatus: TaskStatus) => void
  onEdit: (task: Task) => void
  onDelete: (task: Task) => void
}

const PRIORITY_MARKER: Record<TaskPriority, string> = {
  high: '! High',
  medium: '= Medium',
  low: '- Low',
}

export function TaskRow({
  task,
  today,
  area = null,
  goal = null,
  hideGoalBadge = false,
  busy = false,
  onStatusChange,
  onEdit,
  onDelete,
}: TaskRowProps) {
  const isDone = task.status === 'done'
  const overdue = isOverdue(task, today)
  const dueToday = !isDone && task.due_date === today

  const toggleDone = () => {
    onStatusChange(task, isDone ? 'todo' : 'done')
  }

  return (
    <li className="border-b border-[var(--border-subtle)] py-4 last:border-b-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <button
            type="button"
            onClick={toggleDone}
            disabled={busy}
            aria-pressed={isDone}
            aria-label={
              isDone
                ? `Tandai "${task.title}" belum selesai`
                : `Tandai "${task.title}" selesai`
            }
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[8px] transition-colors hover:bg-[var(--bg-subtle)] active:translate-y-px disabled:opacity-60"
          >
            <span
              className={`inline-flex h-6 w-6 items-center justify-center rounded-[6px] border-2 ${
                isDone
                  ? 'border-[var(--color-accent-ink)] bg-[var(--color-accent)] text-[var(--color-accent-ink)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-canvas)]'
              }`}
            >
              {isDone ? <CheckIcon width={15} height={15} /> : null}
            </span>
          </button>

          <div className="min-w-0 flex-1 pt-2">
            <p
              className={`font-display text-base font-medium leading-snug break-words ${
                isDone ? 'text-[var(--text-secondary)] line-through' : 'text-[var(--text-primary)]'
              }`}
            >
              {task.title}
            </p>

            {task.description ? (
              <p className="font-editorial mt-1 text-[0.95rem] leading-relaxed break-words text-[var(--text-secondary)]">
                {task.description}
              </p>
            ) : null}

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <PriorityBadge priority={task.priority} />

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

              {goal && !hideGoalBadge ? (
                <Link
                  to={`/goal/${goal.id}`}
                  className="font-mono-label inline-flex items-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-primary)] underline-offset-2 hover:underline"
                >
                  Goal: {goal.title}
                </Link>
              ) : null}

              {task.due_date ? (
                <span
                  className={`font-mono-label inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    overdue
                      ? 'border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]'
                      : dueToday
                        ? 'bg-[var(--bg-focal)] text-[var(--text-focal)]'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {isDone
                    ? `Tenggat ${formatDate(task.due_date)}`
                    : `${dueLabel(task.due_date, today)} · ${formatDate(task.due_date)}`}
                </span>
              ) : null}

              {isDone && task.completed_at ? (
                <span className="font-mono-label inline-flex items-center rounded-full bg-[var(--color-done-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-done-text)]">
                  Selesai {formatDate(toWibDate(task.completed_at))}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pl-13 sm:shrink-0 sm:pl-0">
          <select
            value={task.status}
            disabled={busy}
            aria-label={`Ubah status untuk ${task.title}`}
            onChange={(event) => onStatusChange(task, event.target.value as TaskStatus)}
            className="font-mono-label min-h-11 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-60"
          >
            {(['todo', 'in_progress', 'done'] as TaskStatus[]).map((status) => (
              <option key={status} value={status}>
                {STATUS_LABEL[status]}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={busy}
            onClick={() => onEdit(task)}
            aria-label={`Ubah task ${task.title}`}
            className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] active:translate-y-px disabled:opacity-60"
          >
            Ubah
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => onDelete(task)}
            aria-label={`Hapus task ${task.title}`}
            className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--color-danger-text)] transition-colors hover:bg-[var(--color-danger-bg)] active:translate-y-px disabled:opacity-60"
          >
            Hapus
          </button>
        </div>
      </div>
    </li>
  )
}

function PriorityBadge({ priority }: { priority: TaskPriority }) {
  if (priority === 'high') {
    return (
      <span
        title={`Prioritas ${PRIORITY_LABEL[priority]}`}
        className="font-mono-label inline-flex items-center rounded-full bg-[var(--color-primary)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-primary-ink)]"
      >
        {PRIORITY_MARKER.high}
      </span>
    )
  }
  if (priority === 'medium') {
    return (
      <span
        title={`Prioritas ${PRIORITY_LABEL[priority]}`}
        className="font-mono-label inline-flex items-center rounded-full border border-[var(--border-strong)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-primary)]"
      >
        {PRIORITY_MARKER.medium}
      </span>
    )
  }
  return (
    <span
      title={`Prioritas ${PRIORITY_LABEL[priority]}`}
      className="font-mono-label inline-flex items-center rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-secondary)]"
    >
      {PRIORITY_MARKER.low}
    </span>
  )
}
