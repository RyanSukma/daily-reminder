-- Progres: task harian tetap (kebiasaan berulang) dan riwayat centang per tanggal WIB.
-- Jalankan di Supabase Dashboard -> SQL Editor setelah 0001_init.sql.

create table if not exists public.daily_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  area_id uuid references public.areas on delete set null,
  days_of_week int[] not null default '{1,2,3,4,5,6,7}'
    check (cardinality(days_of_week) between 1 and 7 and days_of_week <@ array[1,2,3,4,5,6,7]),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_task_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  daily_task_id uuid not null references public.daily_tasks on delete cascade,
  completed_on date not null,
  created_at timestamptz not null default now(),
  unique (daily_task_id, completed_on)
);

create index if not exists daily_tasks_user_idx on public.daily_tasks (user_id, created_at);
create index if not exists daily_task_logs_user_date_idx on public.daily_task_logs (user_id, completed_on);
create index if not exists daily_task_logs_task_idx on public.daily_task_logs (daily_task_id, completed_on);

drop trigger if exists daily_tasks_touch on public.daily_tasks;
create trigger daily_tasks_touch before update on public.daily_tasks
  for each row execute function public.touch_updated_at();

alter table public.daily_tasks enable row level security;
alter table public.daily_task_logs enable row level security;

drop policy if exists "own daily tasks" on public.daily_tasks;
create policy "own daily tasks" on public.daily_tasks for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own daily task logs" on public.daily_task_logs;
create policy "own daily task logs" on public.daily_task_logs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
