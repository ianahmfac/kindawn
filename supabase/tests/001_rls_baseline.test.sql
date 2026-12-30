begin;
\ir helpers.sql

select plan(28);

-- Fixed UUIDs keep failures easy to read.
-- owner_a + caregiver_a share space A. owner_b owns space B.
select tests.create_test_user('11111111-1111-7111-8111-111111111111', 'owner-a@example.test', 'Owner A');
select tests.create_test_user('22222222-2222-7222-8222-222222222222', 'caregiver-a@example.test', 'Caregiver A');
select tests.create_test_user('33333333-3333-7333-8333-333333333333', 'owner-b@example.test', 'Owner B');
select tests.create_test_space('aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-7111-8111-111111111111', 'Rumah A');
select tests.create_test_space('bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb', '33333333-3333-7333-8333-333333333333', 'Rumah B');
select tests.add_space_member('aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-7222-8222-222222222222', 'caregiver');
select tests.create_test_child('c1111111-1111-7111-8111-111111111111', 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa', 'Anak A');
select tests.create_test_child('c2222222-2222-7222-8222-222222222222', 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb', 'Anak B');

insert into public.feedings (
  id, space_id, child_id, method, started_at, bottle_ml, note
)
values (
  'f1111111-1111-7111-8111-111111111111',
  'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa',
  'c1111111-1111-7111-8111-111111111111',
  'bottle_formula',
  '2026-12-29T01:00:00Z',
  120,
  'catatan awal'
);

insert into public.feedings (
  id, space_id, child_id, method, started_at, bottle_ml
)
values (
  'f2222222-2222-7222-8222-222222222222',
  'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb',
  'c2222222-2222-7222-8222-222222222222',
  'bottle_formula',
  '2026-12-29T02:00:00Z',
  90
);

-- Anonymous: no access to synced tables.
set local role anon;
select throws_ok(
  $$ select count(*) from public.children $$,
  '42501',
  null,
  'anon cannot read children'
);
select throws_ok(
  $$ select count(*) from public.feedings $$,
  '42501',
  null,
  'anon cannot read feedings'
);
reset role;

-- Owner A sees only their space and its members.
select tests.authenticate('11111111-1111-7111-8111-111111111111');
set local role authenticated;

select is(
  (select count(*)::int from public.spaces),
  1,
  'owner sees exactly one owned space'
);
select is(
  (select name from public.spaces where id = 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa'),
  'Rumah A',
  'owner sees own space name'
);
select is(
  (select count(*)::int from public.profiles),
  2,
  'member sees own profile and co-member profile only'
);
select is_empty(
  $$ select id from public.feedings where id = 'f2222222-2222-7222-8222-222222222222' $$,
  'cross-space feeding is hidden by RLS'
);
select throws_ok(
  $$ insert into public.feedings (id, space_id, child_id, method, started_at, bottle_ml)
     values ('f3333333-3333-7333-8333-333333333333', 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb',
             'c2222222-2222-7222-8222-222222222222', 'bottle_formula', now(), 100) $$,
  '42501',
  null,
  'member cannot insert a feeding into another space'
);
select is_empty(
  $$ update public.feedings set note = 'retas'
     where id = 'f2222222-2222-7222-8222-222222222222' returning id $$,
  'cross-space update affects zero rows'
);
select throws_ok(
  $$ select count(*) from public.space_invites $$,
  '42501',
  null,
  'authenticated cannot read space_invites'
);
select throws_ok(
  $$ select count(*) from public.invite_redemption_attempts $$,
  '42501',
  null,
  'authenticated cannot read invite_redemption_attempts'
);
select throws_ok(
  $$ delete from public.feedings where id = 'f1111111-1111-7111-8111-111111111111' $$,
  '42501',
  null,
  'authenticated cannot hard-delete a feeding'
);
select throws_ok(
  $$ delete from public.children where id = 'c1111111-1111-7111-8111-111111111111' $$,
  '42501',
  null,
  'authenticated cannot hard-delete a child'
);
select throws_ok(
  $$ update public.feedings
     set created_at = now() - interval '1 day'
     where id = 'f1111111-1111-7111-8111-111111111111' $$,
  '22000',
  'immutable_field_changed',
  'created_at is immutable on update'
);
select throws_ok(
  $$ update public.feedings
     set child_id = 'c2222222-2222-7222-8222-222222222222'
     where id = 'f1111111-1111-7111-8111-111111111111' $$,
  '22000',
  'immutable_field_changed',
  'child_id is immutable on update'
);

reset role;

-- Caregiver A: member CRUD on care logs, no child or space writes.
select tests.authenticate('22222222-2222-7222-8222-222222222222');
set local role authenticated;

select is(
  (select count(*)::int from public.children),
  1,
  'caregiver sees the child in the shared space'
);
select lives_ok(
  $$ insert into public.feedings (
       id, space_id, child_id, method, started_at, ended_at, left_seconds, right_seconds
     )
     values (
       'f4444444-4444-7444-8444-444444444444',
       'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa',
       'c1111111-1111-7111-8111-111111111111',
       'nursing',
       '2026-12-29T03:00:00Z',
       '2026-12-29T03:10:00Z',
       300,
       300
     ) $$,
  'caregiver can insert a care log in the shared space'
);
select lives_ok(
  $$ update public.feedings set note = 'diubah pengasuh'
     where id = 'f4444444-4444-7444-8444-444444444444' $$,
  'caregiver can update a care log in the shared space'
);
select lives_ok(
  $$ update public.feedings set deleted_at = now()
     where id = 'f4444444-4444-7444-8444-444444444444' $$,
  'caregiver can soft-delete a care log through an update'
);
select throws_ok(
  $$ insert into public.children (id, space_id, name, birth_date, sex_for_growth, timezone)
     values ('c3333333-3333-7333-8333-333333333333', 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa',
             'Anak Baru', '2026-06-01', 'male', 'Asia/Jakarta') $$,
  '42501',
  null,
  'caregiver cannot insert a child'
);
select is_empty(
  $$ update public.children set name = 'Diubah'
     where id = 'c1111111-1111-7111-8111-111111111111' returning id $$,
  'caregiver update on child affects zero rows'
);
select is_empty(
  $$ update public.spaces set name = 'Diubah'
     where id = 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa' returning id $$,
  'caregiver update on space name affects zero rows'
);
select throws_ok(
  $$ insert into public.space_members (space_id, user_id, role)
     values ('aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa', '33333333-3333-7333-8333-333333333333', 'caregiver') $$,
  '42501',
  null,
  'caregiver cannot write space_members'
);

reset role;

-- Owner A: manage children and space name; immutable columns still protected.
select tests.authenticate('11111111-1111-7111-8111-111111111111');
set local role authenticated;

select lives_ok(
  $$ insert into public.children (id, space_id, name, birth_date, sex_for_growth, timezone)
     values ('c4444444-4444-7444-8444-444444444444', 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa',
             'Anak Kedua', '2024-06-01', 'male', 'Asia/Jakarta') $$,
  'owner can insert a child in own space'
);
select lives_ok(
  $$ update public.children set name = 'Anak Kedua Diperbarui'
     where id = 'c4444444-4444-7444-8444-444444444444' $$,
  'owner can update a child in own space'
);
select lives_ok(
  $$ update public.spaces set name = 'Rumah A Baru'
     where id = 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa' $$,
  'owner can rename own space'
);
select throws_ok(
  $$ update public.children
     set created_at = now() - interval '1 day'
     where id = 'c4444444-4444-7444-8444-444444444444' $$,
  '22000',
  'immutable_field_changed',
  'child created_at is immutable'
);
select throws_ok(
  $$ insert into public.space_members (space_id, user_id, role)
     values ('aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-7111-8111-111111111111', 'owner') $$,
  '42501',
  null,
  'owner cannot write memberships directly'
);

reset role;

select throws_ok(
  $$ update public.children
     set space_id = 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb'
     where id = 'c4444444-4444-7444-8444-444444444444' $$,
  '22000',
  'immutable_field_changed',
  'child space_id is immutable'
);

select * from finish();
rollback;
