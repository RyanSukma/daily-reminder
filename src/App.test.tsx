import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, todayWib } from './lib/dates'

// Ensure deterministic local preview mode in jsdom tests even when .env.local is present.
vi.mock('./lib/supabase', () => ({
  isSupabaseConfigured: false,
  supabase: {},
}))

import App from './App'

describe('App end-to-end interactive flow (Phases 1 & 2)', () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    window.history.pushState({}, '', '/masuk')
    consoleErrorSpy = vi.spyOn(console, 'error')
  })

  afterEach(() => {
    expect(consoleErrorSpy).not.toHaveBeenCalled()
    consoleErrorSpy.mockRestore()
    cleanup()
  })

  it('exercises auth, theme switching, sidebar collapse, task CRUD, reminder banner, URL filters/sort, Kanban moves, areas, and sign out', async () => {
    render(<App />)

    // 1. Auth screen theme buttons
    const lightBtn = screen.getByRole('button', { name: 'Terang' })
    const darkBtn = screen.getByRole('button', { name: 'Gelap' })
    const sysBtn = screen.getByRole('button', { name: 'Sistem' })

    fireEvent.click(darkBtn)
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(darkBtn).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(lightBtn)
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(lightBtn).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(sysBtn)
    expect(document.documentElement.getAttribute('data-theme')).toBeNull()

    // 2. Auth empty form validation & /masuk <-> /daftar links
    fireEvent.click(screen.getByRole('button', { name: 'Masuk ke Progres' }))
    expect(await screen.findByText('Alamat email wajib diisi.')).toBeInTheDocument()
    expect(screen.getByText('Kata sandi minimal 6 karakter.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Daftar akun baru' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Buat akun Progres' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Masuk dengan email' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Masuk ke Progres' }),
    ).toBeInTheDocument()

    // 3. Enter local preview -> Today empty state & sidebar collapse
    fireEvent.click(
      screen.getByRole('button', { name: 'Buka mode pratinjau lokal (browser ini)' }),
    )
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fokus hari ini' }),
    ).toBeInTheDocument()

    const collapseBtn = screen.getByRole('button', { name: 'Ciutkan bilah navigasi' })
    fireEvent.click(collapseBtn)
    const expandBtn = screen.getByRole('button', { name: 'Perluas bilah navigasi' })
    expect(expandBtn).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(expandBtn)

    // 4. Open create dialog and close with Escape
    fireEvent.click(screen.getByRole('button', { name: 'Tambah task' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    // 5. Create two tasks: one due today (High) and one overdue (Low)
    const today = todayWib()
    const yesterday = addDays(today, -1)

    fireEvent.click(screen.getByRole('button', { name: 'Tambah task pertama' }))
    let dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText(/Judul task/i), {
      target: { value: 'Selesaikan laporan praktikum Basis Data' },
    })
    fireEvent.change(within(dialog).getByLabelText(/Deskripsi/i), {
      target: { value: 'Bab normalisasi dan ERD' },
    })
    fireEvent.change(within(dialog).getByLabelText(/Status/i), {
      target: { value: 'in_progress' },
    })
    fireEvent.change(within(dialog).getByLabelText(/Prioritas/i), {
      target: { value: 'high' },
    })
    fireEvent.change(within(dialog).getByLabelText(/Tanggal jatuh tempo/i), {
      target: { value: today },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Simpan task' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: 'Tambah task' }))
    dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText(/Judul task/i), {
      target: { value: 'Revisi makalah Metodologi' },
    })
    fireEvent.change(within(dialog).getByLabelText(/Prioritas/i), {
      target: { value: 'low' },
    })
    fireEvent.change(within(dialog).getByLabelText(/Tanggal jatuh tempo/i), {
      target: { value: yesterday },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Simpan task' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    // 6. Verify ReminderBanner appears on Today and click "Terlambat (1)" -> navigates to /task?due=overdue
    const reminderBanner = await screen.findByLabelText('Pengingat tenggat waktu')
    expect(
      within(reminderBanner).getByRole('link', { name: 'Jatuh tempo hari ini (1)' }),
    ).toBeInTheDocument()

    // Nav badge on Semua Task reflects 1 overdue task
    const desktopNav = screen.getByRole('navigation', { name: 'Navigasi utama' })
    expect(within(desktopNav).getByLabelText('1 task terlambat')).toHaveTextContent('1')

    fireEvent.click(within(reminderBanner).getByRole('link', { name: 'Terlambat (1)' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Semua task' }),
    ).toBeInTheDocument()
    expect(window.location.search).toContain('due=overdue')
    expect(screen.getByText('Revisi makalah Metodologi')).toBeInTheDocument()
    expect(
      screen.queryByText('Selesaikan laporan praktikum Basis Data'),
    ).not.toBeInTheDocument()

    // 7. Reset filters, test search (including filtered-empty state) and sort selector
    fireEvent.click(screen.getByRole('button', { name: 'Reset filter' }))
    expect(window.location.search).toBe('')
    expect(
      await screen.findByText('Selesaikan laporan praktikum Basis Data'),
    ).toBeInTheDocument()

    const searchInput = screen.getByLabelText('CARI JUDUL ATAU DESKRIPSI')
    fireEvent.change(searchInput, { target: { value: 'tidak-ada-kata-ini' } })
    expect(await screen.findByText('Tidak ada task yang sesuai filter')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reset semua filter' }))

    const sortSelect = screen.getByLabelText('URUTKAN DAFTAR')
    fireEvent.change(sortSelect, { target: { value: 'priority' } })
    expect(window.location.search).toContain('sort=priority')

    // 8. Switch to Kanban view (?view=kanban) and move task via accessible "Pindah ke ..." button
    fireEvent.click(screen.getByRole('button', { name: 'Kanban' }))
    expect(window.location.search).toContain('view=kanban')

    const todoCol = screen.getByRole('region', { name: 'To Do' })
    expect(within(todoCol).getByText('Revisi makalah Metodologi')).toBeInTheDocument()

    fireEvent.click(
      within(todoCol).getByRole('button', {
        name: 'Pindah task Revisi makalah Metodologi ke In Progress',
      }),
    )
    const inProgressCol = screen.getByRole('region', { name: 'In Progress' })
    await waitFor(() => {
      expect(within(inProgressCol).getByText('Revisi makalah Metodologi')).toBeInTheDocument()
    })

    // 9. Switch back to Daftar view, complete one task, edit and delete the remaining task
    fireEvent.click(screen.getByRole('button', { name: 'Daftar' }))
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Tandai "Selesaikan laporan praktikum Basis Data" selesai',
      }),
    )
    expect(await screen.findByText('Selesai (1)')).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', { name: 'Ubah task Revisi makalah Metodologi' }),
    )
    const editDialog = screen.getByRole('dialog')
    fireEvent.change(within(editDialog).getByLabelText(/Judul task/i), {
      target: { value: 'Revisi final makalah Metodologi' },
    })
    fireEvent.click(within(editDialog).getByRole('button', { name: 'Simpan perubahan' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByText('Revisi final makalah Metodologi')).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', { name: 'Hapus task Revisi final makalah Metodologi' }),
    )
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Ya, hapus task' }),
    )
    await waitFor(() => {
      expect(screen.queryByText('Revisi final makalah Metodologi')).not.toBeInTheDocument()
    })

    // 10. Navigate to Pengaturan, verify 6 areas & dark mode, then sign out
    fireEvent.click(within(desktopNav).getByRole('link', { name: 'Pengaturan' }))
    for (const areaName of [
      'Kuliah',
      'Kesehatan',
      'Keuangan',
      'Karier',
      'Relasi',
      'Pengembangan Diri',
    ]) {
      expect(await screen.findByText(areaName)).toBeInTheDocument()
    }

    fireEvent.click(screen.getByRole('button', { name: /^Gelap\b/ }))
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')

    const mobileNav = screen.getByRole('navigation', { name: 'Navigasi utama seluler' })
    fireEvent.click(within(mobileNav).getByRole('link', { name: 'Hari Ini' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fokus hari ini' }),
    ).toBeInTheDocument()
    fireEvent.click(within(mobileNav).getByRole('link', { name: 'Pengaturan' }))

    fireEvent.click(
      within(screen.getByRole('main')).getByRole('button', {
        name: 'Keluar dari pratinjau lokal',
      }),
    )
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Masuk ke Progres' }),
    ).toBeInTheDocument()
  })
})
