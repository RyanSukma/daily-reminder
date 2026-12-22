import type { DailyTask } from '../../lib/types'
import { Dialog } from '../Dialog'

interface DeleteDailyTaskDialogProps {
  task: DailyTask | null
  deleting?: boolean
  deleteError?: string | null
  onCancel: () => void
  onConfirm: (task: DailyTask) => Promise<void> | void
}

export function DeleteDailyTaskDialog({
  task,
  deleting = false,
  deleteError = null,
  onCancel,
  onConfirm,
}: DeleteDailyTaskDialogProps) {
  return (
    <Dialog
      open={Boolean(task)}
      onClose={onCancel}
      title="Hapus task harian ini?"
      description="Task harian ini beserta seluruh riwayat centang dan streak-nya akan dihapus."
    >
      {task ? (
        <div className="space-y-4">
          {deleteError ? (
            <div
              role="alert"
              className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3.5 py-2.5 text-sm text-[var(--color-danger-text)]"
            >
              Gagal menghapus task harian: {deleteError}
            </div>
          ) : null}

          <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3">
            <p className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
              TASK HARIAN YANG AKAN DIHAPUS
            </p>
            <p className="mt-1 font-medium break-words">{task.title}</p>
          </div>

          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onCancel}
              disabled={deleting}
              className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] active:translate-y-px disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => void onConfirm(task)}
              disabled={deleting}
              className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-5 py-2 text-sm font-semibold text-[var(--color-danger-text)] transition-colors hover:opacity-90 active:translate-y-px disabled:opacity-60"
            >
              {deleting ? 'Menghapus...' : 'Ya, hapus task harian'}
            </button>
          </div>
        </div>
      ) : null}
    </Dialog>
  )
}
