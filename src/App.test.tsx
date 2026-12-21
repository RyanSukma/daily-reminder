import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { todayWib } from './lib/dates'

describe('App end-to-end interactive flow (Phase 1)', () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    window.localStorage.clear()
    window.history.pushState({}, '', '/masuk')
    consoleErrorSpy = vi.spyOn(console, 'error')
  })

  afterEach(() => {
    expect(consoleErrorSpy).not.toHaveBeenCalled()
    consoleErrorSpy.mockRestore()
    cleanup()
  })

  it('exercises auth navigation, validation, theme switching, sidebar collapse, full task CRUD, areas, and sign out', async () => {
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

    // 2. Auth empty form validation
    fireEvent.click(screen.getByRole('button', { name: 'Masuk ke Progres' }))
    expect(await screen.findByText('Alamat email wajib diisi.')).toBeInTheDocument()
    expect(screen.getByText('Kata sandi minimal 6 karakter.')).toBeInTheDocument()

    // 3. Switch /masuk -> /daftar -> /masuk
    fireEvent.click(screen.getByRole('link', { name: 'Daftar akun baru' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Buat akun Progres' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Masuk dengan email' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Masuk ke Progres' }),
    ).toBeInTheDocument()

    // 4. Enter local preview -> Today empty state
    fireEvent.click(
      screen.getByRole('button', { name: 'Buka mode pratinjau lokal (browser ini)' }),
    )
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fokus hari ini' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Belum ada pekerjaan tercatat')).toBeInTheDocument()

    // 5. Sidebar collapse & expand
    const collapseBtn = screen.getByRole('button', { name: 'Ciutkan bilah navigasi' })
    expect(collapseBtn).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(collapseBtn)
    const expandBtn = screen.getByRole('button', { name: 'Perluas bilah navigasi' })
    expect(expandBtn).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(expandBtn)
    expect(
      screen.getByRole('button', { name: 'Ciutkan bilah navigasi' }),
    ).toHaveAttribute('aria-expanded', 'true')

    // 6. Open create dialog and close with Escape
    fireEvent.click(screen.getByRole('button', { name: 'Tambah task' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    // 7. Create a task due today
    const today = todayWib()
    fireEvent.click(screen.getByRole('button', { name: 'Tambah task pertama' }))
    const createDialog = screen.getByRole('dialog')
    fireEvent.change(within(createDialog).getByLabelText(/Judul task/i), {
      target: { value: 'Selesaikan laporan praktikum Basis Data' },
    })
    fireEvent.change(within(createDialog).getByLabelText(/Deskripsi/i), {
      target: { value: 'Bab normalisasi dan ERD' },
    })
    fireEvent.change(within(createDialog).getByLabelText(/Status/i), {
      target: { value: 'in_progress' },
    })
    fireEvent.change(within(createDialog).getByLabelText(/Prioritas/i), {
      target: { value: 'high' },
    })
    fireEvent.change(within(createDialog).getByLabelText(/Tanggal jatuh tempo/i), {
      target: { value: today },
    })
    fireEvent.click(within(createDialog).getByRole('button', { name: 'Simpan task' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(
      await screen.findByText('Selesaikan laporan praktikum Basis Data'),
    ).toBeInTheDocument()
    expect(screen.getByText('Bab normalisasi dan ERD')).toBeInTheDocument()

    // 8. Navigate to Semua Task (/task)
    const desktopNav = screen.getByRole('navigation', { name: 'Navigasi utama' })
    fireEvent.click(within(desktopNav).getByRole('link', { name: 'Semua Task' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Semua task' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Belum selesai (1)')).toBeInTheDocument()

    // 9. Toggle task completion via checkbox button
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Tandai "Selesaikan laporan praktikum Basis Data" selesai',
      }),
    )
    expect(await screen.findByText('Selesai (1)')).toBeInTheDocument()

    // 10. Edit task title & reopen via Edit dialog
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Ubah task Selesaikan laporan praktikum Basis Data',
      }),
    )
    const editDialog = screen.getByRole('dialog')
    fireEvent.change(within(editDialog).getByLabelText(/Judul task/i), {
      target: { value: 'Laporan akhir Basis Data' },
    })
    fireEvent.change(within(editDialog).getByLabelText(/Status/i), {
      target: { value: 'todo' },
    })
    fireEvent.click(within(editDialog).getByRole('button', { name: 'Simpan perubahan' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(await screen.findByText('Laporan akhir Basis Data')).toBeInTheDocument()

    // 11. Change status via inline <select>
    const statusSelect = screen.getByRole('combobox', {
      name: 'Ubah status untuk Laporan akhir Basis Data',
    })
    fireEvent.change(statusSelect, { target: { value: 'in_progress' } })
    await waitFor(() => {
      expect(statusSelect).toHaveValue('in_progress')
    })

    // 12. Delete confirmation cancel + confirm
    fireEvent.click(
      screen.getByRole('button', { name: 'Hapus task Laporan akhir Basis Data' }),
    )
    const deleteDialog = screen.getByRole('dialog')
    fireEvent.click(within(deleteDialog).getByRole('button', { name: 'Batal' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Laporan akhir Basis Data')).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', { name: 'Hapus task Laporan akhir Basis Data' }),
    )
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Ya, hapus task' }),
    )
    expect(await screen.findByText('Daftar task masih kosong')).toBeInTheDocument()

    // 13. Navigate to Pengaturan (/pengaturan), verify 6 areas & theme switch
    fireEvent.click(within(desktopNav).getByRole('link', { name: 'Pengaturan' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Pengaturan' }),
    ).toBeInTheDocument()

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
    expect(screen.getByText('AKTIF: GELAP')).toBeInTheDocument()

    // 14. Exercise mobile bottom navigation links
    const mobileNav = screen.getByRole('navigation', { name: 'Navigasi utama seluler' })
    fireEvent.click(within(mobileNav).getByRole('link', { name: 'Hari Ini' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fokus hari ini' }),
    ).toBeInTheDocument()
    fireEvent.click(within(mobileNav).getByRole('link', { name: 'Pengaturan' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Pengaturan' }),
    ).toBeInTheDocument()

    // 15. Sign out back to /masuk
    const mainRegion = screen.getByRole('main')
    fireEvent.click(
      within(mainRegion).getByRole('button', { name: 'Keluar dari pratinjau lokal' }),
    )
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Masuk ke Progres' }),
    ).toBeInTheDocument()
  })
})
