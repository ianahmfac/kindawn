-- Row-level security helpers, policies, and table privileges.
-- Forward-only migration. See specs/001-kindawn-mvp/data-model.md section 4 and
-- specs/001-kindawn-mvp/contracts/data-and-access.md section 1.

create or replace function public.is_space_member(p_space_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.space_members sm
    where sm.space_id = p_space_id
      and sm.user_id = auth.uid()
  );
$$;

create or replace function public.is_space_owner(p_space_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.space_members sm
    where sm.space_id = p_space_id
      and sm.user_id = auth.uid()
      and sm.role = 'owner'
  );
$$;

revoke all on function public.is_space_member(uuid) from public, anon;
revoke all on function public.is_space_owner(uuid) from public, anon;
grant execute on function public.is_space_member(uuid) to authenticated;
grant execute on function public.is_space_owner(uuid) to authenticated;

-- Enable RLS everywhere, including tables that intentionally have no client policy.
alter table public.profiles enable row level security;
alter table public.spaces enable row level security;
alter table public.space_members enable row level security;
alter table public.space_invites enable row level security;
alter table public.invite_redemption_attempts enable row level security;
alter table public.children enable row level security;
alter table public.feedings enable row level security;
alter table public.pump_sessions enable row level security;
alter table public.diaper_changes enable row level security;
alter table public.sleep_sessions enable row level security;
alter table public.growth_measurements enable row level security;
alter table public.milestone_achievements enable row level security;
alter table public.milk_items enable row level security;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------

create policy profiles_select_own_or_co_member
  on public.profiles
  for select
  to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1
      from public.space_members sm
      where sm.user_id = profiles.user_id
        and public.is_space_member(sm.space_id)
    )
  );

create policy profiles_insert_own
  on public.profiles
  for insert
  to authenticated
  with check (user_id = auth.uid());

create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy spaces_select_member
  on public.spaces
  for select
  to authenticated
  using (public.is_space_member(id));

create policy spaces_update_owner
  on public.spaces
  for update
  to authenticated
  using (public.is_space_owner(id))
  with check (public.is_space_owner(id));

create policy space_members_select_member
  on public.space_members
  for select
  to authenticated
  using (public.is_space_member(space_id));

create policy children_select_member
  on public.children
  for select
  to authenticated
  using (public.is_space_member(space_id));

create policy children_insert_owner
  on public.children
  for insert
  to authenticated
  with check (public.is_space_owner(space_id));

create policy children_update_owner
  on public.children
  for update
  to authenticated
  using (public.is_space_owner(space_id))
  with check (public.is_space_owner(space_id));

create policy feedings_select_member
  on public.feedings for select to authenticated
  using (public.is_space_member(space_id));
create policy feedings_insert_member
  on public.feedings for insert to authenticated
  with check (public.is_space_member(space_id));
create policy feedings_update_member
  on public.feedings for update to authenticated
  using (public.is_space_member(space_id))
  with check (public.is_space_member(space_id));

create policy pump_sessions_select_member
  on public.pump_sessions for select to authenticated
  using (public.is_space_member(space_id));
create policy pump_sessions_insert_member
  on public.pump_sessions for insert to authenticated
  with check (public.is_space_member(space_id));
create policy pump_sessions_update_member
  on public.pump_sessions for update to authenticated
  using (public.is_space_member(space_id))
  with check (public.is_space_member(space_id));

create policy diaper_changes_select_member
  on public.diaper_changes for select to authenticated
  using (public.is_space_member(space_id));
create policy diaper_changes_insert_member
  on public.diaper_changes for insert to authenticated
  with check (public.is_space_member(space_id));
create policy diaper_changes_update_member
  on public.diaper_changes for update to authenticated
  using (public.is_space_member(space_id))
  with check (public.is_space_member(space_id));

create policy sleep_sessions_select_member
  on public.sleep_sessions for select to authenticated
  using (public.is_space_member(space_id));
create policy sleep_sessions_insert_member
  on public.sleep_sessions for insert to authenticated
  with check (public.is_space_member(space_id));
create policy sleep_sessions_update_member
  on public.sleep_sessions for update to authenticated
  using (public.is_space_member(space_id))
  with check (public.is_space_member(space_id));

create policy growth_measurements_select_member
  on public.growth_measurements for select to authenticated
  using (public.is_space_member(space_id));
create policy growth_measurements_insert_member
  on public.growth_measurements for insert to authenticated
  with check (public.is_space_member(space_id));
create policy growth_measurements_update_member
  on public.growth_measurements for update to authenticated
  using (public.is_space_member(space_id))
  with check (public.is_space_member(space_id));

create policy milestone_achievements_select_member
  on public.milestone_achievements for select to authenticated
  using (public.is_space_member(space_id));
create policy milestone_achievements_insert_member
  on public.milestone_achievements for insert to authenticated
  with check (public.is_space_member(space_id));
create policy milestone_achievements_update_member
  on public.milestone_achievements for update to authenticated
  using (public.is_space_member(space_id))
  with check (public.is_space_member(space_id));

create policy milk_items_select_member
  on public.milk_items for select to authenticated
  using (public.is_space_member(space_id));
create policy milk_items_insert_member
  on public.milk_items for insert to authenticated
  with check (public.is_space_member(space_id));
create policy milk_items_update_member
  on public.milk_items for update to authenticated
  using (public.is_space_member(space_id))
  with check (public.is_space_member(space_id));

-- space_invites and invite_redemption_attempts have RLS enabled with no policies.

-- ---------------------------------------------------------------------------
-- Privileges: least privilege for authenticated; server tables closed to clients
-- ---------------------------------------------------------------------------

revoke all on table
  public.profiles,
  public.spaces,
  public.space_members,
  public.space_invites,
  public.invite_redemption_attempts,
  public.children,
  public.feedings,
  public.pump_sessions,
  public.diaper_changes,
  public.sleep_sessions,
  public.growth_measurements,
  public.milestone_achievements,
  public.milk_items
from public, anon, authenticated;

revoke all on sequence public.invite_redemption_attempts_id_seq from public, anon, authenticated;

grant select, insert, update on table public.profiles to authenticated;
grant select, update on table public.spaces to authenticated;
grant select on table public.space_members to authenticated;
grant select, insert, update on table public.children to authenticated;
grant select, insert, update on table
  public.feedings,
  public.pump_sessions,
  public.diaper_changes,
  public.sleep_sessions,
  public.growth_measurements,
  public.milestone_achievements,
  public.milk_items
to authenticated;

grant all on table
  public.profiles,
  public.spaces,
  public.space_members,
  public.space_invites,
  public.invite_redemption_attempts,
  public.children,
  public.feedings,
  public.pump_sessions,
  public.diaper_changes,
  public.sleep_sessions,
  public.growth_measurements,
  public.milestone_achievements,
  public.milk_items
to service_role;

grant all on sequence public.invite_redemption_attempts_id_seq to service_role;
