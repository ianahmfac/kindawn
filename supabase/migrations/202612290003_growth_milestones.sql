-- Growth measurements and milestone achievements, including child date checks.
-- Forward-only migration. See specs/001-kindawn-mvp/data-model.md sections 2.11-2.12.

create or replace function public.validate_growth_measurement_dates()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_birth_date date;
begin
  select c.birth_date into v_birth_date
  from public.children c
  where c.id = new.child_id;

  if v_birth_date is null then
    raise exception using errcode = '23503', message = 'child_not_found';
  end if;

  if new.measured_on < v_birth_date or new.measured_on > current_date then
    raise exception using errcode = '22007', message = 'invalid_measured_on';
  end if;

  return new;
end;
$$;

create or replace function public.validate_milestone_achievement_dates()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_birth_date date;
begin
  select c.birth_date into v_birth_date
  from public.children c
  where c.id = new.child_id;

  if v_birth_date is null then
    raise exception using errcode = '23503', message = 'child_not_found';
  end if;

  if new.achieved_on < v_birth_date or new.achieved_on > current_date then
    raise exception using errcode = '22007', message = 'invalid_achieved_on';
  end if;

  return new;
end;
$$;

create table public.growth_measurements (
  id uuid primary key,
  space_id uuid not null references public.spaces (id) on delete cascade,
  child_id uuid not null references public.children (id) on delete cascade,
  measured_on date not null,
  weight_g integer check (weight_g between 200 and 30000),
  length_mm integer check (length_mm between 250 and 1200),
  head_mm integer check (head_mm between 200 and 650),
  note text check (note is null or char_length(note) <= 500),
  created_by uuid references public.profiles (user_id) on delete set null,
  updated_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint growth_measurements_at_least_one_value
    check (weight_g is not null or length_mm is not null or head_mm is not null)
);

create index growth_measurements_child_measured_idx
  on public.growth_measurements (child_id, measured_on asc)
  where deleted_at is null;

create trigger trg_growth_measurements_audit_fields
before insert or update on public.growth_measurements
for each row execute function public.set_audit_fields();

create trigger trg_growth_measurements_immutable_columns
before update on public.growth_measurements
for each row execute function public.enforce_immutable_columns('space_id', 'child_id', 'created_by', 'created_at');

create trigger trg_growth_measurements_validate_dates
before insert or update on public.growth_measurements
for each row execute function public.validate_growth_measurement_dates();

create table public.milestone_achievements (
  id uuid primary key,
  space_id uuid not null references public.spaces (id) on delete cascade,
  child_id uuid not null references public.children (id) on delete cascade,
  milestone_key text not null check (
    char_length(milestone_key) between 1 and 80
    and milestone_key ~ '^[a-z0-9_]+$'
  ),
  achieved_on date not null,
  note text check (note is null or char_length(note) <= 500),
  photo_storage_path text check (
    photo_storage_path is null
    or char_length(photo_storage_path) between 1 and 300
  ),
  photo_uploaded_at timestamptz,
  created_by uuid references public.profiles (user_id) on delete set null,
  updated_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint milestone_achievements_photo_pair
    check ((photo_storage_path is null) = (photo_uploaded_at is null))
);

create unique index milestone_achievements_active_per_child_idx
  on public.milestone_achievements (child_id, milestone_key)
  where deleted_at is null;

create index milestone_achievements_child_achieved_idx
  on public.milestone_achievements (child_id, achieved_on asc)
  where deleted_at is null;

create trigger trg_milestone_achievements_audit_fields
before insert or update on public.milestone_achievements
for each row execute function public.set_audit_fields();

create trigger trg_milestone_achievements_immutable_columns
before update on public.milestone_achievements
for each row execute function public.enforce_immutable_columns('space_id', 'child_id', 'created_by', 'created_at');

create trigger trg_milestone_achievements_validate_dates
before insert or update on public.milestone_achievements
for each row execute function public.validate_milestone_achievement_dates();
