-- Shared pgTAP helpers for Kindawn database tests.
-- Loaded explicitly by test files with \ir helpers.sql inside the test transaction.
-- pgTAP is enabled by the local Supabase test runner (supabase test db).

create schema if not exists tests;

create or replace function tests.create_test_user(
  p_user_id uuid,
  p_email text,
  p_display_name text
)
returns void
language plpgsql
as $$
begin
  insert into auth.users (id, email, aud, role, email_confirmed_at, created_at, updated_at)
  values (p_user_id, p_email, 'authenticated', 'authenticated', now(), now(), now())
  on conflict (id) do nothing;

  insert into public.profiles (user_id, display_name)
  values (p_user_id, p_display_name)
  on conflict (user_id) do nothing;
end;
$$;

create or replace function tests.create_test_space(
  p_space_id uuid,
  p_owner_id uuid,
  p_name text default 'Rumah'
)
returns void
language plpgsql
as $$
begin
  insert into public.spaces (id, name, created_by)
  values (p_space_id, p_name, p_owner_id)
  on conflict (id) do nothing;

  insert into public.space_members (space_id, user_id, role)
  values (p_space_id, p_owner_id, 'owner')
  on conflict (space_id, user_id) do nothing;
end;
$$;

create or replace function tests.add_space_member(
  p_space_id uuid,
  p_user_id uuid,
  p_role text default 'caregiver'
)
returns void
language plpgsql
as $$
begin
  insert into public.space_members (space_id, user_id, role)
  values (p_space_id, p_user_id, p_role)
  on conflict (space_id, user_id) do nothing;
end;
$$;

create or replace function tests.create_test_child(
  p_child_id uuid,
  p_space_id uuid,
  p_name text default 'Anak Uji',
  p_birth_date date default date '2024-01-01',
  p_due_date date default null,
  p_sex_for_growth text default 'female',
  p_timezone text default 'Asia/Jakarta'
)
returns void
language plpgsql
as $$
begin
  insert into public.children (
    id, space_id, name, birth_date, due_date, sex_for_growth, timezone
  )
  values (
    p_child_id, p_space_id, p_name, p_birth_date, p_due_date, p_sex_for_growth, p_timezone
  )
  on conflict (id) do nothing;
end;
$$;

create or replace function tests.authenticate(p_user_id uuid)
returns void
language sql
as $$
  select set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', p_user_id, 'role', 'authenticated')::text,
    true
  );
$$;
