-- Private milestone photo bucket and membership-scoped Storage policies.
-- See specs/001-kindawn-mvp/contracts/storage-and-photos.md sections 1-2.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('milestone-photos', 'milestone-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists milestone_photos_select_member on storage.objects;
create policy milestone_photos_select_member
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'milestone-photos'
    and public.is_space_member(
      case
        when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then ((storage.foldername(name))[1])::uuid
        else null
      end
    )
  );

drop policy if exists milestone_photos_insert_member on storage.objects;
create policy milestone_photos_insert_member
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'milestone-photos'
    and public.is_space_member(
      case
        when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then ((storage.foldername(name))[1])::uuid
        else null
      end
    )
    and coalesce(metadata ->> 'mimetype', '') = 'image/jpeg'
    and coalesce((metadata ->> 'size')::bigint, 0) between 1 and 5242880
  );

drop policy if exists milestone_photos_delete_member on storage.objects;
create policy milestone_photos_delete_member
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'milestone-photos'
    and public.is_space_member(
      case
        when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then ((storage.foldername(name))[1])::uuid
        else null
      end
    )
  );
