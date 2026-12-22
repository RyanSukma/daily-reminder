import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { dueLabel, formatDate, toWibDate } from '../../lib/dates'
import { computeKanbanPosition, sortKanbanColumn } from '../../lib/filters'
import { isOverdue } from '../../lib/metrics'
import {
  PRIORITY_LABEL,
  STATUS_LABEL,
  type Area,
  type DateString,
  type Goal,
  type Task,
  type TaskPatch,
  type TaskPriority,
  type TaskStatus,
} from '../../lib/types'
import { CheckIcon, GripIcon } from '../Icons'

const COLUMNS: TaskStatus[] = ['todo', 'in_progress', 'done']
const COLUMN_PREFIX = 'column:'

function columnDroppableId(status: TaskStatus): string {
  return `${COLUMN_PREFIX}${status}`
}

function parseColumnId(id: string): TaskStatus | null {
  if (!id.startsWith(COLUMN_PREFIX)) return null
  const status = id.slice(COLUMN_PREFIX.length) as TaskStatus
  return COLUMNS.includes(status) ? status : null
}

interface KanbanBoardProps {
  tasks: Task[]
  today: DateString
  areaById?: Map<string, Area>
  goalById?: Map<string, Goal>
  busyTaskId?: string | null
  onMoveTask: (task: Task, patch: TaskPatch) => void
  onEdit: (task: Task) => void
  onDelete: (task: Task) => void
}

export function KanbanBoard({
  tasks,
  today,
  areaById,
  goalById,
  busyTaskId = null,
  onMoveTask,
  onEdit,
  onDelete,
}: KanbanBoardProps) {
  const [activeId, setActiveId] = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const tasksByColumn = useMemo<Record<TaskStatus, Task[]>>(() => {
    const grouped: Record<TaskStatus, Task[]> = {
      todo: [],
      in_progress: [],
      done: [],
    }
    for (const task of tasks) {
      grouped[task.status].push(task)
    }
    return {
      todo: sortKanbanColumn(grouped.todo),
      in_progress: sortKanbanColumn(grouped.in_progress),
      done: sortKanbanColumn(grouped.done),
    }
  }, [tasks])

  const taskMap = useMemo(() => {
    const map = new Map<string, Task>()
    for (const task of tasks) map.set(task.id, task)
    return map
  }, [tasks])

  const activeTask = activeId ? (taskMap.get(activeId) ?? null) : null

  const announcements: Announcements = {
    onDragStart({ active }) {
      const item = taskMap.get(String(active.id))
      return item
        ? `Mengangkat task ${item.title} dari kolom ${STATUS_LABEL[item.status]}.`
        : 'Mengangkat kartu task.'
    },
    onDragOver({ active, over }) {
      const item = taskMap.get(String(active.id))
      if (!item || !over) return undefined
      const overCol = parseColumnId(String(over.id))
      if (overCol) {
        return `Task ${item.title} berada di atas kolom ${STATUS_LABEL[overCol]}.`
      }
      const overTask = taskMap.get(String(over.id))
      if (overTask) {
        return `Task ${item.title} berada di atas ${overTask.title} pada kolom ${STATUS_LABEL[overTask.status]}.`
      }
      return undefined
    },
    onDragEnd({ active, over }) {
      const item = taskMap.get(String(active.id))
      if (!item || !over) return 'Pemindahan kartu dibatalkan.'
      const overCol = parseColumnId(String(over.id))
      if (overCol) {
        return `Task ${item.title} dipindahkan ke kolom ${STATUS_LABEL[overCol]}.`
      }
      const overTask = taskMap.get(String(over.id))
      if (overTask) {
        return `Task ${item.title} diletakkan di kolom ${STATUS_LABEL[overTask.status]}.`
      }
      return 'Kartu diletakkan.'
    },
    onDragCancel({ active }) {
      const item = taskMap.get(String(active.id))
      return item
        ? `Pemindahan task ${item.title} dibatalkan.`
        : 'Pemindahan kartu dibatalkan.'
    },
  }

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id))
  }

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null)
    const { active, over } = event
    if (!over) return

    const dragged = taskMap.get(String(active.id))
    if (!dragged) return

    const overRaw = String(over.id)
    const directColumn = parseColumnId(overRaw)
    const overTask = directColumn ? null : (taskMap.get(overRaw) ?? null)
    const targetStatus: TaskStatus = directColumn ?? overTask?.status ?? dragged.status

    const columnWithoutDragged = tasksByColumn[targetStatus].filter((t) => t.id !== dragged.id)

    let targetIndex = columnWithoutDragged.length
    if (overTask) {
      if (overTask.id === dragged.id && targetStatus === dragged.status) {
        return
      }
      const overIdx = columnWithoutDragged.findIndex((t) => t.id === overTask.id)
      if (overIdx !== -1) {
        const sameColumn = targetStatus === dragged.status
        const oldIdx = tasksByColumn[dragged.status].findIndex((t) => t.id === dragged.id)
        const currentOverIdxInOriginal = tasksByColumn[targetStatus].findIndex(
          (t) => t.id === overTask.id,
        )
        const movingDown = sameColumn && oldIdx < currentOverIdxInOriginal
        targetIndex = movingDown ? overIdx + 1 : overIdx
      }
    } else if (targetStatus === dragged.status) {
      return
    }

    const nextPosition = computeKanbanPosition(columnWithoutDragged, targetIndex)
    onMoveTask(dragged, {
      status: targetStatus,
      position: nextPosition,
    })
  }

  const handleQuickMove = (task: Task, targetStatus: TaskStatus) => {
    if (task.status === targetStatus) return
    const targetSiblings = tasksByColumn[targetStatus].filter((t) => t.id !== task.id)
    const nextPosition = computeKanbanPosition(targetSiblings, 0)
    onMoveTask(task, { status: targetStatus, position: nextPosition })
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      accessibility={{ announcements }}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
        {COLUMNS.map((status) => (
          <KanbanColumn
            key={status}
            status={status}
            tasks={tasksByColumn[status]}
            today={today}
            areaById={areaById}
            goalById={goalById}
            busyTaskId={busyTaskId}
            onQuickMove={handleQuickMove}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>

      <DragOverlay>
        {activeTask ? (
          <div className="rounded-[16px] border-2 border-[var(--bg-focal)] bg-[var(--bg-elevated)] p-4 shadow-[var(--shadow-overlay)]">
            <p className="font-mono-label text-[11px] font-semibold text-[var(--text-secondary)]">
              {STATUS_LABEL[activeTask.status].toUpperCase()}
            </p>
            <p className="font-display mt-1 text-sm font-semibold break-words text-[var(--text-primary)]">
              {activeTask.title}
            </p>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}

interface KanbanColumnProps {
  status: TaskStatus
  tasks: Task[]
  today: DateString
  areaById?: Map<string, Area>
  goalById?: Map<string, Goal>
  busyTaskId: string | null
  onQuickMove: (task: Task, targetStatus: TaskStatus) => void
  onEdit: (task: Task) => void
  onDelete: (task: Task) => void
}

function KanbanColumn({
  status,
  tasks,
  today,
  areaById,
  goalById,
  busyTaskId,
  onQuickMove,
  onEdit,
  onDelete,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: columnDroppableId(status),
  })

  const headerRuleClass =
    status === 'done'
      ? 'border-[var(--color-accent)]'
      : status === 'in_progress'
        ? 'border-[var(--color-primary)]'
        : 'border-[var(--border-strong)]'

  const headingId = `kanban-col-${status}`

  return (
    <section
      ref={setNodeRef}
      aria-labelledby={headingId}
      className={`flex min-h-48 flex-col rounded-[16px] transition-colors ${
        isOver
          ? 'bg-[var(--bg-subtle)] p-3 outline-2 outline-dashed outline-[var(--border-strong)]'
          : ''
      }`}
    >
      <header className={`flex items-baseline justify-between border-t-2 pt-3 pb-4 ${headerRuleClass}`}>
        <h2 id={headingId} className="font-display text-base font-semibold">
          {STATUS_LABEL[status]}
        </h2>
        <span className="font-mono-label rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
          {tasks.length}
        </span>
      </header>

      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        {tasks.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-[16px] border border-dashed border-[var(--border-subtle)] px-4 py-8 text-center">
            <p className="font-editorial text-xs text-[var(--text-secondary)]">
              Belum ada kartu di kolom {STATUS_LABEL[status]}.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {tasks.map((task) => (
              <SortableKanbanCard
                key={task.id}
                task={task}
                today={today}
                area={task.area_id ? (areaById?.get(task.area_id) ?? null) : null}
                goal={task.goal_id ? (goalById?.get(task.goal_id) ?? null) : null}
                busy={busyTaskId === task.id}
                onQuickMove={onQuickMove}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </ul>
        )}
      </SortableContext>
    </section>
  )
}

interface SortableKanbanCardProps {
  task: Task
  today: DateString
  area: Area | null
  goal: Goal | null
  busy: boolean
  onQuickMove: (task: Task, targetStatus: TaskStatus) => void
  onEdit: (task: Task) => void
  onDelete: (task: Task) => void
}

const PRIORITY_TEXT: Record<TaskPriority, string> = {
  high: '! High',
  medium: '= Medium',
  low: '- Low',
}

function SortableKanbanCard({
  task,
  today,
  area,
  goal,
  busy,
  onQuickMove,
  onEdit,
  onDelete,
}: SortableKanbanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const isDone = task.status === 'done'
  const overdue = isOverdue(task, today)
  const dueToday = !isDone && task.due_date === today
  const otherColumns = COLUMNS.filter((col) => col !== task.status)

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 ${
        isDragging ? 'opacity-40' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-1.5">
          <button
            type="button"
            disabled={busy}
            aria-pressed={isDone}
            aria-label={
              isDone
                ? `Tandai "${task.title}" belum selesai`
                : `Tandai "${task.title}" selesai`
            }
            onClick={() => onQuickMove(task, isDone ? 'todo' : 'done')}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[8px] transition-colors hover:bg-[var(--bg-subtle)] active:translate-y-px disabled:opacity-60"
          >
            <span
              className={`inline-flex h-5 w-5 items-center justify-center rounded-[5px] border-2 ${
                isDone
                  ? 'border-[var(--color-accent-ink)] bg-[var(--color-accent)] text-[var(--color-accent-ink)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-canvas)]'
              }`}
            >
              {isDone ? <CheckIcon width={14} height={14} /> : null}
            </span>
          </button>

          <p
            className={`font-display pt-2.5 text-sm leading-snug font-medium break-words ${
              isDone ? 'text-[var(--text-secondary)] line-through' : 'text-[var(--text-primary)]'
            }`}
          >
            {task.title}
          </p>
        </div>

        <button
          ref={setActivatorNodeRef}
          type="button"
          disabled={busy}
          aria-label={`Geser posisi task ${task.title}`}
          title="Geser kartu"
          {...attributes}
          {...listeners}
          style={{ cursor: busy ? 'not-allowed' : isDragging ? 'grabbing' : 'grab' }}
          className="inline-flex min-h-11 min-w-11 shrink-0 touch-none items-center justify-center rounded-[8px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-60"
        >
          <GripIcon width={18} height={18} />
        </button>
      </div>

      {task.description ? (
        <p className="font-editorial mt-1.5 line-clamp-3 text-xs leading-relaxed break-words text-[var(--text-secondary)]">
          {task.description}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span
          title={`Prioritas ${PRIORITY_LABEL[task.priority]}`}
          className={`font-mono-label inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            task.priority === 'high'
              ? 'bg-[var(--color-primary)] text-[var(--color-primary-ink)]'
              : task.priority === 'medium'
                ? 'border border-[var(--border-strong)] text-[var(--text-primary)]'
                : 'border border-[var(--border-subtle)] text-[var(--text-secondary)]'
          }`}
        >
          {PRIORITY_TEXT[task.priority]}
        </span>

        {area ? (
          <span className="font-mono-label inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full border border-[var(--border-strong)]"
              style={{ backgroundColor: area.color }}
            />
            <span>{area.name}</span>
          </span>
        ) : null}

        {goal ? (
          <Link
            to={`/goal/${goal.id}`}
            className="font-mono-label inline-flex max-w-full items-center truncate rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)] underline-offset-2 hover:underline"
          >
            Goal: {goal.title}
          </Link>
        ) : null}

        {task.due_date ? (
          <span
            className={`font-mono-label inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              overdue
                ? 'border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]'
                : dueToday
                  ? 'bg-[var(--bg-focal)] text-[var(--text-focal)]'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            {isDone ? formatDate(task.due_date) : dueLabel(task.due_date, today)}
          </span>
        ) : null}

        {isDone && task.completed_at ? (
          <span className="font-mono-label inline-flex items-center rounded-full bg-[var(--color-done-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-done-text)]">
            Selesai {formatDate(toWibDate(task.completed_at))}
          </span>
        ) : null}
      </div>

      <div className="mt-3.5 space-y-2 border-t border-[var(--border-subtle)] pt-3">
        <div className="flex flex-wrap items-center gap-2">
          {otherColumns.map((targetCol) => (
            <button
              key={targetCol}
              type="button"
              disabled={busy}
              onClick={() => onQuickMove(task, targetCol)}
              aria-label={`Pindah task ${task.title} ke ${STATUS_LABEL[targetCol]}`}
              className="font-mono-label inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px disabled:opacity-60"
            >
              Pindah ke {STATUS_LABEL[targetCol]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => onEdit(task)}
            aria-label={`Ubah task ${task.title}`}
            className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] active:translate-y-px disabled:opacity-60"
          >
            Ubah
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => onDelete(task)}
            aria-label={`Hapus task ${task.title}`}
            className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--color-danger-text)] transition-colors hover:bg-[var(--color-danger-bg)] active:translate-y-px disabled:opacity-60"
          >
            Hapus
          </button>
        </div>
      </div>
    </li>
  )
}
