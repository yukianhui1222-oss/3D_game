-- Run this once in your Supabase Dashboard -> SQL Editor

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null default 'Driver',
  favorite_car text not null default 'Porsche 911 GT3 RS',
  credits integer not null default 7500,
  stars integer not null default 0,
  wins integer not null default 0,
  peak_kmh integer not null default 0,
  best_drift integer not null default 0,
  career_data jsonb,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Global Fastest Lap Leaderboard per Circuit (Top 10)
create table if not exists public.track_records (
  id bigint generated always as identity primary key,
  track_id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  driver_name text not null default 'Driver',
  car_name text not null default 'Mercedes-AMG W17',
  lap_time_ms integer not null check (lap_time_ms > 5000 and lap_time_ms < 3600000),
  updated_at timestamptz not null default now(),
  unique (track_id, user_id)
);

create index if not exists idx_track_records_track_time
  on public.track_records (track_id, lap_time_ms asc);

alter table public.track_records enable row level security;

grant select on public.track_records to anon, authenticated;
grant insert, update on public.track_records to authenticated;

drop policy if exists "track_records_select_all" on public.track_records;
create policy "track_records_select_all"
  on public.track_records
  for select
  to anon, authenticated
  using (true);

drop policy if exists "track_records_insert_own" on public.track_records;
create policy "track_records_insert_own"
  on public.track_records
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "track_records_update_own" on public.track_records;
create policy "track_records_update_own"
  on public.track_records
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
