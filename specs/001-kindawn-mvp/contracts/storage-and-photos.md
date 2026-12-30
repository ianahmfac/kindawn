# Contract: Private Photo Storage and Upload Queue

**Feature**: `001-kindawn-mvp` | **Canonical fields**: [data-model.md](../data-model.md) sections 2.12, 3.4, and 3.5

Milestone photos are the only binary files in v1. Metadata and the storage path sync through PowerSync. The image bytes go directly from the device to a private Supabase Storage bucket and never pass through PowerSync or Postgres.

## 1. Bucket and Path Layout

- Bucket: `milestone-photos`, created by migration/seed script with `public = false` and a size limit of 5 MB per object.
- Allowed MIME types: `image/jpeg` only in v1 (the app re-encodes every selected image to JPEG).
- Object key: `{space_id}/{child_id}/{achievement_id}/{photo_uuid}.jpg`.
  - `space_id`, `child_id`, and `achievement_id` are UUID strings.
  - `photo_uuid` is a new UUIDv4 for each uploaded image. Replacing a photo uploads a new object and never overwrites the old one.
- No public URLs are stored in the database, logs, or notification payloads.

## 2. Storage RLS Policies

Policies use `storage.foldername(name)[1]` as the `space_id` and `is_space_member(space_id)`:

| Operation | Allowed when |
|---|---|
| SELECT (download/sign) | `is_space_member(folder[1])` |
| INSERT | `is_space_member(folder[1])` and MIME type is `image/jpeg` and object size is within limit |
| DELETE | `is_space_member(folder[1])` |
| UPDATE | Not allowed (replace = insert new + delete old) |

The bucket is never public. Signed URLs are generated on demand with a 10-minute expiry (configurable down to 5 minutes) and are never cached in the database or logged. The app caches signed-photo bytes in its private cache directory keyed by object key; cache entries are removed on sign-out, membership loss, or when an achievement's photo path changes.

## 3. Image Processing Pipeline

Before enqueueing an upload:

1. Request photo library access only when the parent chooses to attach a photo. Use the system picker; do not request broad library permission when a limited picker is sufficient.
2. Read the selected asset with `expo-image-picker` (no base64 in memory for large images).
3. Resize with `expo-image-manipulator` so the longest edge is at most 1600 px, preserving aspect ratio.
4. Re-encode to JPEG at quality 0.8 into an app-private cache file. Re-encoding removes EXIF, including GPS location. Verify by test that no EXIF/GPS segment survives.
5. Copy the processed file to a private app path (not the shared photo library) and create a `photo_uploads` row with `state = 'pending'` and the destination `storage_path`.
6. The achievement shows a local preview from the private path immediately. The synced `milestone_achievements.photo_storage_path` and `photo_uploaded_at` stay NULL until the upload succeeds, so other devices never request a missing object.

## 4. Upload Worker

- Starts on app foreground, on network regain, and after enqueueing (if online and signed in).
- Processes one `photo_uploads` row at a time in `created_at` order.
- Sets `state = 'uploading'`, then uploads the private file with the signed-in Supabase client to `storage_path` using `contentType: 'image/jpeg'` and no upsert.
- On success (in one local transaction):
  1. Update `milestone_achievements` for `achievement_id`: `photo_storage_path = storage_path`, `photo_uploaded_at = now()` (if the achievement still exists and is not deleted; if it was replaced by a newer upload, delete the just-uploaded object and discard the queue row).
  2. Delete the `photo_uploads` row.
  3. Keep the private file as the cached image until a remote image is available, then remove temporary files.
- On retryable failure (network, timeout, 5xx, 429, expired token): set `state = 'failed'`, increment `attempts`, store a scrubbed `last_error`, and schedule retry with exponential backoff (1 min, 5 min, 15 min, 1 h, 6 h) up to 5 automatic attempts. Manual retry resets backoff.
- On fatal failure (401/403 after reconciliation, 413 file too large, unsupported MIME, 42501): keep `state = 'failed'`, show "Foto belum terunggah" with retry and remove actions; if 401/403/42501, run membership reconciliation; never loop indefinitely.
- If the achievement is deleted or replaced locally while an upload is pending: cancel and delete the queue row and its private file. If an upload already finished but the row was replaced, replace flow deletes the old object after the new one succeeds.
- Upload queue state is visible on the achievement and in a small sync status detail, not as a blocking modal.

## 5. Replace and Remove Flows

**Replace**:
1. Process the new image and enqueue a new `photo_uploads` row with a new `storage_path`.
2. Keep the old `photo_storage_path` visible to other devices until the new upload succeeds.
3. On success: update `milestone_achievements.photo_storage_path` and `photo_uploaded_at` to the new path; then delete the old object (best effort with recorded retry if deletion fails).
4. If upload fails, the old photo remains; the new queue row stays failed with retry/remove.

**Remove**:
1. Locally clear the photo preview immediately inside the undo window; if undone, restore without server calls.
2. On commit: update `milestone_achievements.photo_storage_path = NULL` and `photo_uploaded_at = NULL`, delete the queue rows for the achievement, and delete all objects under `{space_id}/{child_id}/{achievement_id}/` for that space (best effort with cleanup retry).
3. Other devices hide the photo once the NULL syncs. Cached copies are purged.

**Offline**: pick, process, preview, check off milestone, and queue work offline. Sync of metadata can happen before the photo upload completes; the pending indicator remains local until upload success updates the synced row. If the device is wiped or signed out with pending uploads, those photos are lost; the UI warns before sign-out when queue is non-empty.

## 6. Access Lifecycle

- **Membership loss / revocation**: reconciliation deletes local SQLite data for the space, deletes `photo_uploads` rows for the space, cancels uploads, and removes cached bytes under the space's cache namespace. Server-side RLS and Storage policies immediately deny further signed URLs and uploads.
- **Sign-out**: after `auth.signOut()`, wipe the SQLite database, SecureStore, cache directories used for photos, and notification schedules.
- **Achievement soft delete**: photo metadata stays until hard cleanup; UI hides it. If the achievement is restored within undo, the photo remains valid. A scheduled cleanup job or the space deletion path removes orphaned objects.
- **Space deletion**: `delete-space` Edge Function lists and removes all objects under `{space_id}/` using the service role, then deletes database rows. A cleanup retry record (prefix and timestamp, no child data) is kept if Storage removal fails.

## 7. Export

The export archive includes each non-deleted achievement with its active photo:

1. For each achievement with a non-null photo path, request a short-lived signed URL and download the object into the export staging directory.
2. Write `photos/{achievement_id}.jpg` and include `photo` filename in the achievement JSON/CSV row.
3. If a download fails, keep the record in the export and add a `photos_missing` entry with the achievement ID and error category (no signed URL in the manifest).
4. Delete the staging directory and archive after the share sheet completes or after a 24-hour expiry, whichever comes first.

## 8. Required Tests

- Image processing: large PNG/HEIC input becomes JPEG, longest edge <= 1600 px, EXIF and GPS absent, file within bucket size limit.
- Upload success: metadata updated, queue row removed, other device receives path and can load via signed URL.
- Retryable failure: row stays failed with attempts incrementing and backoff schedule; succeeds on later retry without duplicate objects.
- Fatal failure: visible error, no infinite retry, membership reconciliation triggered for auth errors.
- Offline enqueue and reconnect: achievement syncs with NULL photo path; path appears only after upload; second device shows pending state until then.
- Achievement deleted or photo replaced mid-upload: no orphan object left, latest photo wins, old photo removed.
- Storage RLS: non-member cannot upload, sign, or delete objects under another space prefix; member can; anonymous denied.
- Sign-out and membership revocation purge cached photo files and upload queue rows.
- Export contains active photos and a valid manifest, and omits deleted achievements.
