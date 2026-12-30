-- Identity, family space, invite bookkeeping, and child profile tables.
-- Forward-only migration. See specs/001-kindawn-mvp/data-model.md sections 2.1-2.6.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Trigger functions
-- ---------------------------------------------------------------------------

create or replace function public.set_profile_timestamps()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := coalesce(new.created_at, now());
    new.updated_at := coalesce(new.updated_at, new.created_at, now());
  else
    new.updated_at := now();
  end if;
  return new;
end;
$$;

create or replace function public.set_space_audit_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    if v_uid is not null then
      new.created_by := v_uid;
    end if;
    new.created_at := coalesce(new.created_at, now());
    new.updated_at := coalesce(new.updated_at, new.created_at, now());
  else
    new.updated_at := now();
  end if;
  return new;
end;
$$;

create or replace function public.set_audit_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    if v_uid is not null then
      new.created_by := v_uid;
      new.updated_by := v_uid;
    end if;
    new.created_at := coalesce(new.created_at, now());
    new.updated_at := coalesce(new.updated_at, new.created_at, now());
  else
    if v_uid is not null then
      new.updated_by := v_uid;
    end if;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

create or replace function public.enforce_immutable_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_column text;
  v_old jsonb := to_jsonb(old);
  v_new jsonb := to_jsonb(new);
begin
  foreach v_column in array tg_argv loop
    if (v_old -> v_column) is distinct from (v_new -> v_column) then
      raise exception using
        errcode = '22000',
        message = 'immutable_field_changed',
        detail = v_column;
    end if;
  end loop;
  return new;
end;
$$;

create or replace function public.validate_child_dates()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.birth_date is null then
    raise exception using errcode = '22007', message = 'invalid_birth_date';
  end if;

  -- One-day tolerance lets a device east of the server calendar save today's date.
  if new.birth_date > (current_date + 1) then
    raise exception using errcode = '22007', message = 'invalid_birth_date';
  end if;

  if new.due_date is not null
     and (new.due_date < new.birth_date - 21 or new.due_date > new.birth_date + 140) then
    raise exception using errcode = '22007', message = 'invalid_due_date';
  end if;

  if new.timezone is null
     or not exists (select 1 from pg_catalog.pg_timezone_names tz where tz.name = new.timezone) then
    raise exception using errcode = '22023', message = 'invalid_timezone';
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (display_name = btrim(display_name) and char_length(display_name) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_timestamps
before insert or update on public.profiles
for each row execute function public.set_profile_timestamps();

create table public.spaces (
  id uuid primary key,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 60),
  created_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_spaces_audit_fields
before insert or update on public.spaces
for each row execute function public.set_space_audit_fields();

create trigger trg_spaces_immutable_columns
before update on public.spaces
for each row execute function public.enforce_immutable_columns('created_by', 'created_at');

create table public.space_members (
  space_id uuid not null references public.spaces (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  role text not null check (role in ('owner', 'caregiver')),
  joined_at timestamptz not null default now(),
  primary key (space_id, user_id)
);

create unique index spaces_single_owner_idx
  on public.space_members (space_id)
  where role = 'owner';

create table public.space_invites (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces (id) on delete cascade,
  token_hash bytea not null unique,
  role text not null default 'caregiver' check (role in ('caregiver')),
  created_by uuid not null references public.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null check (
    expires_at > created_at
    and expires_at <= created_at + interval '24 hours'
  ),
  revoked_at timestamptz,
  redeemed_by uuid references public.profiles (user_id) on delete set null,
  redeemed_at timestamptz
);

create index space_invites_space_id_idx on public.space_invites (space_id);

create table public.invite_redemption_attempts (
  id bigserial primary key,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  attempted_at timestamptz not null default now(),
  outcome text not null check (outcome in ('success', 'invalid', 'expired', 'already_member', 'rate_limited'))
);

create index invite_redemption_attempts_user_time_idx
  on public.invite_redemption_attempts (user_id, attempted_at desc);

create table public.children (
  id uuid primary key,
  space_id uuid not null references public.spaces (id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 80),
  birth_date date not null,
  due_date date,
  sex_for_growth text not null check (sex_for_growth in ('male', 'female')),
  timezone text not null check (char_length(timezone) between 1 and 80),
  created_by uuid references public.profiles (user_id) on delete set null,
  updated_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index children_space_active_idx
  on public.children (space_id)
  where deleted_at is null;

create trigger trg_children_audit_fields
before insert or update on public.children
for each row execute function public.set_audit_fields();

create trigger trg_children_immutable_columns
before update on public.children
for each row execute function public.enforce_immutable_columns('space_id', 'created_by', 'created_at');

create trigger trg_children_validate_dates
before insert or update on public.children
for each row execute function public.validate_child_dates();
