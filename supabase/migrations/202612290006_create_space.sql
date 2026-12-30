-- Security-definer RPC for creating a family space and its owner membership atomically.
-- See specs/001-kindawn-mvp/contracts/data-and-access.md section 2.

create or replace function public.create_space(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_profile_name text;
  v_email text;
  v_space_id uuid := gen_random_uuid();
begin
  if v_uid is null then
    raise exception using errcode = '42501', message = 'not_authenticated';
  end if;

  if char_length(v_name) < 1 or char_length(v_name) > 60 then
    raise exception using errcode = '22023', message = 'invalid_name';
  end if;

  select p.display_name into v_profile_name
  from public.profiles p
  where p.user_id = v_uid;

  if v_profile_name is null then
    select u.email into v_email
    from auth.users u
    where u.id = v_uid;

    v_profile_name := left(btrim(coalesce(split_part(v_email, '@', 1), '')), 60);
    if v_profile_name is null or v_profile_name = '' then
      v_profile_name := 'Orang Tua';
    end if;

    insert into public.profiles (user_id, display_name)
    values (v_uid, v_profile_name)
    on conflict (user_id) do nothing;
  end if;

  insert into public.spaces (id, name, created_by)
  values (v_space_id, v_name, v_uid);

  insert into public.space_members (space_id, user_id, role)
  values (v_space_id, v_uid, 'owner');

  return jsonb_build_object(
    'space',
    jsonb_build_object(
      'id', v_space_id,
      'name', v_name,
      'role', 'owner'
    )
  );
end;
$$;

revoke all on function public.create_space(text) from public, anon;
grant execute on function public.create_space(text) to authenticated;
