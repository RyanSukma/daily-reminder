import { useAreas } from '../hooks/useAreas'
import { useAuth } from '../hooks/useAuth'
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
  const areasQuery = useAreas()

  const areas = areasQuery.data ?? []

  return (
    <div className="space-y-8">
      <header className="border-b border-[var(--border-subtle)] pb-5">
        <p className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
          PREFERENSI · TEMA, AREA HIDUP & AKUN
        </p>
        <h1 className="font-display mt-2 text-[clamp(1.85rem,4vw,2.75rem)] leading-[1.06] font-medium tracking-tight">
          Pengaturan
        </h1>
        <p className="font-editorial mt-2 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
          Atur tema tampilan, periksa area hidup yang aktif di akunmu, dan kelola sesi masuk.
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
            Enam area bawaan dibuat otomatis saat akun baru terdaftar. Fitur tambah, ubah, hapus
            area, dan Goal hadir di Fase 3.
          </p>
        </div>

        <div>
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
            <p className="rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-4 text-sm text-[var(--text-secondary)]">
              Belum ada area hidup di akun ini. Pastikan trigger <code>seed_default_areas</code>{' '}
              pada file migrasi SQL sudah dijalankan sebelum pendaftaran akun.
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {areas.map((area) => (
                <li
                  key={area.id}
                  className="flex items-center gap-3 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-3"
                >
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 rounded-full border border-[var(--border-strong)]"
                    style={{ backgroundColor: area.color }}
                  />
                  <span className="font-display text-sm font-medium">{area.name}</span>
                </li>
              ))}
            </ul>
          )}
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
                    <code className="font-mono-label">supabase/migrations/0001_init.sql</code> di
                    SQL Editor Supabase.
                  </li>
                  <li>
                    Salin <code className="font-mono-label">.env.example</code> menjadi{' '}
                    <code className="font-mono-label">.env.local</code>, lalu isi Project URL dan
                    anon public key.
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
