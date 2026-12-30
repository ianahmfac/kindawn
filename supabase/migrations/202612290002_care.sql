-- Daily care logs: feedings, pumping, diaper changes, and sleep sessions.
-- Forward-only migration. See specs/001-kindawn-mvp/data-model.md sections 2.7-2.10.

create table public.feedings (
  id uuid primary key,
  space_id uuid not null references public.spaces (id) on delete cascade,
  child_id uuid not null references public.children (id) on delete cascade,
  method text not null check (method in ('nursing', 'bottle_breast', 'bottle_formula')),
  started_at timestamptz not null,
  ended_at timestamptz,
  left_seconds integer not null default 0 check (left_seconds between 0 and 21600),
  right_seconds integer not null default 0 check (right_seconds between 0 and 21600),
  bottle_ml integer check (bottle_ml between 1 and 2000),
  milk_item_id uuid,
  note text check (note is null or char_length(note) <= 500),
  created_by uuid references public.profiles (user_id) on delete set null,
  updated_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint feedings_ended_after_started
    check (ended_at is null or ended_at >= started_at),
  constraint feedings_nursing_shape
    check (
      method <> 'nursing'
      or (
        ended_at is not null
        and bottle_ml is null
        and milk_item_id is null
        and (left_seconds + right_seconds) between 1 and 28800
      )
    ),
  constraint feedings_bottle_shape
    check (
      method not in ('bottle_breast', 'bottle_formula')
      or (
        bottle_ml is not null
        and left_seconds = 0
        and right_seconds = 0
      )
    ),
  constraint feedings_milk_item_only_for_breast_bottle
    check (method = 'bottle_breast' or milk_item_id is null)
);

create index feedings_space_child_started_idx
  on public.feedings (space_id, child_id, started_at desc)
  where deleted_at is null;

create index feedings_child_method_started_idx
  on public.feedings (child_id, method, started_at desc)
  where deleted_at is null;

create trigger trg_feedings_audit_fields
before insert or update on public.feedings
for each row execute function public.set_audit_fields();

create trigger trg_feedings_immutable_columns
before update on public.feedings
for each row execute function public.enforce_immutable_columns('space_id', 'child_id', 'created_by', 'created_at');

create table public.pump_sessions (
  id uuid primary key,
  space_id uuid not null references public.spaces (id) on delete cascade,
  child_id uuid not null references public.children (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz,
  left_ml integer not null default 0 check (left_ml between 0 and 1000),
  right_ml integer not null default 0 check (right_ml between 0 and 1000),
  note text check (note is null or char_length(note) <= 500),
  created_by uuid references public.profiles (user_id) on delete set null,
  updated_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint pump_sessions_ended_after_started
    check (ended_at is null or ended_at >= started_at),
  constraint pump_sessions_volume_positive
    check ((left_ml + right_ml) between 1 and 2000)
);

create index pump_sessions_child_started_idx
  on public.pump_sessions (child_id, started_at desc)
  where deleted_at is null;

create trigger trg_pump_sessions_audit_fields
before insert or update on public.pump_sessions
for each row execute function public.set_audit_fields();

create trigger trg_pump_sessions_immutable_columns
before update on public.pump_sessions
for each row execute function public.enforce_immutable_columns('space_id', 'child_id', 'created_by', 'created_at');

create table public.diaper_changes (
  id uuid primary key,
  space_id uuid not null references public.spaces (id) on delete cascade,
  child_id uuid not null references public.children (id) on delete cascade,
  occurred_at timestamptz not null,
  kind text not null check (kind in ('wet', 'dirty', 'mixed')),
  note text check (note is null or char_length(note) <= 500),
  created_by uuid references public.profiles (user_id) on delete set null,
  updated_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index diaper_changes_child_occurred_idx
  on public.diaper_changes (child_id, occurred_at desc)
  where deleted_at is null;

create trigger trg_diaper_changes_audit_fields
before insert or update on public.diaper_changes
for each row execute function public.set_audit_fields();

create trigger trg_diaper_changes_immutable_columns
before update on public.diaper_changes
for each row execute function public.enforce_immutable_columns('space_id', 'child_id', 'created_by', 'created_at');

create table public.sleep_sessions (
  id uuid primary key,
  space_id uuid not null references public.spaces (id) on delete cascade,
  child_id uuid not null references public.children (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz,
  note text check (note is null or char_length(note) <= 500),
  created_by uuid references public.profiles (user_id) on delete set null,
  updated_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint sleep_sessions_ended_after_started
    check (ended_at is null or ended_at > started_at)
);

create unique index sleep_sessions_one_active_per_child_idx
  on public.sleep_sessions (child_id)
  where ended_at is null and deleted_at is null;

create index sleep_sessions_child_started_idx
  on public.sleep_sessions (child_id, started_at desc)
  where deleted_at is null;

create trigger trg_sleep_sessions_audit_fields
before insert or update on public.sleep_sessions
for each row execute function public.set_audit_fields();

create trigger trg_sleep_sessions_immutable_columns
before update on public.sleep_sessions
for each row execute function public.enforce_immutable_columns('space_id', 'child_id', 'created_by', 'created_at');
