import { useId, useState } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { z } from 'zod'
import {
  ALL_ISO_WEEKDAYS,
  normalizeWeekdays,
  WEEKDAY_FULL_LABEL,
  WEEKDAY_SHORT_LABEL,
  WORKWEEK_ISO_WEEKDAYS,
} from '../../lib/daily-tasks'
import type { Area, DailyTask, DailyTaskInput, IsoWeekday } from '../../lib/types'
import { Dialog } from '../Dialog'

const dailyTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Judul task harian wajib diisi.')
    .max(200, 'Judul task harian maksimal 200 karakter.'),
  area_id: z.string(),
})

type DailyTaskFormValues = z.infer<typeof dailyTaskSchema>

const dailyTaskResolver: Resolver<DailyTaskFormValues> = async (values) => {
  const parsed = dailyTaskSchema.safeParse(values)
  if (parsed.success) return { values: parsed.data, errors: {} }
  const errors: Record<string, { type: string; message: string }> = {}
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? 'title')
    if (!errors[key]) errors[key] = { type: issue.code, message: issue.message }
  }
  return { values: {}, errors }
}

interface DailyTaskFormDialogProps {
  open: boolean
  areas: Area[]
  initialTask?: DailyTask | null
  submitting?: boolean
  submitError?: string | null
  onClose: () => void
  onSubmit: (input: DailyTaskInput) => Promise<void> | void
}

export function DailyTaskFormDialog({
  open,
  areas,
  initialTask,
  submitting = false,
  submitError = null,
  onClose,
  onSubmit,
}: DailyTaskFormDialogProps) {
  const isEditing = Boolean(initialTask)

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEditing ? 'Ubah task harian' : 'Tambah task harian tetap'}
      description="Task harian muncul otomatis pada hari yang dipilih dan mereset status centangnya setiap pergantian hari WIB."
    >
      {open ? (
        <DailyTaskFormBody
          key={initialTask?.id ?? 'new'}
          areas={areas}
          initialTask={initialTask ?? null}
          submitting={submitting}
          submitError={submitError}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      ) : null}
    </Dialog>
  )
}

interface DailyTaskFormBodyProps {
  areas: Area[]
  initialTask: DailyTask | null
  submitting: boolean
  submitError: string | null
  onClose: () => void
  onSubmit: (input: DailyTaskInput) => Promise<void> | void
}

function DailyTaskFormBody({
  areas,
  initialTask,
  submitting,
  submitError,
  onClose,
  onSubmit,
}: DailyTaskFormBodyProps) {
  const idPrefix = useId()
  const isEditing = Boolean(initialTask)
  const [selectedDays, setSelectedDays] = useState<IsoWeekday[]>(() =>
    initialTask ? normalizeWeekdays(initialTask.days_of_week) : [...ALL_ISO_WEEKDAYS],
  )
  const [daysError, setDaysError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DailyTaskFormValues>({
    resolver: dailyTaskResolver,
    defaultValues: {
      title: initialTask?.title ?? '',
      area_id: initialTask?.area_id ?? '',
    },
  })

  const toggleDay = (day: IsoWeekday) => {
    setDaysError(null)
    setSelectedDays((prev) => {
      if (prev.includes(day)) {
        return prev.filter((d) => d !== day)
      }
      return [...prev, day].sort((a, b) => a - b)
    })
  }

  const applyPreset = (days: IsoWeekday[]) => {
    setDaysError(null)
    setSelectedDays([...days])
  }

  const submitForm = handleSubmit(async (values) => {
    if (selectedDays.length === 0) {
      setDaysError('Pilih minimal satu hari jadwal untuk task harian ini.')
      return
    }
    await onSubmit({
      title: values.title,
      area_id: values.area_id || null,
      days_of_week: selectedDays,
    })
  })

  const titleId = `${idPrefix}-daily-title`
  const titleErrId = `${idPrefix}-daily-title-err`
  const areaId = `${idPrefix}-daily-area`

  const isEveryDay = selectedDays.length === 7
  const isWorkweek =
    selectedDays.length === 5 && WORKWEEK_ISO_WEEKDAYS.every((d) => selectedDays.includes(d))
  const isWeekend =
    selectedDays.length === 2 && selectedDays.includes(6) && selectedDays.includes(7)

  return (
    <form onSubmit={(e) => void submitForm(e)} noValidate className="space-y-4">
      {submitError ? (
        <div
          role="alert"
          className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3.5 py-2.5 text-sm text-[var(--color-danger-text)]"
        >
          Gagal menyimpan task harian: {submitError}
        </div>
      ) : null}

      <div>
        <label htmlFor={titleId} className="block text-sm font-medium">
          Judul task harian <span className="text-[var(--color-danger-text)]">*</span>
        </label>
        <input
          id={titleId}
          type="text"
          placeholder="contoh: Olahraga 30 menit atau Baca materi kuliah"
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

      <div>
        <span className="block text-sm font-medium">
          Jadwal hari aktif <span className="text-[var(--color-danger-text)]">*</span>
        </span>

        <div
          role="group"
          aria-label="Pintasan jadwal hari"
          className="mt-2 flex flex-wrap gap-2"
        >
          <button
            type="button"
            aria-pressed={isEveryDay}
            onClick={() => applyPreset(ALL_ISO_WEEKDAYS)}
            className={`min-h-11 rounded-[8px] border px-3 py-1.5 text-xs transition-colors active:translate-y-px ${
              isEveryDay
                ? 'border-[var(--bg-focal)] bg-[var(--bg-focal)] font-semibold text-[var(--text-focal)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            Setiap hari
          </button>
          <button
            type="button"
            aria-pressed={isWorkweek}
            onClick={() => applyPreset(WORKWEEK_ISO_WEEKDAYS)}
            className={`min-h-11 rounded-[8px] border px-3 py-1.5 text-xs transition-colors active:translate-y-px ${
              isWorkweek
                ? 'border-[var(--bg-focal)] bg-[var(--bg-focal)] font-semibold text-[var(--text-focal)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            Senin sampai Jumat
          </button>
          <button
            type="button"
            aria-pressed={isWeekend}
            onClick={() => applyPreset([6, 7])}
            className={`min-h-11 rounded-[8px] border px-3 py-1.5 text-xs transition-colors active:translate-y-px ${
              isWeekend
                ? 'border-[var(--bg-focal)] bg-[var(--bg-focal)] font-semibold text-[var(--text-focal)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            Akhir pekan
          </button>
        </div>

        <div
          role="group"
          aria-label="Pilih hari per minggu"
          className="mt-2.5 grid grid-cols-7 gap-1.5"
        >
          {ALL_ISO_WEEKDAYS.map((day) => {
            const active = selectedDays.includes(day)
            return (
              <button
                key={day}
                type="button"
                aria-pressed={active}
                aria-label={WEEKDAY_FULL_LABEL[day]}
                onClick={() => toggleDay(day)}
                className={`font-mono-label flex min-h-11 items-center justify-center rounded-[8px] border text-xs transition-colors active:translate-y-px ${
                  active
                    ? 'border-[var(--color-accent-ink)] bg-[var(--color-accent)] font-semibold text-[var(--color-accent-ink)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {WEEKDAY_SHORT_LABEL[day]}
              </button>
            )
          })}
        </div>

        {daysError ? (
          <p role="alert" className="mt-1.5 text-xs font-medium text-[var(--color-danger-text)]">
            {daysError}
          </p>
        ) : null}
      </div>

      {areas.length > 0 ? (
        <div>
          <label htmlFor={areaId} className="block text-sm font-medium">
            Area hidup (opsional)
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
      ) : null}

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
              : 'Simpan task harian'}
        </button>
      </div>
    </form>
  )
}
