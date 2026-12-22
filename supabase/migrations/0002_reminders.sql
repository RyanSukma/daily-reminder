-- Progres Fase 5: pengaturan pengingat email per pengguna.
-- Jalankan di Supabase Dashboard -> SQL Editor setelah 0001_init.sql.

create table if not exists public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  email_reminder boolean not null default true,
  timezone text not null default 'Asia/Jakarta',
  last_reminder_sent_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists user_settings_touch on public.user_settings;
create trigger user_settings_touch before update on public.user_settings
  for each row execute function public.touch_updated_at();

alter table public.user_settings enable row level security;

drop policy if exists "own user settings" on public.user_settings;
create policy "own user settings" on public.user_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Isi baris pengaturan bawaan untuk akun yang sudah terdaftar sebelumnya.
insert into public.user_settings (user_id)
select id from auth.users
on conflict (user_id) do nothing;

-- Buat baris user_settings otomatis setiap ada pengguna baru mendaftar.
create or replace function public.seed_default_user_settings() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.user_settings (user_id, email_reminder, timezone)
  values (new.id, true, 'Asia/Jakarta')
  on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created_settings on auth.users;
create trigger on_auth_user_created_settings after insert on auth.users
  for each row execute function public.seed_default_user_settings();
