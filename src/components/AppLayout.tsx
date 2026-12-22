import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useAuth } from '../hooks/useAuth'
import { useMonthlyReviews, useWeeklyReviews } from '../hooks/useReviews'
import { useTasks } from '../hooks/useTasks'
import { formatDate, todayWib } from '../lib/dates'
import { getDeadlineReminders } from '../lib/filters'
import { getPendingReviewReminders } from '../lib/metrics'
import {
  GoalFlagIcon,
  ReviewJournalIcon,
  SettingsSlidersIcon,
  SidebarToggleIcon,
  TaskLedgerIcon,
  TodayIcon,
} from './Icons'

const SIDEBAR_STORAGE_KEY = 'progres.sidebar.collapsed'

interface NavBadge {
  count: number
  urgent: boolean
  ariaLabel: string
}

interface NavItem {
  to: string
  label: string
  mobileLabel?: string
  group: 'workspace' | 'system'
  icon: (props: { className?: string }) => ReactNode
  end?: boolean
  badge?: NavBadge | null
}

const PAGE_TITLES: Record<string, string> = {
  '/': 'Hari Ini · Progres',
  '/task': 'Semua Task · Progres',
  '/goal': 'Goal · Progres',
  '/review': 'Review & Evaluasi · Progres',
  '/pengaturan': 'Pengaturan · Progres',
}

export function AppLayout() {
  const { isPreview, userEmail, signOut } = useAuth()
  const tasksQuery = useTasks()
  const weeklyReviewsQuery = useWeeklyReviews()
  const monthlyReviewsQuery = useMonthlyReviews()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1'
  })

  useEffect(() => {
    document.title = PAGE_TITLES[location.pathname] ?? 'Progres'
  }, [location.pathname])

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0')
      return next
    })
  }

  const todayIso = todayWib()
  const today = formatDate(todayIso)

  const taskBadge = useMemo<NavBadge | null>(() => {
    const list = tasksQuery.data ?? []
    const reminders = getDeadlineReminders(list, todayIso)
    if (reminders.overdue.length > 0) {
      return {
        count: reminders.overdue.length,
        urgent: true,
        ariaLabel: `${reminders.overdue.length} task terlambat`,
      }
    }
    if (reminders.dueToday.length > 0) {
      return {
        count: reminders.dueToday.length,
        urgent: false,
        ariaLabel: `${reminders.dueToday.length} task jatuh tempo hari ini`,
      }
    }
    return null
  }, [tasksQuery.data, todayIso])

  const reviewBadge = useMemo<NavBadge | null>(() => {
    if (weeklyReviewsQuery.isLoading || monthlyReviewsQuery.isLoading) return null
    const pending = getPendingReviewReminders(
      todayIso,
      weeklyReviewsQuery.data ?? [],
      monthlyReviewsQuery.data ?? [],
    )
    const count = (pending.weekly ? 1 : 0) + (pending.monthly ? 1 : 0)
    if (count === 0) return null
    return {
      count,
      urgent: true,
      ariaLabel: `${count} review belum diisi`,
    }
  }, [
    todayIso,
    weeklyReviewsQuery.isLoading,
    monthlyReviewsQuery.isLoading,
    weeklyReviewsQuery.data,
    monthlyReviewsQuery.data,
  ])

  const navItems: NavItem[] = [
    {
      to: '/',
      label: 'Hari Ini',
      group: 'workspace',
      icon: (props) => <TodayIcon {...props} />,
      end: true,
    },
    {
      to: '/task',
      label: 'Semua Task',
      mobileLabel: 'Task',
      group: 'workspace',
      icon: (props) => <TaskLedgerIcon {...props} />,
      badge: taskBadge,
    },
    {
      to: '/goal',
      label: 'Goal',
      group: 'workspace',
      icon: (props) => <GoalFlagIcon {...props} />,
    },
    {
      to: '/review',
      label: 'Review',
      group: 'workspace',
      icon: (props) => <ReviewJournalIcon {...props} />,
      badge: reviewBadge,
    },
    {
      to: '/pengaturan',
      label: 'Pengaturan',
      mobileLabel: 'Setelan',
      group: 'system',
      icon: (props) => <SettingsSlidersIcon {...props} />,
    },
  ]

  const workspaceItems = navItems.filter((item) => item.group === 'workspace')
  const systemItems = navItems.filter((item) => item.group === 'system')

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)] md:flex">
      <a href="#konten-utama" className="skip-link">
        Langsung ke konten utama
      </a>

      <aside
        aria-label="Bilah samping aplikasi"
        className={`hidden shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-subtle)] md:sticky md:top-0 md:flex md:h-dvh ${
          collapsed ? 'md:w-20' : 'md:w-64'
        }`}
      >
        <div
          className={`flex items-center border-b border-[var(--border-subtle)] px-4 py-4 ${
            collapsed ? 'justify-center' : 'justify-between gap-2'
          }`}
        >
          {!collapsed ? (
            <Link
              to="/"
              className="rounded-[8px] px-1 py-1 text-left"
              aria-label="Progres, kembali ke Hari Ini"
            >
              <span className="font-display block text-xl font-semibold tracking-tight">
                Progres
              </span>
              <span className="font-mono-label mt-0.5 block text-[11px] font-semibold text-[var(--text-secondary)]">
                CATATAN HARIAN · WIB
              </span>
            </Link>
          ) : null}

          <button
            type="button"
            onClick={toggleSidebar}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Perluas bilah navigasi' : 'Ciutkan bilah navigasi'}
            title={collapsed ? 'Perluas bilah navigasi' : 'Ciutkan bilah navigasi'}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px"
          >
            <SidebarToggleIcon />
          </button>
        </div>

        <nav aria-label="Navigasi utama" className="flex-1 overflow-y-auto px-3 py-4">
          {!collapsed ? (
            <p className="font-mono-label mb-2 px-2 text-[11px] font-semibold text-[var(--text-secondary)]">
              RUANG KERJA
            </p>
          ) : null}
          <ul className="space-y-2">
            {workspaceItems.map((item) => (
              <li key={item.to}>
                <SidebarLink item={item} collapsed={collapsed} />
              </li>
            ))}
          </ul>

          <div className="my-4 border-t border-[var(--border-subtle)]" />

          {!collapsed ? (
            <p className="font-mono-label mb-2 px-2 text-[11px] font-semibold text-[var(--text-secondary)]">
              AKUN & TAMPILAN
            </p>
          ) : null}
          <ul className="space-y-2">
            {systemItems.map((item) => (
              <li key={item.to}>
                <SidebarLink item={item} collapsed={collapsed} />
              </li>
            ))}
          </ul>
        </nav>

        <div className="border-t border-[var(--border-subtle)] p-3">
          {!collapsed ? (
            <div className="mb-3 px-2">
              <p className="font-mono-label text-[11px] font-semibold text-[var(--text-secondary)]">
                {today}
              </p>
              {userEmail ? (
                <p className="mt-1 truncate text-xs text-[var(--text-secondary)]" title={userEmail}>
                  {userEmail}
                </p>
              ) : null}
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => void signOut()}
            aria-label={isPreview ? 'Keluar dari pratinjau lokal' : 'Keluar dari akun'}
            title={isPreview ? 'Keluar dari pratinjau lokal' : 'Keluar dari akun'}
            className={`inline-flex min-h-11 w-full items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] active:translate-y-px ${
              collapsed ? 'font-mono-label text-xs font-semibold' : ''
            }`}
          >
            {collapsed ? 'Keluar' : isPreview ? 'Keluar pratinjau' : 'Keluar dari akun'}
          </button>
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3 md:hidden">
          <Link to="/" className="font-display text-lg font-semibold tracking-tight">
            Progres
          </Link>
          <span className="font-mono-label text-xs font-semibold text-[var(--text-secondary)]">
            {today} · WIB
          </span>
        </header>

        {isPreview ? (
          <div
            role="status"
            className="border-b border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs text-[var(--text-primary)] sm:px-8"
          >
            <span className="font-mono-label font-semibold">[PRATINJAU LOKAL]</span> Data disimpan
            sementara di browser ini karena <code className="font-mono-label">.env.local</code>{' '}
            Supabase belum diisi.{' '}
            <Link to="/pengaturan" className="font-semibold underline underline-offset-2">
              Lihat panduan koneksi
            </Link>
          </div>
        ) : null}

        <main
          id="konten-utama"
          tabIndex={-1}
          className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-28 sm:px-8 sm:pt-8 md:pb-12"
        >
          <Outlet />
        </main>

        <footer className="mx-auto hidden w-full max-w-5xl border-t border-[var(--border-subtle)] px-8 py-4 text-xs text-[var(--text-secondary)] md:flex md:items-center md:justify-between">
          <span className="font-mono-label">Zona waktu kalender: Asia/Jakarta (WIB)</span>
          <span>
            {isPreview ? 'Mode penyimpanan: Pratinjau browser lokal' : 'Mode penyimpanan: Supabase'}
          </span>
        </footer>

        <nav
          aria-label="Navigasi utama seluler"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-overlay)] md:hidden"
        >
          <ul className="mx-auto grid max-w-xl grid-cols-5 gap-1">
            {navItems.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  aria-label={item.label}
                  className={({ isActive }) =>
                    `relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-[8px] px-1.5 py-1.5 text-xs transition-colors active:translate-y-px ${
                      isActive
                        ? 'bg-[var(--bg-focal)] font-semibold text-[var(--text-focal)]'
                        : 'border border-transparent font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className={isActive ? 'text-[var(--color-primary)]' : ''}>
                        {item.icon({})}
                      </span>
                      <span className="flex items-center gap-1">
                        <span>{item.mobileLabel ?? item.label}</span>
                        {item.badge ? (
                          <span
                            aria-label={item.badge.ariaLabel}
                            className={`font-mono-label inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold ${
                              item.badge.urgent
                                ? 'bg-[var(--color-primary)] text-[var(--color-primary-ink)]'
                                : isActive
                                  ? 'bg-white/20 text-[var(--text-focal)]'
                                  : 'bg-[var(--bg-focal)] text-[var(--text-focal)]'
                            }`}
                          >
                            {item.badge.count}
                          </span>
                        ) : null}
                      </span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  )
}

function SidebarLink({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const collapsedLabel = item.badge ? `${item.label} (${item.badge.ariaLabel})` : item.label

  return (
    <NavLink
      to={item.to}
      end={item.end}
      aria-label={collapsed ? collapsedLabel : undefined}
      title={collapsed ? collapsedLabel : undefined}
      className={({ isActive }) =>
        `relative flex min-h-11 items-center rounded-[8px] border px-3 py-2 text-sm transition-colors active:translate-y-px ${
          collapsed ? 'justify-center' : 'gap-3'
        } ${
          isActive
            ? 'border-[var(--bg-focal)] bg-[var(--bg-focal)] font-semibold text-[var(--text-focal)]'
            : 'border-transparent text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span className={`shrink-0 ${isActive ? 'text-[var(--color-primary)]' : ''}`}>
            {item.icon({})}
          </span>
          {!collapsed ? <span className="truncate">{item.label}</span> : null}
          {!collapsed && item.badge ? (
            <span
              aria-label={item.badge.ariaLabel}
              className={`font-mono-label ml-auto inline-flex min-w-6 shrink-0 items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                item.badge.urgent
                  ? 'bg-[var(--color-primary)] text-[var(--color-primary-ink)]'
                  : isActive
                    ? 'bg-white/20 text-[var(--text-focal)]'
                    : 'bg-[var(--bg-focal)] text-[var(--text-focal)]'
              }`}
            >
              {item.badge.count}
            </span>
          ) : !collapsed && isActive ? (
            <span
              aria-hidden="true"
              className="ml-auto h-2 w-2 shrink-0 rounded-full bg-[var(--color-primary)]"
            />
          ) : null}
          {collapsed && item.badge ? (
            <span
              aria-hidden="true"
              className="font-mono-label absolute top-1 right-1 inline-flex min-w-4 items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[10px] leading-tight font-semibold text-[var(--color-primary-ink)]"
            >
              {item.badge.count}
            </span>
          ) : null}
        </>
      )}
    </NavLink>
  )
}
