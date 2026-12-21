-- MacroLog database setup. Run in Supabase SQL Editor for a new project.
-- The schema exposes only per-user rows through authenticated RLS policies.
-- Re-running this file does not erase existing journal data.
begin;

create table if not exists public.macrolog_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  entry_date date not null default current_date,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  calories integer not null check (calories between 0 and 100000),
  protein_g numeric(8,1) not null check (protein_g between 0 and 10000),
  category text not null default 'Other' check (category in ('Breakfast','Lunch','Dinner','Snack','Other')),
  notes text not null default '' check (char_length(notes) <= 2000),
  photo text not null default 'generic' check (photo in ('oats','eggs','chicken','generic')),
  created_at timestamptz not null default now()
);

create table if not exists public.macrolog_saved_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  calories integer not null check (calories between 0 and 100000),
  protein_g numeric(8,1) not null check (protein_g between 0 and 10000),
  category text not null default 'Other' check (category in ('Breakfast','Lunch','Dinner','Snack','Other')),
  notes text not null default '' check (char_length(notes) <= 2000),
  photo text not null default 'generic' check (photo in ('oats','eggs','chicken','generic')),
  created_at timestamptz not null default now()
);

create index if not exists macrolog_entries_user_date_idx
  on public.macrolog_entries(user_id, entry_date desc, created_at desc);
create index if not exists macrolog_saved_meals_user_created_idx
  on public.macrolog_saved_meals(user_id, created_at desc);

alter table public.macrolog_entries enable row level security;
alter table public.macrolog_saved_meals enable row level security;

-- Deny anonymous API access, and allow only the necessary operations to signed-in users.
revoke all on table public.macrolog_entries from public, anon, authenticated;
revoke all on table public.macrolog_saved_meals from public, anon, authenticated;
grant select, insert, update, delete on table public.macrolog_entries to authenticated;
grant select, insert, update, delete on table public.macrolog_saved_meals to authenticated;

-- Explicit operation-specific rules protect both reads and writes.
drop policy if exists macrolog_entries_select_own on public.macrolog_entries;
create policy macrolog_entries_select_own on public.macrolog_entries
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists macrolog_entries_insert_own on public.macrolog_entries;
create policy macrolog_entries_insert_own on public.macrolog_entries
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists macrolog_entries_update_own on public.macrolog_entries;
create policy macrolog_entries_update_own on public.macrolog_entries
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists macrolog_entries_delete_own on public.macrolog_entries;
create policy macrolog_entries_delete_own on public.macrolog_entries
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists macrolog_meals_select_own on public.macrolog_saved_meals;
create policy macrolog_meals_select_own on public.macrolog_saved_meals
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists macrolog_meals_insert_own on public.macrolog_saved_meals;
create policy macrolog_meals_insert_own on public.macrolog_saved_meals
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists macrolog_meals_update_own on public.macrolog_saved_meals;
create policy macrolog_meals_update_own on public.macrolog_saved_meals
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists macrolog_meals_delete_own on public.macrolog_saved_meals;
create policy macrolog_meals_delete_own on public.macrolog_saved_meals
  for delete to authenticated using ((select auth.uid()) = user_id);

commit;
