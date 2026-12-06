-- FoxTrack Offline-First Cloud Sync Table
-- Run this script once in Supabase SQL Editor.

create table if not exists public.foxtrack_records (
  user_id uuid not null references auth.users(id) on delete cascade,
  table_name text not null,
  record_id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at bigint not null,
  deleted_at bigint,
  primary key (user_id, table_name, record_id)
);

create index if not exists idx_foxtrack_records_user_updated
  on public.foxtrack_records (user_id, updated_at);

alter table public.foxtrack_records enable row level security;

grant select, insert, update, delete
  on table public.foxtrack_records
  to authenticated;

drop policy if exists "Users manage own foxtrack records" on public.foxtrack_records;

create policy "Users manage own foxtrack records"
  on public.foxtrack_records
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
