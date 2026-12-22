import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, todayWib } from './lib/dates'

// Ensure deterministic local preview mode in jsdom tests even when .env.local is present.
vi.mock('./lib/supabase', () => ({
  isSupabaseConfigured: false,
  supabase: {},
}))

import App from './App'

describe('App end-to-end interactive flow (Phases 1 to 5)', () => {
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

    // 4b. Daily recurring task CRUD, check-off, and streak on Hari Ini
    fireEvent.click(screen.getByRole('button', { name: 'Tambah task harian pertama' }))
    const dailyDialog = screen.getByRole('dialog')
    fireEvent.change(within(dailyDialog).getByLabelText(/Judul task harian/i), {
      target: { value: 'Olahraga 30 menit' },
    })
    fireEvent.click(within(dailyDialog).getByRole('button', { name: 'Simpan task harian' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByText('Olahraga 30 menit')).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', { name: 'Tandai task harian "Olahraga 30 menit" selesai hari ini' }),
    )
    expect(await screen.findByText('Streak 1 hari')).toBeInTheDocument()
    expect(screen.getByText('Task harian tetap (1/1 selesai hari ini)')).toBeInTheDocument()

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

    // 10. Phase 3: Create a Goal under Kuliah, link 2 tasks, complete 1 -> verify 50% progress
    fireEvent.click(within(desktopNav).getByRole('link', { name: 'Goal' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Goal per area hidup' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Tambah goal pertama' }))
    const goalDialog = screen.getByRole('dialog')
    fireEvent.change(within(goalDialog).getByLabelText(/Judul goal/i), {
      target: { value: 'Kuasai Algoritma dan Struktur Data' },
    })
    const areaSelectInGoal = within(goalDialog).getByLabelText(/Area hidup/i)
    const kuliahOption = Array.from(areaSelectInGoal.querySelectorAll('option')).find(
      (opt) => opt.textContent === 'Kuliah',
    )
    fireEvent.change(areaSelectInGoal, { target: { value: kuliahOption?.value ?? '' } })
    fireEvent.click(within(goalDialog).getByRole('button', { name: 'Simpan goal' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    // Open Goal Detail page
    fireEvent.click(screen.getByRole('link', { name: 'Detail & task' }))
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Kuasai Algoritma dan Struktur Data',
      }),
    ).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')

    // Add 2 tasks directly under this goal
    for (const taskTitle of ['Implementasi Binary Search Tree', 'Latihan Graph BFS dan DFS']) {
      fireEvent.click(screen.getByRole('button', { name: 'Tambah task untuk goal ini' }))
      const tDialog = screen.getByRole('dialog')
      fireEvent.change(within(tDialog).getByLabelText(/Judul task/i), {
        target: { value: taskTitle },
      })
      fireEvent.click(within(tDialog).getByRole('button', { name: 'Simpan task' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    }

    // Complete 1 of the 2 tasks -> verify automatic 50% progress
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Tandai "Implementasi Binary Search Tree" selesai',
      }),
    )
    await waitFor(() => {
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50')
    })
    expect(screen.getByText('1 DARI 2 TASK SELESAI')).toBeInTheDocument()

    // Jump to /task?goal=... via "Buka di Semua Task atau Kanban"
    fireEvent.click(screen.getByRole('link', { name: 'Buka di Semua Task atau Kanban' }))
    expect(window.location.search).toContain('goal=')
    expect(await screen.findByText('Latihan Graph BFS dan DFS')).toBeInTheDocument()

    // 11. Phase 4: Fill Weekly Review & inspect Monthly Evaluation charts and unachieved goals
    fireEvent.click(within(desktopNav).getByRole('link', { name: 'Review' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Review & evaluasi' }),
    ).toBeInTheDocument()

    // Navigate to previous week and back to current week
    fireEvent.click(screen.getByRole('button', { name: 'Minggu sebelumnya' }))
    fireEvent.click(screen.getByRole('button', { name: 'Minggu ini' }))

    fireEvent.click(screen.getByRole('button', { name: '4 · Baik' }))
    fireEvent.change(screen.getByLabelText(/Progress \(apa yang berhasil/i), {
      target: { value: 'Menyelesaikan laporan Basis Data dan BST tepat waktu.' },
    })
    fireEvent.change(screen.getByLabelText(/Regress \(apa yang mundur/i), {
      target: { value: 'Latihan Graph BFS masih tertunda.' },
    })
    fireEvent.change(screen.getByLabelText(/Rencana minggu depan/i), {
      target: { value: 'Selesaikan modul Graph hari Selasa pagi.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Simpan review mingguan' }))
    expect(await screen.findByText('Sudah tercatat')).toBeInTheDocument()
    expect(await screen.findByText('Konsistensi task harian tetap')).toBeInTheDocument()
    expect(screen.getByText('Olahraga 30 menit')).toBeInTheDocument()
    expect(screen.getByText('100%')).toBeInTheDocument()

    // Switch to Monthly Evaluation tab
    fireEvent.click(screen.getByRole('tab', { name: 'Evaluasi Bulanan' }))
    expect(window.location.search).toContain('tab=bulanan')
    expect(await screen.findByText('4.0/5')).toBeInTheDocument()
    expect(screen.getByText(/Konsistensi task harian tetap/i)).toBeInTheDocument()
    expect(
      screen.getByText('Menyelesaikan laporan Basis Data dan BST tepat waktu.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Kuasai Algoritma dan Struktur Data' }),
    ).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/Pencapaian utama bulan ini/i), {
      target: { value: 'Fondasi struktur data pohon selesai.' },
    })
    fireEvent.change(screen.getByLabelText(/Apa yang masih kurang atau belum tercapai/i), {
      target: { value: 'Algoritma graf belum tuntas 100%.' },
    })
    fireEvent.change(screen.getByLabelText(/Fokus utama bulan depan/i), {
      target: { value: 'Tuntaskan seluruh latihan graf dan persiapan UAS.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Simpan evaluasi bulanan' }))
    expect(await screen.findByText('Sudah tercatat')).toBeInTheDocument()

    // 11. Navigate to Pengaturan, test Area CRUD & reordering, dark mode, then sign out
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

    fireEvent.click(screen.getByRole('button', { name: 'Tambah area' }))
    const areaDialog = screen.getByRole('dialog')
    fireEvent.change(within(areaDialog).getByLabelText(/Nama area/i), {
      target: { value: 'Organisasi Kampus' },
    })
    fireEvent.click(within(areaDialog).getByRole('button', { name: 'Simpan area' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByText('Organisasi Kampus')).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', { name: 'Naikkan urutan area Organisasi Kampus' }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Hapus area Organisasi Kampus' }))
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Ya, hapus area' }),
    )
    await waitFor(() => {
      expect(screen.queryByText('Organisasi Kampus')).not.toBeInTheDocument()
    })

    // Phase 5: Toggle daily email reminder switch on SettingsPage
    const reminderSwitch = await screen.findByRole('switch', {
      name: 'Kirim email pengingat setiap pagi pukul 07.00 WIB',
    })
    expect(reminderSwitch).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(reminderSwitch)
    await waitFor(() => {
      expect(reminderSwitch).toHaveAttribute('aria-checked', 'false')
    })
    fireEvent.click(reminderSwitch)
    await waitFor(() => {
      expect(reminderSwitch).toHaveAttribute('aria-checked', 'true')
    })

    fireEvent.click(screen.getByRole('button', { name: /^Gelap\b/ }))
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')

    const mobileNav = screen.getByRole('navigation', { name: 'Navigasi utama seluler' })
    fireEvent.click(within(mobileNav).getByRole('link', { name: 'Hari Ini' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fokus hari ini' }),
    ).toBeInTheDocument()

    // Edit and delete daily recurring task on Hari Ini
    fireEvent.click(screen.getByRole('button', { name: 'Ubah task harian Olahraga 30 menit' }))
    const editDailyDialog = screen.getByRole('dialog')
    fireEvent.change(within(editDailyDialog).getByLabelText(/Judul task harian/i), {
      target: { value: 'Lari pagi 30 menit' },
    })
    fireEvent.click(within(editDailyDialog).getByRole('button', { name: 'Simpan perubahan' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByText('Lari pagi 30 menit')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Hapus task harian Lari pagi 30 menit' }))
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Ya, hapus task harian' }),
    )
    await waitFor(() => {
      expect(screen.queryByText('Lari pagi 30 menit')).not.toBeInTheDocument()
    })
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
