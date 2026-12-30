-- Milk stash items, state consistency checks, transition trigger, and feeding link.
-- Forward-only migration. See specs/001-kindawn-mvp/data-model.md section 2.13.

create table public.milk_items (
  id uuid primary key,
  space_id uuid not null references public.spaces (id) on delete cascade,
  child_id uuid not null references public.children (id) on delete cascade,
  pump_session_id uuid references public.pump_sessions (id) on delete set null,
  volume_ml integer not null check (volume_ml between 1 and 1000),
  expressed_at timestamptz not null,
  location text not null check (location in ('fridge', 'freezer')),
  status text not null default 'stored' check (status in ('stored', 'thawing', 'thawed', 'used', 'discarded')),
  thaw_started_at timestamptz,
  thawed_at timestamptz,
  ended_at timestamptz,
  note text check (note is null or char_length(note) <= 200),
  created_by uuid references public.profiles (user_id) on delete set null,
  updated_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint milk_items_thaw_order
    check (
      thawed_at is null
      or (thaw_started_at is not null and thawed_at >= thaw_started_at)
    ),
  constraint milk_items_stored_state
    check (
      status <> 'stored'
      or (thaw_started_at is null and thawed_at is null and ended_at is null)
    ),
  constraint milk_items_thawing_state
    check (
      status <> 'thawing'
      or (
        location = 'fridge'
        and thaw_started_at is not null
        and thawed_at is null
        and ended_at is null
      )
    ),
  constraint milk_items_thawed_state
    check (
      status <> 'thawed'
      or (
        location = 'fridge'
        and thaw_started_at is not null
        and thawed_at is not null
        and ended_at is null
      )
    ),
  constraint milk_items_terminal_state
    check (
      status not in ('used', 'discarded')
      or ended_at is not null
    )
);

create index milk_items_child_stash_idx
  on public.milk_items (child_id, status, location, expressed_at asc)
  where deleted_at is null;

create or replace function public.enforce_milk_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Soft delete is allowed from any state, including terminal states.
  if new.deleted_at is not null and old.deleted_at is null then
    if new.status <> old.status or new.location <> old.location then
      raise exception using errcode = '22000', message = 'invalid_milk_transition';
    end if;
    return new;
  end if;

  if old.status in ('used', 'discarded') then
    if new.status <> old.status then
      raise exception using errcode = '22000', message = 'invalid_milk_transition';
    end if;
    return new;
  end if;

  if new.status = old.status then
    -- Location may never move back to the freezer and a stored item cannot silently
    -- change location without going through the explicit thaw transition.
    if new.location <> old.location then
      raise exception using errcode = '22000', message = 'invalid_milk_transition';
    end if;
    return new;
  end if;

  if old.status = 'stored' and old.location = 'freezer' then
    if new.status = 'thawing' then
      if new.location <> 'fridge' then
        raise exception using errcode = '22000', message = 'invalid_milk_transition';
      end if;
      new.thaw_started_at := coalesce(new.thaw_started_at, now());
      new.thawed_at := null;
      new.ended_at := null;
      return new;
    elsif new.status = 'discarded' then
      new.ended_at := coalesce(new.ended_at, now());
      return new;
    else
      raise exception using errcode = '22000', message = 'invalid_milk_transition';
    end if;
  end if;

  if old.status = 'stored' and old.location = 'fridge' then
    if new.status in ('used', 'discarded') then
      new.ended_at := coalesce(new.ended_at, now());
      return new;
    end if;
    raise exception using errcode = '22000', message = 'invalid_milk_transition';
  end if;

  if old.status = 'thawing' then
    if new.status = 'thawed' then
      new.location := 'fridge';
      new.thaw_started_at := coalesce(old.thaw_started_at, new.thaw_started_at, now());
      new.thawed_at := coalesce(new.thawed_at, now());
      new.ended_at := null;
      return new;
    elsif new.status = 'discarded' then
      new.ended_at := coalesce(new.ended_at, now());
      return new;
    end if;
    raise exception using errcode = '22000', message = 'invalid_milk_transition';
  end if;

  if old.status = 'thawed' then
    if new.status in ('used', 'discarded') then
      new.ended_at := coalesce(new.ended_at, now());
      return new;
    end if;
    raise exception using errcode = '22000', message = 'invalid_milk_transition';
  end if;

  raise exception using errcode = '22000', message = 'invalid_milk_transition';
end;
$$;

create trigger trg_milk_items_audit_fields
before insert or update on public.milk_items
for each row execute function public.set_audit_fields();

create trigger trg_milk_items_immutable_columns
before update on public.milk_items
for each row execute function public.enforce_immutable_columns('space_id', 'child_id', 'created_by', 'created_at');

-- Runs after the audit trigger (name order) and before CHECK constraints are evaluated.
create trigger trg_milk_items_transition
before update on public.milk_items
for each row execute function public.enforce_milk_transition();

alter table public.feedings
  add constraint feedings_milk_item_id_fkey
  foreign key (milk_item_id) references public.milk_items (id) on delete set null;
