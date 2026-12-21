import { useEffect, useId, useState } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { Link, Navigate } from 'react-router'
import { z } from 'zod'
import { useAuth } from '../hooks/useAuth'
import { useTheme, type ThemeMode } from '../lib/theme-context'

const authSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Alamat email wajib diisi.')
    .email('Masukkan format email yang benar, misalnya nama@email.com.'),
  password: z
    .string()
    .min(6, 'Kata sandi minimal 6 karakter.')
    .max(128, 'Kata sandi terlalu panjang.'),
})

type AuthFormValues = z.infer<typeof authSchema>

const authResolver: Resolver<AuthFormValues> = async (values) => {
  const parsed = authSchema.safeParse(values)
  if (parsed.success) return { values: parsed.data, errors: {} }
  const errors: Record<string, { type: string; message: string }> = {}
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? 'email')
    if (!errors[key]) errors[key] = { type: issue.code, message: issue.message }
  }
  return { values: {}, errors }
}

const THEME_LABELS: Record<ThemeMode, string> = {
  system: 'Sistem',
  light: 'Terang',
  dark: 'Gelap',
}

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const {
    isAuthenticated,
    isSupabaseConfigured,
    signIn,
    signUp,
    enterPreview,
  } = useAuth()
  const { mode: themeMode, setMode: setThemeMode } = useTheme()
  const idPrefix = useId()
  const [serverError, setServerError] = useState<string | null>(null)
  const [confirmationSent, setConfirmationSent] = useState(false)

  const isLogin = mode === 'login'

  useEffect(() => {
    document.title = isLogin ? 'Masuk · Progres' : 'Daftar Akun · Progres'
  }, [isLogin])

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AuthFormValues>({
    resolver: authResolver,
    defaultValues: { email: '', password: '' },
  })

  if (isAuthenticated) {
    return <Navigate to="/" replace />
  }

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null)
    setConfirmationSent(false)
    if (isLogin) {
      const res = await signIn(values.email, values.password)
      if (res.error) setServerError(res.error)
    } else {
      const res = await signUp(values.email, values.password)
      if (res.error) {
        setServerError(res.error)
      } else if (res.needsEmailConfirmation) {
        setConfirmationSent(true)
      }
    }
  })

  const emailId = `${idPrefix}-email`
  const emailErrId = `${idPrefix}-email-err`
  const passId = `${idPrefix}-password`
  const passErrId = `${idPrefix}-password-err`

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a href="#auth-utama" className="skip-link">
        Langsung ke formulir akun
      </a>

      <header className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
        <span className="font-display text-lg font-semibold tracking-tight">Progres</span>

        <div
          role="group"
          aria-label="Pilih tema tampilan"
          className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-1"
        >
          {(['system', 'light', 'dark'] as ThemeMode[]).map((option) => {
            const active = themeMode === option
            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                onClick={() => setThemeMode(option)}
                className={`min-h-11 rounded-[6px] px-3 text-xs transition-colors active:translate-y-px ${
                  active
                    ? 'bg-[var(--bg-focal)] font-semibold text-[var(--text-focal)]'
                    : 'font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {THEME_LABELS[option]}
              </button>
            )
          })}
        </div>
      </header>

      <main
        id="auth-utama"
        tabIndex={-1}
        className="mx-auto grid max-w-5xl grid-cols-1 gap-8 px-4 pt-2 pb-12 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:items-start lg:gap-12 lg:pt-8"
      >
        <section
          aria-label="Tentang Progres"
          className="rounded-[16px] bg-[var(--bg-focal)] p-6 text-[var(--text-focal)] sm:p-9"
        >
          <p className="font-mono-label text-xs font-semibold text-[var(--color-primary)]">
            CATATAN PRODUKTIVITAS PERSONAL · WIB
          </p>
          <p className="font-display mt-4 text-[clamp(1.75rem,3.4vw,2.65rem)] leading-[1.08] font-medium tracking-tight">
            Catat pekerjaan harian, evaluasi kemajuan tiap minggu.
          </p>
          <p className="font-editorial mt-4 text-base leading-relaxed text-[var(--text-focal-muted)]">
            Dirancang untuk memantau tugas kuliah dan target pribadi dalam satu buku catatan yang
            tersinkron antara laptop dan ponsel, lengkap dengan bahan refleksi mingguan dan
            bulanan.
          </p>

          <dl className="mt-8 space-y-4 border-t border-white/15 pt-6 text-sm">
            <div>
              <dt className="font-mono-label text-xs font-semibold text-[var(--color-accent)]">
                HARIAN
              </dt>
              <dd className="mt-1 text-[var(--text-focal-muted)]">
                Prioritas, status pengerjaan, dan tenggat waktu dalam kalender Asia/Jakarta.
              </dd>
            </div>
            <div>
              <dt className="font-mono-label text-xs font-semibold text-[var(--color-primary)]">
                MINGGUAN & BULANAN
              </dt>
              <dd className="mt-1 text-[var(--text-focal-muted)]">
                Rekam apa yang maju dan apa yang tertunda untuk melihat area hidup yang belum
                tercapai.
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-6 sm:p-8">
          <p className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
            {isLogin ? 'AUTENTIKASI AKUN' : 'PENDAFTARAN AKUN BARU'}
          </p>
          <h1 className="font-display mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            {isLogin ? 'Masuk ke Progres' : 'Buat akun Progres'}
          </h1>
          <p className="font-editorial mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
            {isLogin
              ? 'Gunakan email dan kata sandi akun Supabase kamu untuk memuat data.'
              : 'Saat mendaftar, enam area hidup bawaan otomatis disiapkan untuk akunmu.'}
          </p>

          {confirmationSent ? (
            <div
              role="status"
              className="mt-5 rounded-[8px] border border-[var(--border-strong)] bg-[var(--color-done-bg)] p-4 text-sm text-[var(--color-done-text)]"
            >
              Pendaftaran berhasil dikirim. Buka kotak masuk email kamu untuk tautan konfirmasi,
              lalu kembali ke halaman{' '}
              <Link to="/masuk" className="font-semibold underline underline-offset-2">
                Masuk
              </Link>
              .
            </div>
          ) : null}

          {serverError ? (
            <div
              role="alert"
              className="mt-5 rounded-[8px] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] p-3.5 text-sm text-[var(--color-danger-text)]"
            >
              {serverError}
            </div>
          ) : null}

          <form onSubmit={(e) => void onSubmit(e)} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor={emailId} className="block text-sm font-medium">
                Alamat email
              </label>
              <input
                id={emailId}
                type="email"
                autoComplete="email"
                placeholder="nama@email.com"
                aria-invalid={errors.email ? 'true' : 'false'}
                aria-describedby={errors.email ? emailErrId : undefined}
                {...register('email')}
                className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
              />
              {errors.email ? (
                <p
                  id={emailErrId}
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-[var(--color-danger-text)]"
                >
                  {errors.email.message}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor={passId} className="block text-sm font-medium">
                Kata sandi
              </label>
              <input
                id={passId}
                type="password"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                placeholder="Minimal 6 karakter"
                aria-invalid={errors.password ? 'true' : 'false'}
                aria-describedby={errors.password ? passErrId : undefined}
                {...register('password')}
                className="mt-1.5 min-h-11 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
              />
              {errors.password ? (
                <p
                  id={passErrId}
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-[var(--color-danger-text)]"
                >
                  {errors.password.message}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-[8px] border border-[var(--color-primary-ink)]/20 bg-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--color-primary-ink)] transition-colors hover:bg-[var(--color-primary-hover)] active:translate-y-px disabled:opacity-60"
            >
              {isSubmitting
                ? 'Memproses...'
                : isLogin
                  ? 'Masuk ke Progres'
                  : 'Buat akun Progres'}
            </button>
          </form>

          <div className="mt-5 border-t border-[var(--border-subtle)] pt-4 text-sm text-[var(--text-secondary)]">
            {isLogin ? (
              <p>
                Belum punya akun?{' '}
                <Link
                  to="/daftar"
                  className="inline-flex min-h-11 items-center font-semibold text-[var(--text-primary)] underline underline-offset-4"
                >
                  Daftar akun baru
                </Link>
              </p>
            ) : (
              <p>
                Sudah punya akun?{' '}
                <Link
                  to="/masuk"
                  className="inline-flex min-h-11 items-center font-semibold text-[var(--text-primary)] underline underline-offset-4"
                >
                  Masuk dengan email
                </Link>
              </p>
            )}
          </div>

          {!isSupabaseConfigured ? (
            <div className="mt-6 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-4">
              <p className="font-mono-label text-xs font-semibold text-[var(--text-primary)]">
                [KONFIGURASI SUPABASE BELUM TERISI]
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                Salin <code className="font-mono-label">.env.example</code> menjadi{' '}
                <code className="font-mono-label">.env.local</code> untuk sinkronisasi cloud.
                Sambil menyiapkan kunci Supabase, kamu bisa menguji seluruh fitur Fase 1 secara
                lokal di browser ini.
              </p>
              <button
                type="button"
                onClick={enterPreview}
                className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px"
              >
                Buka mode pratinjau lokal (browser ini)
              </button>
            </div>
          ) : null}
        </section>
      </main>

      <footer className="mx-auto max-w-5xl border-t border-[var(--border-subtle)] px-4 py-4 text-xs text-[var(--text-secondary)] sm:px-8">
        <span className="font-mono-label">Progres · Kalender Asia/Jakarta (WIB)</span>
      </footer>
    </div>
  )
}
