-- Progres Fase 5: penjadwalan otomatis setiap hari pukul 07.00 WIB (00.00 UTC).
-- Sebelum menjalankan skrip ini:
-- 1. Deploy Edge Function `daily-reminder` dan atur secret `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `APP_URL`, serta `CRON_SECRET`.
-- 2. Ganti kedua nilai placeholder di blok vault.create_secret di bawah, lalu jalankan di SQL Editor Supabase.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Simpan URL project dan CRON_SECRET di Supabase Vault (jalankan sekali saja):
-- select vault.create_secret('https://YOUR_PROJECT_REF.supabase.co', 'progres_project_url');
-- select vault.create_secret('GANTI_DENGAN_CRON_SECRET_ACAK', 'progres_cron_secret');

select cron.unschedule('progres-daily-reminder')
where exists (
  select 1 from cron.job where jobname = 'progres-daily-reminder'
);

select cron.schedule(
  'progres-daily-reminder',
  '0 0 * * *', -- 00:00 UTC = 07:00 WIB setiap pagi
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'progres_project_url')
           || '/functions/v1/daily-reminder',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'progres_cron_secret')
    ),
    body := jsonb_build_object('source', 'pg_cron')
  );
  $$
);
