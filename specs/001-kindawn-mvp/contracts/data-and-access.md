# Contract: Data, Access, Sync, and Account Lifecycle

**Feature**: `001-kindawn-mvp` | **Canonical fields**: [data-model.md](../data-model.md)

This contract defines the interface between the Expo app, Supabase, and PowerSync. All requests run as the signed-in user unless explicitly marked service role.

## 1. Authorization Invariants

1. Every query and mutation is scoped to a space where the caller has a `space_members` row.
2. Owners alone can update `spaces.name`, manage `children`, manage members, create or revoke invites, transfer ownership, or delete a space.
3. Caregivers can read the space and create or update care logs, growth measurements, milestone achievements, and milk items. They cannot write `space_members`, `space_invites`, `spaces`, or `children`.
4. No authenticated client can hard-delete a synced row. Soft deletes use `deleted_at`. Hard deletes happen only through `delete-space` or `delete-account` cleanup paths.
5. `profiles.display_name` is readable for co-members only. It is editable only by its owner.
6. RLS is enabled on every table in the `public` schema. Tables with no policy deny all access to `anon` and `authenticated`.
7. Security-definer functions set `search_path = ''`, schema-qualify every object, validate `auth.uid()`, and revoke execute from `public` and `anon` before granting to `authenticated`.

## 2. Security-Definer RPCs

All RPCs return `jsonb`. Errors return a stable machine token in the message or details field; the app maps tokens to localized copy and never shows raw database errors.

| RPC | Caller | Input | Success payload | Error tokens |
|---|---|---|---|---|
| `create_space` | authenticated | `p_name text` (1-60 trimmed chars) | `{ "space": { "id", "name", "role": "owner" } }` | `invalid_name`, `not_authenticated` |
| `create_invite` | owner | `p_space_id uuid` | `{ "invite_id", "code", "expires_at" }` | `not_owner`, `invite_rate_limited`, `not_authenticated` |
| `revoke_invite` | owner | `p_invite_id uuid` | `{ "invite_id", "revoked_at" }` | `not_owner`, `invite_not_found`, `invite_redeemed` |
| `redeem_invite` | authenticated | `p_code text` | `{ "space_id", "name", "role": "caregiver" }` | `invite_invalid`, `invite_expired`, `invite_redeemed`, `already_member`, `invite_rate_limited` |
| `remove_space_member` | owner | `p_space_id uuid, p_user_id uuid` | `{ "removed_user_id" }` | `not_owner`, `cannot_remove_owner`, `member_not_found` |
| `leave_space` | caregiver | `p_space_id uuid` | `{ "left_space_id" }` | `not_member`, `owner_cannot_leave` |
| `transfer_ownership` | owner | `p_space_id uuid, p_new_owner_id uuid` | `{ "space_id", "new_owner_id" }` | `not_owner`, `invalid_transfer_target` |
| `get_my_space_ids` | authenticated | none | `{ "space_ids": ["uuid", ...] }` | `not_authenticated` |
| `delete_space` | owner, called by `delete-space` Edge Function | `p_space_id uuid` | `{ "deleted_space_id" }` | `not_owner`, `space_not_found` |

Behavior details:

- **`create_space`**: inserts the space and an `owner` membership in one transaction. Does not create children. The caller must already have a `profiles` row; if missing, the RPC creates one with a neutral fallback name from the email local part or "Orang Tua" before inserting membership.
- **Invite code format**: 12 Crockford Base32 characters from `gen_random_bytes(8)` (at least 60 bits of entropy), normalized on input by stripping hyphens and uppercasing, displayed as `XXXX-XXXX-XXXX`. Only `sha256(normalized_code)` is stored. The raw code appears only in the RPC response and is never logged.
- **`create_invite` rate limit**: maximum 5 active invites created per owner per hour across spaces and maximum 10 unredeemed active invites per space. Expired or revoked invites do not count toward the per-space cap.
- **`redeem_invite` rate limit**: checks `invite_redemption_attempts`; maximum 10 attempts per user per 15 minutes and 30 per day. Rate-limited attempts are recorded and return `invite_rate_limited` before code validation. Invalid, expired, and redeemed codes all return their specific tokens only after throttling checks; responses must not include space names for failed codes.
- **`redeem_invite` success**: locks the invite row `FOR UPDATE`, verifies it is unused, unexpired, and unrevoked, rejects if the caller is already a member, inserts the caregiver membership, sets `redeemed_by` and `redeemed_at`, records a success attempt, and returns the space summary in one transaction.
- **`transfer_ownership`**: target must be an existing caregiver in the space. Inside a transaction, demote the current owner to caregiver first, then promote the target to owner, so the partial unique owner index stays valid. The caller becomes a caregiver.
- **`delete_space`**: owner-only. Deletes the space row; `ON DELETE CASCADE` removes memberships, children, care logs, measurements, achievements, milk items, and invites. Edge Function `delete-space` validates ownership, removes Storage objects under `{space_id}/`, then calls this RPC. If Storage cleanup fails after the RPC succeeds, the function records the prefix for retry and still reports success for data removal.
- **`get_my_space_ids`**: stable read used by the client reconciliation described in section 5. It returns only IDs, no child data.

## 3. Edge Functions

| Function | Auth | Behavior | Error responses |
|---|---|---|---|
| `delete-space` | User JWT forwarded; owner check server-side | Calls `delete_space` RPC as the user; on success removes all Storage objects under `{space_id}/` using the service role; writes an audit line without child data | 401 unauthenticated, 403 not_owner, 404 space_not_found, 500 storage_cleanup_pending |
| `delete-account` | User JWT verified by `auth.getUser()` | Reads caller's memberships. If caller owns any space, returns 409 `owner_must_transfer_or_delete` with the list of owned spaces. Otherwise deletes Storage objects uploaded solely for spaces that no longer exist (if any), calls admin delete user, and returns 200. Cascades remove profile and memberships; `created_by` and `updated_by` become NULL in other spaces. | 401, 409, 500 |

- Edge Functions must never accept a user ID from the request body for authorization decisions. The user ID comes from the verified JWT.
- Service role keys exist only in Supabase function secrets.
- Both functions write operational logs with IDs and status codes only. No names, notes, birth dates, or invite codes.

## 4. PowerSync Upload Contract

The uploader follows PowerSync's sequential upload queue. For each transaction returned by `getNextCrudTransaction()`:

1. Process entries in order.
2. **PUT**: upsert the record with `id` and client-supplied fields using the user's Supabase client; request returned `id` (`.select('id')`). A missing returned row is treated as forbidden or rejected.
3. **PATCH**: update by `id` with the changed fields only; request returned `id`. Zero returned rows is treated as `row_not_found_or_forbidden` (RLS can hide a row without returning a Postgres error).
4. **DELETE**: never emitted by app code for synced tables. If one appears, fail it as fatal and record `unexpected_delete`.
5. On success for all entries, call `transaction.complete()`.
6. On a retryable error (network failure, timeout, HTTP 408, 429, 5xx, expired access token), invalidate credentials when applicable and throw so PowerSync retries with backoff. The transaction stays queued.
7. On a fatal error (Postgres classes 22, 23; insufficient privilege 42501; zero-row update; validation failure from a trigger), persist a `sync_failures` row with table, op, row ID, local payload, and scrubbed error, then call `transaction.complete()` so the queue continues. Mark the sync issue in UI. If the error is `42501` or `row_not_found_or_forbidden`, schedule membership reconciliation.
8. Never log payloads or child data. `sync_failures.payload_json` stays local and is cleared when the user resolves or exports diagnostics.

**Atomicity note**: a local transaction that writes two synced tables (for example, insert `feedings` and update `milk_items`) becomes multiple PostgREST calls. If the second call fails, the first stays accepted and the failure is surfaced through `sync_failures`. The UI must reconcile from the server state after sync and show a correction action. Do not silently retry a successful insert with a new ID.

**Server-managed fields**:
- `created_by = auth.uid()` on insert; immutable afterward.
- `created_at` from client on insert is preserved; missing values default to `now()`.
- `updated_by = auth.uid()` and `updated_at = now()` on every update.
- `space_id`, `child_id`, and `created_by` are immutable on update; a trigger raises a data-exception token when changed.
- For offline-created rows, the client generates UUIDv7 IDs and sets local `created_at`/`updated_at` for immediate UI. Server acceptance order determines LWW for edits; final `updated_at` comes from the server and flows back through sync.

## 5. Membership Reconciliation and Local Wipe

Triggered on app foreground, connectivity regain, successful sync checkpoint, and any fatal RLS or zero-row upload error:

1. Call `get_my_space_ids()` when online and authenticated. If offline, skip and keep a banner "Menunggu koneksi untuk memeriksa akses".
2. Compare the returned IDs with local `spaces` rows.
3. For every local space ID not returned:
   - Cancel scheduled local notifications for that space in `local_reminders`.
   - Delete local `local_reminders` rows with that `space_id`.
   - Delete local `photo_uploads` rows with that `space_id` and remove their private cached files and any cached signed-photo files under that space.
   - Delete the local space and all child-scoped rows for that space from SQLite (PowerSync is expected to remove the bucket as well; the explicit delete is the guarantee).
   - Clear `local_preferences.active_child_id` if it pointed to that space.
4. If no spaces remain, show the "Akses ruang keluarga berakhir" screen with an explanation and a sign-out action; do not delete the account.
5. If the RPC fails with 401 after refresh attempts, sign out and wipe local data.

Sign-out always wipes local SQLite, SecureStore session, local photo cache, and local reminders after calling `auth.signOut()`.

## 6. RLS Test Matrix (pgTAP)

Every table and RPC needs tests covering at least:

| Case | Expected |
|---|---|
| Owner reads and writes own space records | Allowed |
| Caregiver reads and writes care logs, measurements, achievements, milk items | Allowed |
| Caregiver inserts/updates a child, space name, or membership | Denied |
| Member of space A accesses a row in space B by ID | Zero rows / denied |
| Anonymous client selects from any synced table | Permission denied or zero rows |
| Authenticated client writes `space_members`, `space_invites`, `invite_redemption_attempts` | Permission denied |
| Authenticated client hard-deletes a care row | Permission denied |
| Update tries to change `space_id`, `child_id`, `created_by`, or `created_at` | Rejected by trigger |
| Owner creates invite, caregiver redeems | Success; code hash stored; raw code absent from table |
| Second redemption of same code | `invite_redeemed` |
| Expired invite, revoked invite | `invite_expired`, `invite_invalid` |
| 11th redemption attempt in 15 minutes | `invite_rate_limited` |
| Owner removes member | Member loses SELECT/UPDATE on next request; records remain |
| `get_my_space_ids` after removal | Space ID absent |
| Caregiver calls `leave_space`; owner calls `leave_space` | Success; `owner_cannot_leave` |
| Owner calls `transfer_ownership` to caregiver | Old owner becomes caregiver, target owner, one owner row |
| Owner calls `delete_account` while owning a space | 409 `owner_must_transfer_or_delete` |
| Sole owner deletes space via Edge Function | Rows and Storage prefix removed; members' access revoked |
| Invalid child dates, impossible measurements, invalid milk transitions | Rejected with stable tokens |
| `updated_by` and `updated_at` on update | Set from auth user and server time |
| Creator profile deleted | Records remain with `created_by` NULL |

## 7. Contract Tests Between Postgres, PowerSync, and Drizzle

A test in `tests/contracts/schema-contract.test.ts` (or equivalent) asserts:

1. Every synced Postgres table and column has a matching Drizzle table and column name, nullability, and primary key.
2. Every synced table appears in exactly one PowerSync bucket data query and carries `space_id` except `profiles`.
3. Tables marked local-only in the Drizzle schema never appear in `powersync/sync-config.yaml` and do not exist in `supabase/migrations/`.
4. Every enum-like text column in Postgres has the same allowed values in Zod and Drizzle.
5. `space_invites` and `invite_redemption_attempts` are absent from sync config and client schema.

Schema drift fails the local verification suite.
