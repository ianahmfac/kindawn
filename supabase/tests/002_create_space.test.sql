begin;
\ir helpers.sql

select plan(14);

-- A user with an auth row but no profile yet, plus one with an existing profile.
insert into auth.users (id, email, aud, role, email_confirmed_at, created_at, updated_at)
values (
  '44444444-4444-7444-8444-444444444444',
  'siti@example.test',
  'authenticated',
  'authenticated',
  now(),
  now(),
  now()
);
select tests.create_test_user(
  '55555555-5555-7555-8555-555555555555',
  'budi@example.test',
  'Budi'
);

-- Anonymous callers cannot execute the RPC at all.
set local role anon;
select throws_ok(
  $$ select public.create_space('Rumah') $$,
  '42501',
  null,
  'anon cannot execute create_space'
);
reset role;

-- Authenticated role with no JWT subject gets the stable not_authenticated token.
set local role authenticated;
select set_config('request.jwt.claims', '', true);
select throws_ok(
  $$ select public.create_space('Rumah') $$,
  '42501',
  'not_authenticated',
  'create_space rejects a missing auth subject'
);
reset role;

-- A user without a profile gets a neutral fallback profile from the email local part.
select tests.authenticate('44444444-4444-7444-8444-444444444444');
set local role authenticated;

create temp table siti_result as
select public.create_space('  Rumah Siti  ') as payload;

select is(
  (select payload -> 'space' ->> 'name' from siti_result),
  'Rumah Siti',
  'create_space trims and returns the space name'
);
select is(
  (select payload -> 'space' ->> 'role' from siti_result),
  'owner',
  'create_space returns role owner'
);
select is(
  (select count(*)::int from public.spaces),
  1,
  'create_space creates exactly one space'
);
select is(
  (select count(*)::int from public.space_members where role = 'owner'),
  1,
  'create_space creates exactly one owner membership'
);
select is(
  (select display_name from public.profiles where user_id = auth.uid()),
  'siti',
  'create_space creates a fallback profile from the email local part'
);

select throws_ok(
  $$ select public.create_space('   ') $$,
  '22023',
  'invalid_name',
  'create_space rejects an empty trimmed name'
);
select throws_ok(
  $$ select public.create_space(repeat('a', 61)) $$,
  '22023',
  'invalid_name',
  'create_space rejects names over 60 characters'
);
select is(
  (select count(*)::int from public.spaces),
  1,
  'rejected create_space calls leave no partial space'
);

reset role;

-- An existing profile is preserved, not overwritten by the RPC.
select tests.authenticate('55555555-5555-7555-8555-555555555555');
set local role authenticated;

select lives_ok(
  $$ select public.create_space('Rumah Budi') $$,
  'existing-profile user can create a space'
);

reset role;

select is(
  (select display_name from public.profiles where user_id = '55555555-5555-7555-8555-555555555555'),
  'Budi',
  'create_space leaves an existing profile name unchanged'
);
select is(
  (select count(*)::int from public.spaces where created_by = '55555555-5555-7555-8555-555555555555'),
  1,
  'space is attributed to its creator'
);

-- The partial unique index keeps at most one owner per space.
select throws_ok(
  $$ insert into public.space_members (space_id, user_id, role)
     select id, '55555555-5555-7555-8555-555555555555', 'owner'
     from public.spaces
     where created_by = '44444444-4444-7444-8444-444444444444' $$,
  '23505',
  null,
  'a second owner row in the same space is rejected'
);

select * from finish();
rollback;
