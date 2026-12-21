-- ThoughtOS Supabase Schema (Free Tier + Strict Row-Level Security)
-- Run this once inside your Supabase Dashboard -> SQL Editor -> New query.

create table if not exists public.thoughts (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists thoughts_user_created_idx
  on public.thoughts (user_id, created_at desc);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  onboarded boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.gamification_stats (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

-- Enable Row-Level Security on every table so users can ONLY access their own data
alter table public.thoughts enable row level security;
alter table public.user_preferences enable row level security;
alter table public.gamification_stats enable row level security;

-- Thoughts policies
drop policy if exists "thoughts_select_own" on public.thoughts;
create policy "thoughts_select_own" on public.thoughts
  for select using (auth.uid() = user_id);

drop policy if exists "thoughts_insert_own" on public.thoughts;
create policy "thoughts_insert_own" on public.thoughts
  for insert with check (auth.uid() = user_id);

drop policy if exists "thoughts_update_own" on public.thoughts;
create policy "thoughts_update_own" on public.thoughts
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "thoughts_delete_own" on public.thoughts;
create policy "thoughts_delete_own" on public.thoughts
  for delete using (auth.uid() = user_id);

-- Preferences policies
drop policy if exists "prefs_select_own" on public.user_preferences;
create policy "prefs_select_own" on public.user_preferences
  for select using (auth.uid() = user_id);

drop policy if exists "prefs_insert_own" on public.user_preferences;
create policy "prefs_insert_own" on public.user_preferences
  for insert with check (auth.uid() = user_id);

drop policy if exists "prefs_update_own" on public.user_preferences;
create policy "prefs_update_own" on public.user_preferences
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "prefs_delete_own" on public.user_preferences;
create policy "prefs_delete_own" on public.user_preferences
  for delete using (auth.uid() = user_id);

-- Gamification stats policies
drop policy if exists "stats_select_own" on public.gamification_stats;
create policy "stats_select_own" on public.gamification_stats
  for select using (auth.uid() = user_id);

drop policy if exists "stats_insert_own" on public.gamification_stats;
create policy "stats_insert_own" on public.gamification_stats
  for insert with check (auth.uid() = user_id);

drop policy if exists "stats_update_own" on public.gamification_stats;
create policy "stats_update_own" on public.gamification_stats
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "stats_delete_own" on public.gamification_stats;
create policy "stats_delete_own" on public.gamification_stats
  for delete using (auth.uid() = user_id);

-- Grant table privileges to authenticated users (RLS still enforces per-user isolation)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.thoughts to authenticated;
grant select, insert, update, delete on public.user_preferences to authenticated;
grant select, insert, update, delete on public.gamification_stats to authenticated;
