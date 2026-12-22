# Progres: Spesifikasi

Task tracker personal untuk meningkatkan produktivitas. Task dihubungkan ke goal per area hidup, lalu dievaluasi lewat review mingguan dan evaluasi bulanan, sehingga terlihat apa yang sudah dan belum tercapai.

## Keputusan

| Topik | Keputusan |
|---|---|
| Pengguna | Personal, 1 orang |
| Platform | Web app responsif (laptop + HP) |
| Backend | Supabase cloud: Postgres + Auth email/password, RLS per user |
| Frontend | React + Vite + TypeScript + Tailwind CSS v4 |
| Bahasa UI | Bahasa Indonesia |
| Tema | Light + dark, ikut setting sistem |
| Navigasi | Sidebar di laptop (>= 768px), navigasi bawah di HP |
| Zona waktu | Asia/Jakarta (WIB), minggu dimulai Senin |
| Hosting | Vercel |

## Fitur

- **Task:** judul, deskripsi, status (To Do / In Progress / Done), prioritas (Low / Medium / High), deadline, area, goal.
- **Task harian tetap:** kebiasaan berulang dengan jadwal hari tertentu (misalnya setiap hari atau Senin sampai Jumat), area opsional, riwayat centang harian per tanggal WIB, dan perhitungan streak.
- **Tampilan task:** List (sort + filter + pencarian) dan Kanban (drag & drop + tombol pindah).
- **Area hidup:** 6 default (Kuliah, Kesehatan, Keuangan, Karier, Relasi, Pengembangan Diri), bisa diubah.
- **Goal:** judul, area, deskripsi, target tanggal, status (aktif / tercapai / dibatalkan). Progress = % task terkait yang selesai.
- **Review mingguan:** statistik otomatis + Progress, Regress, Rencana minggu depan, skor 1 sampai 5.
- **Evaluasi bulanan:** rangkuman review mingguan, grafik skor, statistik per area, progress goal, goal belum tercapai, form refleksi (pencapaian, yang kurang, fokus bulan depan).
- **Pengingat in-app:** task terlambat, jatuh tempo hari ini dan besok, review minggu lalu dan evaluasi bulan lalu yang belum diisi.
- **Email harian (fase 5):** 07.00 WIB via Supabase Edge Function + pg_cron + Resend.

## Metrik

| Metrik | Rumus |
|---|---|
| Selesai dalam periode | `completed_at` di dalam rentang |
| Tepat waktu / terlambat | `completed_at` (tanggal WIB) <= `due_date` / > `due_date` |
| Overdue | status bukan done dan `due_date` < hari ini |
| Progress goal | task done / semua task goal (0 task = 0%) |
| Konsistensi harian | jadwal task harian tercentang / total jadwal aktif pada periode |

## Fase

1. Setup, login, CRUD task
2. List/Kanban, filter, pencarian, pengingat in-app
3. Area dan goal
4. Review mingguan dan evaluasi bulanan
5. Email harian dan deploy

## Aturan kode

- TypeScript strict, komponen kecil, logika tanggal dan metrik di `src/lib` sebagai fungsi murni yang dites dengan Vitest.
- Data diakses lewat hook TanStack Query di `src/hooks`.
- Rahasia hanya di `.env.local` (tidak di-commit).
- UI mengikuti `DESIGN.md` dan aturan antislop.
