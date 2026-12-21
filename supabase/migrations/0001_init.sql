-- Progres: skema awal.
-- Jalankan sekali di Supabase Dashboard -> SQL Editor.

create type task_status as enum ('todo', 'in_progress', 'done');
create type task_priority as enum ('low', 'medium', 'high');
create type goal_status as enum ('active', 'achieved', 'cancelled');

create table public.areas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  color text not null default '#64748b',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  area_id uuid references public.areas on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  target_date date,
  status goal_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  status task_status not null default 'todo',
  priority task_priority not null default 'medium',
  due_date date,
  area_id uuid references public.areas on delete set null,
  goal_id uuid references public.goals on delete set null,
  position double precision not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  progress text,
  regress text,
  next_plan text,
  score int check (score between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, week_start)
);

create table public.monthly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  month date not null check (extract(day from month) = 1),
  achievements text,
  shortcomings text,
  next_focus text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, month)
);

create index tasks_user_status_idx on public.tasks (user_id, status);
create index tasks_user_due_idx on public.tasks (user_id, due_date);
create index tasks_goal_idx on public.tasks (goal_id);
create index goals_user_idx on public.goals (user_id);

-- updated_at otomatis
create function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger goals_touch before update on public.goals
  for each row execute function public.touch_updated_at();
create trigger weekly_reviews_touch before update on public.weekly_reviews
  for each row execute function public.touch_updated_at();
create trigger monthly_reviews_touch before update on public.monthly_reviews
  for each row execute function public.touch_updated_at();

-- completed_at diisi saat task masuk 'done', dikosongkan saat keluar dari 'done'
create function public.tasks_before_write() returns trigger
language plpgsql as $$
begin
  if new.status = 'done' then
    if tg_op = 'INSERT' or old.status <> 'done' then
      new.completed_at := now();
    end if;
  else
    new.completed_at := null;
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger tasks_before_write before insert or update on public.tasks
  for each row execute function public.tasks_before_write();

-- Row Level Security: setiap user hanya bisa mengakses barisnya sendiri
alter table public.areas enable row level security;
alter table public.goals enable row level security;
alter table public.tasks enable row level security;
alter table public.weekly_reviews enable row level security;
alter table public.monthly_reviews enable row level security;

create policy "own areas" on public.areas for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own goals" on public.goals for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own tasks" on public.tasks for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own weekly reviews" on public.weekly_reviews for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own monthly reviews" on public.monthly_reviews for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Area default untuk setiap user baru
create function public.seed_default_areas() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.areas (user_id, name, color, sort_order) values
    (new.id, 'Kuliah',            '#3b82f6', 1),
    (new.id, 'Kesehatan',         '#22c55e', 2),
    (new.id, 'Keuangan',          '#eab308', 3),
    (new.id, 'Karier',            '#a855f7', 4),
    (new.id, 'Relasi',            '#ec4899', 5),
    (new.id, 'Pengembangan Diri', '#f97316', 6);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.seed_default_areas();
