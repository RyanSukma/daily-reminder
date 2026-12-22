import type { Goal } from '../../lib/types'
import { Dialog } from '../Dialog'

interface DeleteGoalDialogProps {
  goal: Goal | null
  deleting?: boolean
  deleteError?: string | null
  onCancel: () => void
  onConfirm: (goal: Goal) => Promise<void> | void
}

export function DeleteGoalDialog({
  goal,
  deleting = false,
  deleteError = null,
  onCancel,
  onConfirm,
}: DeleteGoalDialogProps) {
  return (
    <Dialog
      open={Boolean(goal)}
      onClose={onCancel}
      title="Hapus goal ini?"
      description="Task yang sudah terhubung ke goal ini tetap tersimpan dan hanya dilepaskan dari hubungan goal."
    >
      {goal ? (
        <div className="space-y-4">
          {deleteError ? (
            <div
              role="alert"
              className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3.5 py-2.5 text-sm text-[var(--color-danger-text)]"
            >
              Gagal menghapus goal: {deleteError}
            </div>
          ) : null}

          <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3">
            <p className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
              GOAL YANG AKAN DIHAPUS
            </p>
            <p className="mt-1 font-medium break-words">{goal.title}</p>
          </div>

          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onCancel}
              disabled={deleting}
              className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--text-primary)]"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => void onConfirm(goal)}
              disabled={deleting}
              className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-5 py-2 text-sm font-semibold text-[var(--color-danger-text)]"
            >
              {deleting ? 'Menghapus...' : 'Ya, hapus goal'}
            </button>
          </div>
        </div>
      ) : null}
    </Dialog>
  )
}
