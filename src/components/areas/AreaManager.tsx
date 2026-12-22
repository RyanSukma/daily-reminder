import { useEffect, useId, useMemo, useState } from 'react'
import { useForm, useWatch, type Resolver } from 'react-hook-form'
import { z } from 'zod'
import {
  useAreas,
  useCreateArea,
  useDeleteArea,
  useReorderAreas,
  useUpdateArea,
} from '../../hooks/useAreas'
import { useGoals } from '../../hooks/useGoals'
import { useTasks } from '../../hooks/useTasks'
import type { Area } from '../../lib/types'
import { Dialog } from '../Dialog'
import { PlusIcon } from '../Icons'

const COLOR_PRESETS: { hex: string; label: string }[] = [
  { hex: '#3b82f6', label: 'Biru' },
  { hex: '#22c55e', label: 'Hijau' },
  { hex: '#eab308', label: 'Kuning' },
  { hex: '#a855f7', label: 'Ungu' },
  { hex: '#ec4899', label: 'Merah Muda' },
  { hex: '#f97316', label: 'Oranye' },
  { hex: '#14b8a6', label: 'Teal' },
  { hex: '#64748b', label: 'Abu Netral' },
]

const areaFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Nama area wajib diisi.')
    .max(60, 'Nama area maksimal 60 karakter.'),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Pilih format warna hex yang valid.'),
})

type AreaFormValues = z.infer<typeof areaFormSchema>

const areaResolver: Resolver<AreaFormValues> = async (values) => {
  const parsed = areaFormSchema.safeParse(values)
  if (parsed.success) return { values: parsed.data, errors: {} }
  const errors: Record<string, { type: string; message: string }> = {}
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? 'name')
    if (!errors[key]) errors[key] = { type: issue.code, message: issue.message }
  }
  return { values: {}, errors }
}

export function AreaManager() {
  const areasQuery = useAreas()
  const goalsQuery = useGoals()
  const tasksQuery = useTasks()

  const createArea = useCreateArea()
  const updateArea = useUpdateArea()
  const reorderAreas = useReorderAreas()
  const deleteArea = useDeleteArea()

  const [formOpen, setFormOpen] = useState(false)
  const [editingArea, setEditingArea] = useState<Area | null>(null)
  const [deletingArea, setDeletingArea] = useState<Area | null>(null)
  const [reorderError, setReorderError] = useState<string | null>(null)

  const areas = areasQuery.data ?? []

  const usageByArea = useMemo(() => {
    const counts = new Map<string, { goals: number; tasks: number }>()
    for (const goal of goalsQuery.data ?? []) {
      if (!goal.area_id) continue
      const current = counts.get(goal.area_id) ?? { goals: 0, tasks: 0 }
      counts.set(goal.area_id, { ...current, goals: current.goals + 1 })
    }
    for (const task of tasksQuery.data ?? []) {
      if (!task.area_id) continue
      const current = counts.get(task.area_id) ?? { goals: 0, tasks: 0 }
      counts.set(task.area_id, { ...current, tasks: current.tasks + 1 })
    }
    return counts
  }, [goalsQuery.data, tasksQuery.data])

  const openCreate = () => {
    createArea.reset()
    updateArea.reset()
    setEditingArea(null)
    setFormOpen(true)
  }

  const openEdit = (area: Area) => {
    createArea.reset()
    updateArea.reset()
    setEditingArea(area)
    setFormOpen(true)
  }

  const handleSave = async (values: AreaFormValues) => {
    if (editingArea) {
      await updateArea.mutateAsync({ id: editingArea.id, patch: values })
    } else {
      await createArea.mutateAsync(values)
    }
    setFormOpen(false)
    setEditingArea(null)
  }

  const handleMove = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= areas.length) return
    setReorderError(null)
    const ids = areas.map((a) => a.id)
    const [moved] = ids.splice(index, 1)
    ids.splice(targetIndex, 0, moved)
    reorderAreas.mutate(ids, {
      onError: (err) => {
        setReorderError(err instanceof Error ? err.message : 'Gagal mengubah urutan area.')
      },
    })
  }

  const handleConfirmDelete = async () => {
    if (!deletingArea) return
    await deleteArea.mutateAsync(deletingArea.id)
    setDeletingArea(null)
  }

  const submitError =
    (editingArea ? updateArea.error : createArea.error) instanceof Error
      ? ((editingArea ? updateArea.error : createArea.error) as Error).message
      : null

  const deleteError = deleteArea.error instanceof Error ? deleteArea.error.message : null

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
          {areas.length} AREA TERDAFTAR
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[8px] border border-[var(--color-primary-ink)]/20 bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-[var(--color-primary-ink)] transition-colors hover:bg-[var(--color-primary-hover)] active:translate-y-px"
        >
          <PlusIcon width={16} height={16} />
          <span>Tambah area</span>
        </button>
      </div>

      {reorderError ? (
        <div
          role="alert"
          className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--color-danger-text)]"
        >
          {reorderError}
        </div>
      ) : null}

      {areasQuery.isLoading ? (
        <p
          role="status"
          className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 text-sm text-[var(--text-secondary)]"
        >
          Memuat daftar area hidup...
        </p>
      ) : areasQuery.isError ? (
        <div
          role="alert"
          className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] p-4 text-sm text-[var(--color-danger-text)]"
        >
          <p>
            Gagal memuat area hidup:{' '}
            {areasQuery.error instanceof Error ? areasQuery.error.message : 'Terjadi gangguan.'}
          </p>
          <button
            type="button"
            onClick={() => void areasQuery.refetch()}
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--color-danger-text)]"
          >
            Coba muat ulang
          </button>
        </div>
      ) : areas.length === 0 ? (
        <div className="rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-5">
          <p className="font-display text-sm font-semibold">Belum ada area hidup</p>
          <p className="font-editorial mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
            Tambahkan area hidup seperti Kuliah, Kesehatan, atau Karier untuk mengelompokkan goal
            dan task kamu.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border-subtle)] border-t border-b border-[var(--border-subtle)]">
          {areas.map((area, index) => {
            const usage = usageByArea.get(area.id) ?? { goals: 0, tasks: 0 }
            return (
              <li
                key={area.id}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 rounded-full border border-[var(--border-strong)]"
                    style={{ backgroundColor: area.color }}
                  />
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold break-words">{area.name}</p>
                    <p className="font-mono-label mt-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                      {usage.goals} GOAL · {usage.tasks} TASK
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={index === 0 || reorderAreas.isPending}
                    onClick={() => handleMove(index, -1)}
                    aria-label={`Naikkan urutan area ${area.name}`}
                    className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] active:translate-y-px disabled:opacity-45"
                  >
                    Naik
                  </button>
                  <button
                    type="button"
                    disabled={index === areas.length - 1 || reorderAreas.isPending}
                    onClick={() => handleMove(index, 1)}
                    aria-label={`Turunkan urutan area ${area.name}`}
                    className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] active:translate-y-px disabled:opacity-45"
                  >
                    Turun
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(area)}
                    aria-label={`Ubah area ${area.name}`}
                    className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] active:translate-y-px"
                  >
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteArea.reset()
                      setDeletingArea(area)
                    }}
                    aria-label={`Hapus area ${area.name}`}
                    className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--bg-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-danger-text)] transition-colors hover:bg-[var(--color-danger-bg)] active:translate-y-px"
                  >
                    Hapus
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <AreaFormDialog
        open={formOpen}
        initialArea={editingArea}
        submitting={createArea.isPending || updateArea.isPending}
        submitError={submitError}
        onClose={() => {
          setFormOpen(false)
          setEditingArea(null)
        }}
        onSubmit={handleSave}
      />

      <Dialog
        open={Boolean(deletingArea)}
        onClose={() => setDeletingArea(null)}
        title="Hapus area hidup ini?"
        description="Goal dan task yang terhubung tidak akan ikut terhapus, melainkan berpindah menjadi Tanpa area."
      >
        {deletingArea ? (
          <div className="space-y-4">
            {deleteError ? (
              <div
                role="alert"
                className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3.5 py-2.5 text-sm text-[var(--color-danger-text)]"
              >
                Gagal menghapus area: {deleteError}
              </div>
            ) : null}

            <div className="flex items-center gap-3 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3">
              <span
                aria-hidden="true"
                className="h-4 w-4 shrink-0 rounded-full border border-[var(--border-strong)]"
                style={{ backgroundColor: deletingArea.color }}
              />
              <span className="font-medium break-words">{deletingArea.name}</span>
            </div>

            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDeletingArea(null)}
                disabled={deleteArea.isPending}
                className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--text-primary)]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deleteArea.isPending}
                className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-5 py-2 text-sm font-semibold text-[var(--color-danger-text)]"
              >
                {deleteArea.isPending ? 'Menghapus...' : 'Ya, hapus area'}
              </button>
            </div>
          </div>
        ) : null}
      </Dialog>
    </div>
  )
}

interface AreaFormDialogProps {
  open: boolean
  initialArea: Area | null
  submitting: boolean
  submitError: string | null
  onClose: () => void
  onSubmit: (values: AreaFormValues) => Promise<void>
}

function AreaFormDialog({
  open,
  initialArea,
  submitting,
  submitError,
  onClose,
  onSubmit,
}: AreaFormDialogProps) {
  const idPrefix = useId()
  const isEditing = Boolean(initialArea)

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors },
  } = useForm<AreaFormValues>({
    resolver: areaResolver,
    defaultValues: { name: '', color: '#3b82f6' },
  })

  useEffect(() => {
    if (!open) return
    if (initialArea) {
      reset({ name: initialArea.name, color: initialArea.color })
    } else {
      reset({ name: '', color: '#3b82f6' })
    }
  }, [open, initialArea, reset])

  const selectedColor = useWatch({ control, name: 'color', defaultValue: '#3b82f6' })
  const nameId = `${idPrefix}-area-name`
  const nameErrId = `${idPrefix}-area-name-err`
  const colorId = `${idPrefix}-area-color`

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEditing ? 'Ubah area hidup' : 'Tambah area hidup'}
      description="Area hidup mengelompokkan goal dan task untuk dievaluasi setiap bulan."
    >
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="space-y-4">
        {submitError ? (
          <div
            role="alert"
            className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3.5 py-2.5 text-sm text-[var(--color-danger-text)]"
          >
            Gagal menyimpan area: {submitError}
          </div>
        ) : null}

        <div>
          <label htmlFor={nameId} className="block text-sm font-medium">
            Nama area <span className="text-[var(--color-danger-text)]">*</span>
          </label>
          <input
            id={nameId}
            type="text"
            placeholder="contoh: Organisasi Kampus"
            aria-invalid={errors.name ? 'true' : 'false'}
            aria-describedby={errors.name ? nameErrId : undefined}
            {...register('name')}
            className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
          />
          {errors.name ? (
            <p
              id={nameErrId}
              role="alert"
              className="mt-1.5 text-xs font-medium text-[var(--color-danger-text)]"
            >
              {errors.name.message}
            </p>
          ) : null}
        </div>

        <div>
          <span className="block text-sm font-medium">Pilihan warna penanda</span>
          <div
            role="group"
            aria-label="Pilihan warna penanda area"
            className="mt-2 flex flex-wrap gap-2"
          >
            {COLOR_PRESETS.map((preset) => {
              const active = selectedColor.toLowerCase() === preset.hex.toLowerCase()
              return (
                <button
                  key={preset.hex}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setValue('color', preset.hex, { shouldValidate: true })}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-[8px] border px-3 py-1.5 text-xs transition-colors ${
                    active
                      ? 'border-[var(--bg-focal)] bg-[var(--bg-focal)] font-semibold text-[var(--text-focal)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 rounded-full border border-white/60"
                    style={{ backgroundColor: preset.hex }}
                  />
                  <span>{preset.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <label htmlFor={colorId} className="block text-sm font-medium">
            Atau pilih warna kustom
          </label>
          <div className="mt-1.5 flex items-center gap-3">
            <input
              id={colorId}
              type="color"
              {...register('color')}
              className="h-11 w-16 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-1"
            />
            <span className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
              {selectedColor.toUpperCase()}
            </span>
          </div>
          {errors.color ? (
            <p role="alert" className="mt-1.5 text-xs font-medium text-[var(--color-danger-text)]">
              {errors.color.message}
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
                : 'Simpan area'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
