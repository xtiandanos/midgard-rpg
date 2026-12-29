-- Midgard Chronicles — Supabase schema (Phase S2)
-- Paste this whole file into: Supabase Dashboard → SQL Editor → Run

-- profile row per account (display name for leaderboards)
create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now()
);

-- auto-create a profile when a user registers
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', new.email));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- cloud save slots (data = the full Character blob)
create table if not exists heroes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  slot int not null default 1,
  name text not null,
  class_id text not null,
  base_lv int not null default 1,
  job_lv int not null default 0,
  job_id text not null default 'novice',
  data jsonb not null,
  updated_at timestamptz not null default now(),
  unique (user_id, slot)
);
create index heroes_user_idx on heroes (user_id);

-- RLS: an account can only touch its own rows
alter table profiles enable row level security;
alter table heroes enable row level security;

create policy "read own profile" on profiles for select using (auth.uid() = id);
create policy "update own profile" on profiles for update using (auth.uid() = id);
create policy "own heroes all" on heroes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
