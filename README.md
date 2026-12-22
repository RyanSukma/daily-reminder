# Progres

Aplikasi web produktivitas dan refleksi diri personal untuk mengelola task harian/kuliah, menghubungkannya ke Goal per Area Hidup, serta menjalankan review mingguan dan evaluasi bulanan dalam zona waktu Asia/Jakarta (WIB).

## Menjalankan Secara Lokal

1. Pasang dependensi:
   ```bash
   npm install
   ```
2. Salin `.env.example` menjadi `.env.local`, lalu isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` dari dashboard Supabase (**Settings -> Data API** dan **Settings -> API Keys**):
   ```bash
   cp .env.example .env.local
   ```
3. Jalankan migrasi SQL secara berurutan di **Supabase Dashboard -> SQL Editor**:
   - `supabase/migrations/0001_init.sql` (skema inti, RLS per pengguna, trigger `completed_at`, dan 6 area hidup bawaan)
   - `supabase/migrations/0002_reminders.sql` (tabel `user_settings` untuk pengingat email harian)
   - `supabase/migrations/0004_daily_tasks.sql` (tabel `daily_tasks` dan `daily_task_logs` untuk task harian tetap dan streak)
4. Jalankan server pengembangan:
   ```bash
   npm run dev -- --host
   ```

## Mengaktifkan Email Pengingat Harian (07.00 WIB)

1. Buat akun di https://resend.com dan buat API key baru.
2. Deploy Edge Function `daily-reminder` dari folder project menggunakan Supabase CLI (atau lewat menu **Edge Functions** di dashboard Supabase dengan menempel isi `supabase/functions/daily-reminder/index.ts`):
   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref-supabase-kamu>
   npx supabase functions deploy daily-reminder --no-verify-jwt
   ```
   Catatan: `--no-verify-jwt` diperlukan agar `pg_cron` dapat memanggil endpoint memakai header `x-cron-secret`, sedangkan pemanggilan uji mandiri dari browser tetap memverifikasi JWT pengguna secara eksplisit di dalam kode fungsi.
3. Atur secrets untuk Edge Function (lewat CLI atau **Supabase Dashboard -> Edge Functions -> Secrets**):
   ```bash
   npx supabase secrets set \
     RESEND_API_KEY=re_xxxxxxxxx \
     RESEND_FROM_EMAIL="Progres <onboarding@resend.dev>" \
     APP_URL="https://nama-aplikasi-kamu.vercel.app" \
     CRON_SECRET="ganti-dengan-string-acak-panjang"
   ```
   Catatan Resend: pengirim `onboarding@resend.dev` bisa langsung mengirim ke alamat email pemilik akun Resend sendiri tanpa domain kustom. Jika memiliki domain sendiri, verifikasi domain di Resend lalu ganti `RESEND_FROM_EMAIL`.
4. Uji langsung dari halaman **Pengaturan -> Pengingat email harian -> Kirim email uji sekarang**.
5. Untuk menjadwalkan pengiriman otomatis setiap pukul **07.00 WIB** (`0 0 * * *` UTC), simpan URL project dan `CRON_SECRET` di Supabase Vault lalu jalankan `supabase/migrations/0003_cron_schedule.sql` di SQL Editor.

## Deploy ke Vercel

1. Push repositori ini ke GitHub:
   ```bash
   git remote add origin https://github.com/<username>/<repo>.git
   git push -u origin main
   ```
2. Buka https://vercel.com -> **Add New -> Project**, lalu impor repositori tersebut.
3. Pada bagian **Environment Variables** di Vercel, tambahkan:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Klik **Deploy**. File `vercel.json` sudah mengatur rewrite SPA ke `/index.html`.
5. Setelah mendapatkan URL Vercel (misalnya `https://progres-kamu.vercel.app`), buka **Supabase Dashboard -> Authentication -> URL Configuration**:
   - Isi **Site URL** dengan URL Vercel tersebut.
   - Tambahkan `https://progres-kamu.vercel.app/**` pada **Redirect URLs**.

## Perintah Pemeriksaan Kualitas

```bash
npm run lint
npm test
npm run build
```
