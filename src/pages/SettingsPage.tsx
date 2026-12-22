import { useState } from 'react'
import { AreaManager } from '../components/areas/AreaManager'
import { useAuth } from '../hooks/useAuth'
import {
  useSendTestReminder,
  useUpdateUserSettings,
  useUserSettings,
} from '../hooks/useUserSettings'
import { formatDate } from '../lib/dates'
import { useTheme, type ThemeMode } from '../lib/theme-context'

const THEME_OPTIONS: { value: ThemeMode; label: string; hint: string }[] = [
  {
    value: 'system',
    label: 'Ikuti sistem',
    hint: 'Menyesuaikan pengaturan terang atau gelap perangkat secara otomatis.',
  },
  {
    value: 'light',
    label: 'Terang',
    hint: 'Latar kertas putih bersih untuk ruang terang.',
  },
  {
    value: 'dark',
    label: 'Gelap',
    hint: 'Latar espresso gelap yang diturunkan dari identitas warna utama.',
  },
]

export function SettingsPage() {
  const { mode, resolved, setMode } = useTheme()
  const { isPreview, isSupabaseConfigured, userEmail, signOut } = useAuth()
  const settingsQuery = useUserSettings()
  const updateSettings = useUpdateUserSettings()
  const sendTestReminder = useSendTestReminder()
  const [testSuccessMessage, setTestSuccessMessage] = useState<string | null>(null)

  const settings = settingsQuery.data
  const reminderEnabled = settings?.email_reminder ?? true

  const handleToggleReminder = () => {
    setTestSuccessMessage(null)
    updateSettings.mutate({ email_reminder: !reminderEnabled })
  }

  const handleSendTest = async () => {
    setTestSuccessMessage(null)
    sendTestReminder.reset()
    const result = await sendTestReminder.mutateAsync()
    setTestSuccessMessage(
      `Email uji berhasil dikirim ke ${result.recipient} (${result.totalTasksInDigest} task dalam ringkasan).`,
    )
  }

  const settingsError =
    settingsQuery.error instanceof Error
      ? settingsQuery.error.message
      : updateSettings.error instanceof Error
        ? updateSettings.error.message
        : null

  const testEmailError =
    sendTestReminder.error instanceof Error ? sendTestReminder.error.message : null

  return (
    <div className="space-y-8">
      <header className="border-b border-[var(--border-subtle)] pb-5">
        <p className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
          PREFERENSI · TEMA, AREA HIDUP, EMAIL & AKUN
        </p>
        <h1 className="font-display mt-2 text-[clamp(1.85rem,4vw,2.75rem)] leading-[1.06] font-medium tracking-tight">
          Pengaturan
        </h1>
        <p className="font-editorial mt-2 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
          Atur tema tampilan, kelola area hidup, nyalakan pengingat email pukul 07.00 WIB, dan
          kelola sesi akunmu.
        </p>
      </header>

      <section
        aria-labelledby="heading-tema"
        className="grid grid-cols-1 gap-4 border-b border-[var(--border-subtle)] pb-8 lg:grid-cols-[15rem_1fr] lg:gap-10"
      >
        <div>
          <h2 id="heading-tema" className="font-display text-lg font-semibold">
            Tema tampilan
          </h2>
          <p className="font-mono-label mt-1 text-xs font-semibold text-[var(--text-secondary)]">
            AKTIF: {resolved === 'dark' ? 'GELAP' : 'TERANG'}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" role="group" aria-label="Mode tema">
          {THEME_OPTIONS.map((option) => {
            const active = mode === option.value
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => setMode(option.value)}
                className={`flex min-h-11 flex-col items-start justify-between rounded-[16px] border p-4 text-left transition-colors active:translate-y-px ${
                  active
                    ? 'border-[var(--bg-focal)] bg-[var(--bg-focal)] text-[var(--text-focal)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="font-display text-sm font-semibold">{option.label}</span>
                  {active ? (
                    <span className="font-mono-label rounded-full bg-[var(--color-primary)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-primary-ink)]">
                      {' '}
                      Dipilih
                    </span>
                  ) : null}
                </span>{' '}
                <span
                  className={`mt-2 text-xs leading-relaxed ${
                    active ? 'text-[var(--text-focal-muted)]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {option.hint}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <section
        aria-labelledby="heading-area-hidup"
        className="grid grid-cols-1 gap-4 border-b border-[var(--border-subtle)] pb-8 lg:grid-cols-[15rem_1fr] lg:gap-10"
      >
        <div>
          <h2 id="heading-area-hidup" className="font-display text-lg font-semibold">
            Area hidup
          </h2>
          <p className="font-editorial mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
            Tambah, ubah nama atau warna, urutkan prioritas tampilan, atau hapus area hidup sesuai
            fokus hidupmu saat ini.
          </p>
        </div>

        <AreaManager />
      </section>

      <section
        aria-labelledby="heading-pengingat-email"
        className="grid grid-cols-1 gap-4 border-b border-[var(--border-subtle)] pb-8 lg:grid-cols-[15rem_1fr] lg:gap-10"
      >
        <div>
          <h2 id="heading-pengingat-email" className="font-display text-lg font-semibold">
            Pengingat email harian
          </h2>
          <p className="font-editorial mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
            Kirim ringkasan task yang terlambat, jatuh tempo hari ini, dan besok setiap pagi pukul
            07.00 WIB melalui Supabase Edge Function dan Resend.
          </p>
        </div>

        <div className="space-y-4">
          {settingsQuery.isLoading ? (
            <p
              role="status"
              className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 text-sm text-[var(--text-secondary)]"
            >
              Memuat pengaturan pengingat email...
            </p>
          ) : (
            <div className="rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold">
                    Email ringkasan pagi pukul 07.00 WIB
                  </p>
                  <p className="font-mono-label mt-1 text-xs font-semibold text-[var(--text-secondary)]">
                    ZONA WAKTU: {(settings?.timezone ?? 'Asia/Jakarta').toUpperCase()} ·{' '}
                    {settings?.last_reminder_sent_on
                      ? `TERAKHIR TERKIRIM ${formatDate(settings.last_reminder_sent_on).toUpperCase()}`
                      : 'HANYA DIKIRIM SAAT ADA TASK MENDESAK'}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={reminderEnabled}
                  aria-label="Kirim email pengingat setiap pagi pukul 07.00 WIB"
                  disabled={updateSettings.isPending}
                  onClick={handleToggleReminder}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-[8px] border px-4 py-2 text-xs font-semibold transition-colors active:translate-y-px disabled:opacity-60 ${
                    reminderEnabled
                      ? 'border-[var(--bg-focal)] bg-[var(--bg-focal)] text-[var(--text-focal)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-3 w-3 rounded-full border ${
                      reminderEnabled
                        ? 'border-[var(--color-accent-ink)] bg-[var(--color-accent)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-canvas)]'
                    }`}
                  />
                  <span>{reminderEnabled ? 'Aktif' : 'Nonaktif'}</span>
                </button>
              </div>

              <div className="mt-4 flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {isPreview
                    ? 'Pengiriman email uji hanya aktif saat masuk menggunakan akun Supabase Cloud.'
                    : `Uji koneksi Edge Function daily-reminder dan Resend ke ${userEmail ?? 'email akunmu'}.`}
                </p>

                <button
                  type="button"
                  disabled={isPreview || sendTestReminder.isPending}
                  onClick={() => void handleSendTest()}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px disabled:opacity-50"
                >
                  {sendTestReminder.isPending ? 'Mengirim...' : 'Kirim email uji sekarang'}
                </button>
              </div>
            </div>
          )}

          {settingsError ? (
            <div
              role="alert"
              className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] p-3.5 text-xs leading-relaxed text-[var(--color-danger-text)]"
            >
              <p>{settingsError}</p>
              {settingsQuery.isError ? (
                <button
                  type="button"
                  onClick={() => void settingsQuery.refetch()}
                  className="mt-2.5 inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--color-danger-text)]"
                >
                  Coba muat ulang
                </button>
              ) : null}
            </div>
          ) : null}

          {testEmailError ? (
            <div
              role="alert"
              className="rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] p-3.5 text-xs leading-relaxed text-[var(--color-danger-text)]"
            >
              {testEmailError}
            </div>
          ) : null}

          {testSuccessMessage ? (
            <div
              role="status"
              className="rounded-[8px] border border-[var(--border-strong)] bg-[var(--color-done-bg)] p-3.5 text-xs font-medium text-[var(--color-done-text)]"
            >
              {testSuccessMessage}
            </div>
          ) : null}
        </div>
      </section>

      <section
        aria-labelledby="heading-akun"
        className="grid grid-cols-1 gap-4 pb-4 lg:grid-cols-[15rem_1fr] lg:gap-10"
      >
        <div>
          <h2 id="heading-akun" className="font-display text-lg font-semibold">
            Akun & sinkronisasi
          </h2>
          <p className="font-mono-label mt-1 text-xs font-semibold text-[var(--text-secondary)]">
            {isPreview || !isSupabaseConfigured ? 'PRATINJAU LOKAL' : 'SUPABASE CLOUD'}
          </p>
        </div>

        <div className="space-y-4">
          <div className="rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-5">
            <p className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
              IDENTITAS SESI
            </p>
            <p className="mt-1 font-medium break-words">{userEmail ?? 'Tidak ada sesi aktif'}</p>

            {isPreview ? (
              <div className="mt-4 space-y-1.5 border-t border-[var(--border-subtle)] pt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                <p className="font-semibold text-[var(--text-primary)]">
                  Cara mengaktifkan sinkronisasi laptop dan ponsel:
                </p>
                <ol className="list-decimal space-y-1 pl-4">
                  <li>
                    Jalankan isi{' '}
                    <code className="font-mono-label">supabase/migrations/0001_init.sql</code>,{' '}
                    <code className="font-mono-label">0002_reminders.sql</code>, dan{' '}
                    <code className="font-mono-label">0004_daily_tasks.sql</code> di SQL Editor
                    Supabase.
                  </li>
                  <li>
                    Salin <code className="font-mono-label">.env.example</code> menjadi{' '}
                    <code className="font-mono-label">.env.local</code>, lalu isi Project URL dan
                    publishable/anon key.
                  </li>
                  <li>Mulai ulang server dev, daftar akun, dan data langsung tersinkron.</li>
                </ol>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-5 py-2.5 text-sm font-semibold text-[var(--color-danger-text)] transition-colors hover:opacity-90 active:translate-y-px"
          >
            {isPreview ? 'Keluar dari pratinjau lokal' : 'Keluar dari akun'}
          </button>
        </div>
      </section>
    </div>
  )
}
