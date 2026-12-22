import { useEffect, useId } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { z } from 'zod'
import {
  PRIORITY_LABEL,
  STATUS_LABEL,
  type Area,
  type Goal,
  type Task,
  type TaskInput,
  type TaskPriority,
  type TaskStatus,
} from '../../lib/types'
import { Dialog } from '../Dialog'

const taskFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Judul task wajib diisi.')
    .max(200, 'Judul task maksimal 200 karakter.'),
  description: z.string().max(2000, 'Deskripsi maksimal 2000 karakter.'),
  status: z.enum(['todo', 'in_progress', 'done']),
  priority: z.enum(['low', 'medium', 'high']),
  due_date: z
    .string()
    .refine((val) => val === '' || /^\d{4}-\d{2}-\d{2}$/.test(val), 'Format tanggal belum valid.'),
  area_id: z.string(),
  goal_id: z.string(),
})

type TaskFormValues = z.infer<typeof taskFormSchema>

const taskResolver: Resolver<TaskFormValues> = async (values) => {
  const parsed = taskFormSchema.safeParse(values)
  if (parsed.success) {
    return { values: parsed.data, errors: {} }
  }
  const errors: Record<string, { type: string; message: string }> = {}
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? 'title')
    if (!errors[key]) {
      errors[key] = { type: issue.code, message: issue.message }
    }
  }
  return { values: {}, errors }
}

interface TaskFormDialogProps {
  open: boolean
  initialTask?: Task | null
  areas?: Area[]
  goals?: Goal[]
  defaultAreaId?: string | null
  defaultGoalId?: string | null
  submitting?: boolean
  submitError?: string | null
  onClose: () => void
  onSubmit: (input: TaskInput) => Promise<void> | void
}

const STATUS_OPTIONS: TaskStatus[] = ['todo', 'in_progress', 'done']
const PRIORITY_OPTIONS: TaskPriority[] = ['low', 'medium', 'high']
const EMPTY_AREAS: Area[] = []
const EMPTY_GOALS: Goal[] = []

export function TaskFormDialog({
  open,
  initialTask,
  areas = EMPTY_AREAS,
  goals = EMPTY_GOALS,
  defaultAreaId = null,
  defaultGoalId = null,
  submitting = false,
  submitError = null,
  onClose,
  onSubmit,
}: TaskFormDialogProps) {
  const idPrefix = useId()
  const isEditing = Boolean(initialTask)

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<TaskFormValues>({
    resolver: taskResolver,
    defaultValues: {
      title: '',
      description: '',
      status: 'todo',
      priority: 'medium',
      due_date: '',
      area_id: '',
      goal_id: '',
    },
  })

  useEffect(() => {
    if (!open) return
    if (initialTask) {
      reset({
        title: initialTask.title,
        description: initialTask.description ?? '',
        status: initialTask.status,
        priority: initialTask.priority,
        due_date: initialTask.due_date ?? '',
        area_id: initialTask.area_id ?? '',
        goal_id: initialTask.goal_id ?? '',
      })
    } else {
      reset({
        title: '',
        description: '',
        status: 'todo',
        priority: 'medium',
        due_date: '',
        area_id: defaultAreaId ?? '',
        goal_id: defaultGoalId ?? '',
      })
    }
  }, [open, initialTask, defaultAreaId, defaultGoalId, reset])

  const submitForm = handleSubmit(async (values) => {
    await onSubmit({
      title: values.title,
      description: values.description.trim() ? values.description.trim() : null,
      status: values.status,
      priority: values.priority,
      due_date: values.due_date || null,
      area_id: values.area_id || null,
      goal_id: values.goal_id || null,
    })
  })

  const goalField = register('goal_id')
  const areaMap = new Map(areas.map((a) => [a.id, a.name]))
  const selectableGoals = goals.filter(
    (g) => g.status !== 'cancelled' || g.id === initialTask?.goal_id,
  )

  const titleInputId = `${idPrefix}-title`
  const titleErrorId = `${idPrefix}-title-error`
  const descInputId = `${idPrefix}-description`
  const statusInputId = `${idPrefix}-status`
  const priorityInputId = `${idPrefix}-priority`
  const dueInputId = `${idPrefix}-due`
  const areaInputId = `${idPrefix}-area`
  const goalInputId = `${idPrefix}-goal`

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEditing ? 'Ubah task' : 'Tambah task baru'}
      description={
        isEditing
          ? 'Perbarui detail pekerjaan, hubungan goal/area, atau tenggat waktu.'
          : 'Catat pekerjaan baru beserta prioritas, area hidup, atau goal yang didukung.'
      }
    >
      <form onSubmit={(e) => void submitForm(e)} noValidate className="space-y-4">
        {submitError ? (
          <div
            role="alert"
            className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3.5 py-2.5 text-sm text-[var(--color-danger-text)]"
          >
            Gagal menyimpan task: {submitError}
          </div>
        ) : null}

        <div>
          <label htmlFor={titleInputId} className="block text-sm font-medium">
            Judul task <span className="text-[var(--color-danger-text)]">*</span>
          </label>
          <input
            id={titleInputId}
            type="text"
            placeholder="contoh: Selesaikan laporan praktikum Basis Data"
            aria-invalid={errors.title ? 'true' : 'false'}
            aria-describedby={errors.title ? titleErrorId : undefined}
            {...register('title')}
            className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
          />
          {errors.title ? (
            <p
              id={titleErrorId}
              role="alert"
              className="mt-1.5 text-xs font-medium text-[var(--color-danger-text)]"
            >
              {errors.title.message}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor={descInputId} className="block text-sm font-medium">
            Deskripsi (opsional)
          </label>
          <textarea
            id={descInputId}
            rows={3}
            placeholder="Tulis rincian singkat, referensi bab, atau langkah berikutnya..."
            {...register('description')}
            className="mt-1.5 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
          />
          {errors.description ? (
            <p role="alert" className="mt-1.5 text-xs font-medium text-[var(--color-danger-text)]">
              {errors.description.message}
            </p>
          ) : null}
        </div>

        {areas.length > 0 || selectableGoals.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={goalInputId} className="block text-sm font-medium">
                Goal terkait (opsional)
              </label>
              <select
                id={goalInputId}
                {...goalField}
                onChange={(event) => {
                  void goalField.onChange(event)
                  const pickedGoal = goals.find((g) => g.id === event.target.value)
                  if (pickedGoal?.area_id) {
                    setValue('area_id', pickedGoal.area_id)
                  }
                }}
                className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="">Tanpa goal</option>
                {selectableGoals.map((goal) => {
                  const areaName = goal.area_id ? areaMap.get(goal.area_id) : null
                  return (
                    <option key={goal.id} value={goal.id}>
                      {areaName ? `[${areaName}] ${goal.title}` : goal.title}
                    </option>
                  )
                })}
              </select>
            </div>

            <div>
              <label htmlFor={areaInputId} className="block text-sm font-medium">
                Area hidup (opsional)
              </label>
              <select
                id={areaInputId}
                {...register('area_id')}
                className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="">Tanpa area</option>
                {areas.map((area) => (
                  <option key={area.id} value={area.id}>
                    {area.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={statusInputId} className="block text-sm font-medium">
              Status
            </label>
            <select
              id={statusInputId}
              {...register('status')}
              className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABEL[status]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={priorityInputId} className="block text-sm font-medium">
              Prioritas
            </label>
            <select
              id={priorityInputId}
              {...register('priority')}
              className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {PRIORITY_OPTIONS.map((priority) => (
                <option key={priority} value={priority}>
                  {PRIORITY_LABEL[priority]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor={dueInputId} className="block text-sm font-medium">
            Tanggal jatuh tempo (opsional)
          </label>
          <input
            id={dueInputId}
            type="date"
            {...register('due_date')}
            className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
          />
          {errors.due_date ? (
            <p role="alert" className="mt-1.5 text-xs font-medium text-[var(--color-danger-text)]">
              {errors.due_date.message}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col-reverse gap-2.5 border-t border-[var(--border-subtle)] pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] active:translate-y-px disabled:opacity-60"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-primary-ink)]/20 bg-[var(--color-primary)] px-5 py-2 text-sm font-semibold text-[var(--color-primary-ink)] transition-colors hover:bg-[var(--color-primary-hover)] active:translate-y-px disabled:opacity-60"
          >
            {submitting
              ? 'Menyimpan...'
              : isEditing
                ? 'Simpan perubahan'
                : 'Simpan task'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
