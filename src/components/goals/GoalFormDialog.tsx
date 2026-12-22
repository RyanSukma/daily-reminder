import { useEffect, useId } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { z } from 'zod'
import {
  GOAL_STATUS_LABEL,
  type Area,
  type Goal,
  type GoalInput,
  type GoalStatus,
} from '../../lib/types'
import { Dialog } from '../Dialog'

const goalFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Judul goal wajib diisi.')
    .max(200, 'Judul goal maksimal 200 karakter.'),
  area_id: z.string(),
  description: z.string().max(2000, 'Deskripsi maksimal 2000 karakter.'),
  target_date: z
    .string()
    .refine((val) => val === '' || /^\d{4}-\d{2}-\d{2}$/.test(val), 'Format tanggal belum valid.'),
  status: z.enum(['active', 'achieved', 'cancelled']),
})

type GoalFormValues = z.infer<typeof goalFormSchema>

const goalResolver: Resolver<GoalFormValues> = async (values) => {
  const parsed = goalFormSchema.safeParse(values)
  if (parsed.success) return { values: parsed.data, errors: {} }
  const errors: Record<string, { type: string; message: string }> = {}
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? 'title')
    if (!errors[key]) errors[key] = { type: issue.code, message: issue.message }
  }
  return { values: {}, errors }
}

interface GoalFormDialogProps {
  open: boolean
  areas: Area[]
  initialGoal?: Goal | null
  defaultAreaId?: string | null
  submitting?: boolean
  submitError?: string | null
  onClose: () => void
  onSubmit: (input: GoalInput) => Promise<void> | void
}

const GOAL_STATUS_OPTIONS: GoalStatus[] = ['active', 'achieved', 'cancelled']

export function GoalFormDialog({
  open,
  areas,
  initialGoal,
  defaultAreaId = null,
  submitting = false,
  submitError = null,
  onClose,
  onSubmit,
}: GoalFormDialogProps) {
  const idPrefix = useId()
  const isEditing = Boolean(initialGoal)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<GoalFormValues>({
    resolver: goalResolver,
    defaultValues: {
      title: '',
      area_id: '',
      description: '',
      target_date: '',
      status: 'active',
    },
  })

  useEffect(() => {
    if (!open) return
    if (initialGoal) {
      reset({
        title: initialGoal.title,
        area_id: initialGoal.area_id ?? '',
        description: initialGoal.description ?? '',
        target_date: initialGoal.target_date ?? '',
        status: initialGoal.status,
      })
    } else {
      reset({
        title: '',
        area_id: defaultAreaId ?? '',
        description: '',
        target_date: '',
        status: 'active',
      })
    }
  }, [open, initialGoal, defaultAreaId, reset])

  const submitForm = handleSubmit(async (values) => {
    await onSubmit({
      title: values.title,
      area_id: values.area_id || null,
      description: values.description.trim() ? values.description.trim() : null,
      target_date: values.target_date || null,
      status: values.status,
    })
  })

  const titleId = `${idPrefix}-goal-title`
  const titleErrId = `${idPrefix}-goal-title-err`
  const areaId = `${idPrefix}-goal-area`
  const descId = `${idPrefix}-goal-desc`
  const targetDateId = `${idPrefix}-goal-date`
  const statusId = `${idPrefix}-goal-status`

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEditing ? 'Ubah goal' : 'Tambah goal baru'}
      description="Tentukan target yang ingin dicapai pada area hidup tertentu; progresnya dihitung otomatis dari task terkait."
    >
      <form onSubmit={(e) => void submitForm(e)} noValidate className="space-y-4">
        {submitError ? (
          <div
            role="alert"
            className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3.5 py-2.5 text-sm text-[var(--color-danger-text)]"
          >
            Gagal menyimpan goal: {submitError}
          </div>
        ) : null}

        <div>
          <label htmlFor={titleId} className="block text-sm font-medium">
            Judul goal <span className="text-[var(--color-danger-text)]">*</span>
          </label>
          <input
            id={titleId}
            type="text"
            placeholder="contoh: Selesaikan seluruh modul Struktur Data semester ini"
            aria-invalid={errors.title ? 'true' : 'false'}
            aria-describedby={errors.title ? titleErrId : undefined}
            {...register('title')}
            className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
          />
          {errors.title ? (
            <p
              id={titleErrId}
              role="alert"
              className="mt-1.5 text-xs font-medium text-[var(--color-danger-text)]"
            >
              {errors.title.message}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={areaId} className="block text-sm font-medium">
              Area hidup
            </label>
            <select
              id={areaId}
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

          <div>
            <label htmlFor={statusId} className="block text-sm font-medium">
              Status goal
            </label>
            <select
              id={statusId}
              {...register('status')}
              className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {GOAL_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {GOAL_STATUS_LABEL[status]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor={descId} className="block text-sm font-medium">
            Deskripsi atau ukuran keberhasilan (opsional)
          </label>
          <textarea
            id={descId}
            rows={3}
            placeholder="Jelaskan hasil konkret yang menandakan goal ini tercapai..."
            {...register('description')}
            className="mt-1.5 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
          />
          {errors.description ? (
            <p role="alert" className="mt-1.5 text-xs font-medium text-[var(--color-danger-text)]">
              {errors.description.message}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor={targetDateId} className="block text-sm font-medium">
            Target tanggal tercapai (opsional)
          </label>
          <input
            id={targetDateId}
            type="date"
            {...register('target_date')}
            className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
          />
          {errors.target_date ? (
            <p role="alert" className="mt-1.5 text-xs font-medium text-[var(--color-danger-text)]">
              {errors.target_date.message}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col-reverse gap-2.5 border-t border-[var(--border-subtle)] pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--text-primary)]"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-primary-ink)]/20 bg-[var(--color-primary)] px-5 py-2 text-sm font-semibold text-[var(--color-primary-ink)]"
          >
            {submitting
              ? 'Menyimpan...'
              : isEditing
                ? 'Simpan perubahan'
                : 'Simpan goal'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
