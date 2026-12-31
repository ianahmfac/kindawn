# Data Model: Kindawn MVP

**Feature**: `001-kindawn-mvp` | **Date**: 2026-12-29 | **Plan**: [plan.md](./plan.md) | **Spec**: [spec.md](./spec.md)

This document is the canonical source for entity fields, constraints, ownership, sync scope, and state transitions. Tasks and migrations cite fields by `Table.field` using the database names below. Postgres uses snake_case identifiers; TypeScript maps them to camelCase.

## 1. Conventions

- **IDs**: UUIDv7 generated on the client as text. Every synced primary key is `id uuid PRIMARY KEY`.
- **Time**: `timestamptz` in Postgres, ISO-8601 UTC text in SQLite. Dates that represent a calendar day are `date` strings (`YYYY-MM-DD`). Age calculations use the child's birth date and the relevant calendar date at the device's local timezone.
- **Canonical units**: whole integers only. `*_g` grams, `*_mm` millimetres, `*_ml` millilitres, `*_seconds` seconds. Display conversion happens in the UI layer.
- **Audit fields**: every shared domain record carries `created_by uuid NULL REFERENCES profiles(user_id) ON DELETE SET NULL`, `updated_by uuid NULL REFERENCES profiles(user_id) ON DELETE SET NULL`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`. User-deletable records also carry `deleted_at timestamptz NULL`.
- **Server-managed audit**: a `BEFORE INSERT OR UPDATE` trigger sets `created_by = auth.uid()` on insert (when `auth.uid()` is present), `updated_by = auth.uid()` on update, and `updated_at = now()` on update. Client-supplied `created_at` is preserved on insert; `created_by`, `space_id`, `child_id`, and `created_at` are immutable after insert for authenticated users.
- **Soft delete**: client deletes set `deleted_at`. Hard deletes are allowed only through owner/service cleanup paths. All read queries filter `deleted_at IS NULL`. Sync rules still replicate soft-deleted rows so deletions propagate.
- **Sanity limits are not medical thresholds**: ranges below are broad guards against typos and impossible input. Values outside growth curves are stored and displayed neutrally, never rejected as "abnormal".
- **Child records are core data, not secrets from the family**: a child's name, birth date, sex for growth, due date, weight, length, head circumference, notes, and milestone photos are entered, stored, displayed, exported, and (for future opt-in features) shared according to product rules. Restrictions in this project apply to leaking those records into logs, crash breadcrumbs, ad requests, or ad targeting, not to entering or using them.
- **Local-only tables**: marked `localOnly` in the PowerSync schema. They never exist in Postgres, never sync, and are wiped on sign-out or membership revocation.

## 2. Synced Postgres Tables

### 2.1 `profiles`

| Field | Type | Constraints / notes |
|---|---|---|
| `user_id` | uuid | PK, FK `auth.users(id)` ON DELETE CASCADE |
| `display_name` | text | NOT NULL, trimmed length 1-60 |
| `created_at` | timestamptz | NOT NULL DEFAULT now() |
| `updated_at` | timestamptz | NOT NULL DEFAULT now(), set by trigger |

Access: select own profile or profiles of members who share a space; insert/update only `user_id = auth.uid()`. A user may update their own display name. No delete by client; account deletion cascades.

### 2.2 `spaces`

| Field | Type | Constraints / notes |
|---|---|---|
| `id` | uuid | PK |
| `name` | text | NOT NULL, trimmed length 1-60 |
| `created_by` | uuid | NULL, FK `profiles(user_id)` ON DELETE SET NULL |
| `created_at` | timestamptz | NOT NULL DEFAULT now() |
| `updated_at` | timestamptz | NOT NULL DEFAULT now(), set by trigger |

Access: select for members; update (name) for owner; INSERT only through `create_space` RPC; DELETE only through `delete_space` flow.

### 2.3 `space_members`

| Field | Type | Constraints / notes |
|---|---|---|
| `space_id` | uuid | NOT NULL, FK `spaces(id)` ON DELETE CASCADE |
| `user_id` | uuid | NOT NULL, FK `profiles(user_id)` ON DELETE CASCADE |
| `role` | text | NOT NULL, CHECK IN (`owner`, `caregiver`) |
| `joined_at` | timestamptz | NOT NULL DEFAULT now() |

- PK `(space_id, user_id)`.
- Partial unique index: at most one row with `role = 'owner'` per `space_id`.
- Synced read-only to clients. INSERT, UPDATE, DELETE only through security-definer RPCs. No client DML policy.

### 2.4 `space_invites` (server only, never synced)

| Field | Type | Constraints / notes |
|---|---|---|
| `id` | uuid | PK |
| `space_id` | uuid | NOT NULL, FK `spaces(id)` ON DELETE CASCADE |
| `token_hash` | bytea | NOT NULL, UNIQUE; SHA-256 of normalized code |
| `role` | text | NOT NULL DEFAULT `caregiver`, CHECK (`caregiver`) |
| `created_by` | uuid | NOT NULL, FK `profiles(user_id)` ON DELETE CASCADE |
| `created_at` | timestamptz | NOT NULL DEFAULT now() |
| `expires_at` | timestamptz | NOT NULL, CHECK `expires_at > created_at` AND `expires_at <= created_at + interval '24 hours'` |
| `revoked_at` | timestamptz | NULL |
| `redeemed_by` | uuid | NULL, FK `profiles(user_id)` ON DELETE SET NULL |
| `redeemed_at` | timestamptz | NULL |

- Raw invite codes are never stored. A code is single-use: redemption requires `redeemed_at IS NULL AND revoked_at IS NULL AND expires_at > now()`.
- RLS enabled with no policy for `anon` or `authenticated`. Only security-definer RPCs and service role touch it.
- No sync rule selects from this table.

### 2.5 `invite_redemption_attempts` (server only, never synced)

| Field | Type | Constraints / notes |
|---|---|---|
| `id` | bigserial | PK |
| `user_id` | uuid | NOT NULL, FK `profiles(user_id)` ON DELETE CASCADE |
| `attempted_at` | timestamptz | NOT NULL DEFAULT now() |
| `outcome` | text | NOT NULL, CHECK IN (`success`, `invalid`, `expired`, `already_member`, `rate_limited`) |

- Index on `(user_id, attempted_at DESC)`.
- Used by `redeem_invite` to limit attempts: maximum 10 attempts per user per 15 minutes and 30 per day before returning a generic rate-limit failure.

### 2.6 `children`

| Field | Type | Constraints / notes |
|---|---|---|
| `id` | uuid | PK |
| `space_id` | uuid | NOT NULL, FK `spaces(id)` ON DELETE CASCADE |
| `name` | text | NOT NULL, trimmed length 1-80 |
| `birth_date` | date | NOT NULL; trigger requires `birth_date <= current_date` (server date, with one-day tolerance for device timezone) |
| `due_date` | date | NULL; trigger requires `due_date BETWEEN birth_date - 21 AND birth_date + 140`; used only for milestone corrected age |
| `sex_for_growth` | text | NOT NULL, CHECK IN (`male`, `female`); explicitly labeled "untuk kurva pertumbuhan WHO" in UI |
| `timezone` | text | NOT NULL, IANA zone validated by trigger against `pg_timezone_names`; defaults to device zone on creation |
| audit fields | | `created_by`, `updated_by`, `created_at`, `updated_at`, `deleted_at` |

- Access: SELECT for space members; INSERT/UPDATE only for owner (including setting `deleted_at`). Child profile edits are owner-only.
- Index: `(space_id) WHERE deleted_at IS NULL`.
- `birth_date` and `due_date` are immutable in practice once measurements/achievements exist; the UI warns before changes because derived ages move. A database trigger permits changing them only by owner and keeps historical dates as entered.

### 2.7 `feedings`

| Field | Type | Constraints / notes |
|---|---|---|
| `id` | uuid | PK |
| `space_id` | uuid | NOT NULL, FK `spaces(id)` ON DELETE CASCADE |
| `child_id` | uuid | NOT NULL, FK `children(id)` ON DELETE CASCADE |
| `method` | text | NOT NULL, CHECK IN (`nursing`, `bottle_breast`, `bottle_formula`) |
| `started_at` | timestamptz | NOT NULL; app blocks >5 minutes in the future (clock skew allowance) |
| `ended_at` | timestamptz | NULL; CHECK `ended_at IS NULL OR ended_at >= started_at`; required when `method = 'nursing'` |
| `left_seconds` | integer | NOT NULL DEFAULT 0, CHECK 0-21600 |
| `right_seconds` | integer | NOT NULL DEFAULT 0, CHECK 0-21600 |
| `bottle_ml` | integer | NULL, CHECK 1-2000 |
| `milk_item_id` | uuid | NULL, FK `milk_items(id)` ON DELETE SET NULL; only for `bottle_breast` |
| `note` | text | NULL, max 500 characters |
| audit fields | | `created_by`, `updated_by`, `created_at`, `updated_at`, `deleted_at` |

Cross-field checks:
- `method = 'nursing'`: `bottle_ml IS NULL`, `milk_item_id IS NULL`, `left_seconds + right_seconds BETWEEN 1 AND 28800`.
- `method IN ('bottle_breast','bottle_formula')`: `bottle_ml IS NOT NULL`, `left_seconds = 0`, `right_seconds = 0`.
- `method = 'bottle_formula'`: `milk_item_id IS NULL`.
- A feeding linked to a milk item records the bottle volume and transitions that milk item to `used` (or `discarded` if leftover) in the same local transaction.

Access: members SELECT/INSERT/UPDATE (soft delete). No hard delete for authenticated. Indexes: `(space_id, child_id, started_at DESC) WHERE deleted_at IS NULL`; `(child_id, method, started_at DESC) WHERE deleted_at IS NULL`.

### 2.8 `pump_sessions`

| Field | Type | Constraints / notes |
|---|---|---|
| `id` | uuid | PK |
| `space_id`, `child_id` | uuid | NOT NULL, FKs as above |
| `started_at` | timestamptz | NOT NULL |
| `ended_at` | timestamptz | NULL, CHECK `ended_at IS NULL OR ended_at >= started_at` |
| `left_ml` | integer | NOT NULL DEFAULT 0, CHECK 0-1000 |
| `right_ml` | integer | NOT NULL DEFAULT 0, CHECK 0-1000 |
| `note` | text | NULL, max 500 characters |
| audit fields | | `created_by`, `updated_by`, `created_at`, `updated_at`, `deleted_at` |

- CHECK `left_ml + right_ml BETWEEN 1 AND 2000`.
- Access: members SELECT/INSERT/UPDATE (soft delete). Index `(child_id, started_at DESC) WHERE deleted_at IS NULL`.

### 2.9 `diaper_changes`

| Field | Type | Constraints / notes |
|---|---|---|
| `id` | uuid | PK |
| `space_id`, `child_id` | uuid | NOT NULL, FKs as above |
| `occurred_at` | timestamptz | NOT NULL |
| `kind` | text | NOT NULL, CHECK IN (`wet`, `dirty`, `mixed`) |
| `note` | text | NULL, max 500 characters |
| audit fields | | `created_by`, `updated_by`, `created_at`, `updated_at`, `deleted_at` |

Access: members SELECT/INSERT/UPDATE. Index `(child_id, occurred_at DESC) WHERE deleted_at IS NULL`.

### 2.10 `sleep_sessions`

| Field | Type | Constraints / notes |
|---|---|---|
| `id` | uuid | PK |
| `space_id`, `child_id` | uuid | NOT NULL, FKs as above |
| `started_at` | timestamptz | NOT NULL |
| `ended_at` | timestamptz | NULL; NULL means the sleep timer is active |
| `note` | text | NULL, max 500 characters |
| audit fields | | `created_by`, `updated_by`, `created_at`, `updated_at`, `deleted_at` |

- CHECK `ended_at IS NULL OR ended_at > started_at`.
- Partial unique index on `(child_id) WHERE ended_at IS NULL AND deleted_at IS NULL`: at most one active sleep per child.
- The active sleep is synced so either caregiver can stop it. If a completion would exceed 24 hours, the app asks the parent to review the end time instead of silently saving an obviously stale timer; the value is not medically judged.
- Access: members SELECT/INSERT/UPDATE. Index `(child_id, started_at DESC) WHERE deleted_at IS NULL`.

### 2.11 `growth_measurements`

| Field | Type | Constraints / notes |
|---|---|---|
| `id` | uuid | PK |
| `space_id`, `child_id` | uuid | NOT NULL, FKs as above |
| `measured_on` | date | NOT NULL; trigger requires `measured_on >= child.birth_date` AND `measured_on <= current_date` |
| `weight_g` | integer | NULL, CHECK 200-30000 |
| `length_mm` | integer | NULL, CHECK 250-1200 |
| `head_mm` | integer | NULL, CHECK 200-650 |
| `note` | text | NULL, max 500 characters |
| audit fields | | `created_by`, `updated_by`, `created_at`, `updated_at`, `deleted_at` |

- CHECK at least one of `weight_g`, `length_mm`, `head_mm` is NOT NULL.
- Access: members SELECT/INSERT/UPDATE. Index `(child_id, measured_on ASC) WHERE deleted_at IS NULL`.
- Chart values are derived, never stored: age on `measured_on`, LMS lookup, z-score, percentile. See [contracts/growth-calculation.md](./contracts/growth-calculation.md).

### 2.12 `milestone_achievements`

| Field | Type | Constraints / notes |
|---|---|---|
| `id` | uuid | PK |
| `space_id`, `child_id` | uuid | NOT NULL, FKs as above |
| `milestone_key` | text | NOT NULL, CHECK length 1-80 and matches `^[a-z0-9_]+$`; must exist in the bundled catalogue version for the app |
| `achieved_on` | date | NOT NULL; trigger requires `achieved_on >= child.birth_date` AND `achieved_on <= current_date` |
| `note` | text | NULL, max 500 characters |
| `photo_storage_path` | text | NULL, length 1-300; set only after a successful upload |
| `photo_uploaded_at` | timestamptz | NULL; CHECK `(photo_storage_path IS NULL) = (photo_uploaded_at IS NULL)` |
| audit fields | | `created_by`, `updated_by`, `created_at`, `updated_at`, `deleted_at` |

- Partial unique index on `(child_id, milestone_key) WHERE deleted_at IS NULL`: at most one active achievement per child per milestone. After soft delete, the milestone can be checked again.
- Access: members SELECT/INSERT/UPDATE. Photo binaries live in Supabase Storage; only metadata and path are synced. See [contracts/storage-and-photos.md](./contracts/storage-and-photos.md).
- Index `(child_id, achieved_on ASC) WHERE deleted_at IS NULL` for the timeline.

### 2.13 `milk_items`

| Field | Type | Constraints / notes |
|---|---|---|
| `id` | uuid | PK |
| `space_id`, `child_id` | uuid | NOT NULL, FKs as above |
| `pump_session_id` | uuid | NULL, FK `pump_sessions(id)` ON DELETE SET NULL |
| `volume_ml` | integer | NOT NULL, CHECK 1-1000 |
| `expressed_at` | timestamptz | NOT NULL; app blocks >5 minutes in the future |
| `location` | text | NOT NULL, CHECK IN (`fridge`, `freezer`) |
| `status` | text | NOT NULL DEFAULT `stored`, CHECK IN (`stored`, `thawing`, `thawed`, `used`, `discarded`) |
| `thaw_started_at` | timestamptz | NULL; set when a frozen item moves to the fridge |
| `thawed_at` | timestamptz | NULL; set when the parent confirms the item is completely thawed |
| `ended_at` | timestamptz | NULL; set when status becomes `used` or `discarded` |
| `note` | text | NULL, max 200 characters |
| audit fields | | `created_by`, `updated_by`, `created_at`, `updated_at`, `deleted_at` |

State consistency CHECKs:
- `status = 'stored'`: `thaw_started_at`, `thawed_at`, `ended_at` are all NULL; `location` is `fridge` or `freezer`.
- `status = 'thawing'`: `location = 'fridge'`, `thaw_started_at IS NOT NULL`, `thawed_at IS NULL`, `ended_at IS NULL`.
- `status = 'thawed'`: `location = 'fridge'`, `thaw_started_at IS NOT NULL`, `thawed_at IS NOT NULL`, `ended_at IS NULL`, `thawed_at >= thaw_started_at`.
- `status IN ('used','discarded')`: `ended_at IS NOT NULL`.
- `thawed_at IS NULL OR thaw_started_at IS NOT NULL`; when both present, `thawed_at >= thaw_started_at`.

State machine (enforced by a `BEFORE UPDATE` trigger plus domain tests):

```text
stored (fridge)  -> used | discarded
stored (freezer) -> thawing (location=fridge, thaw_started_at=now) | discarded
thawing          -> thawed (thawed_at=now) | discarded
thawed           -> used | discarded
used/discarded   -> terminal (soft delete only)
```

- No transition to `freezer` or `stored` from `thawing`, `thawed`, `used`, or `discarded`: thawed human milk is never refrozen.
- A direct jump from `stored (freezer)` to `thawed` is rejected; the parent confirms the move to fridge, then confirms complete thaw. A mistaken action within the undo window reverses to the previous state.
- Use-by guidance is derived in the UI/domain layer from `expressed_at`, `location`, `status`, `thaw_started_at`, `thawed_at`, and the cited CDC content version. It is not stored as a column.
- Access: members SELECT/INSERT/UPDATE (soft delete). Index `(child_id, status, location, expressed_at ASC) WHERE deleted_at IS NULL`.
- `feedings.milk_item_id` references this table. When a milk item is used for a feeding, the feeding insert/update and item update happen in one local transaction and sync as queued mutations; both converge under server-authoritative last-write-wins.

## 3. Local-Only Tables (SQLite through PowerSync, never synced)

### 3.1 `local_preferences`

| Field | Type | Constraints / notes |
|---|---|---|
| `key` | text | PK |
| `value_json` | text | NOT NULL, valid JSON |
| `updated_at` | text | NOT NULL, ISO UTC |

Known keys and validation (enforced by Zod):

- `theme_mode`: `system | day | dark | night`
- `locale`: `id | en`
- `active_child_id`: uuid string or null
- `onboarding_complete`: boolean
- `last_bottle_type`: `bottle_breast | bottle_formula`
- `last_bottle_ml`: integer 1-2000
- `thaw_lead_minutes`: integer 60-1440 or null (US8)
- `notification_education_shown`: boolean
- `ads_explanation_acknowledged_version`: integer >= 0 or absent; set to the current explanation version when the parent completes the in-app "Kenapa ada iklan" explanation before the first allowed ad surface. Not child data and not synced.

### 3.2 `local_active_timers`

| Field | Type | Constraints / notes |
|---|---|---|
| `id` | text | PK, UUIDv7 |
| `child_id` | text | NOT NULL |
| `kind` | text | NOT NULL, CHECK IN (`nursing`, `pump`) |
| `started_at` | text | NOT NULL, ISO UTC |
| `active_side` | text | NULL, CHECK IN (`left`, `right`); NULL for pump |
| `left_seconds` | integer | NOT NULL DEFAULT 0, CHECK >= 0 |
| `right_seconds` | integer | NOT NULL DEFAULT 0, CHECK >= 0 |
| `updated_at` | text | NOT NULL, ISO UTC |

- UNIQUE `(child_id, kind)`: one active nursing timer and one active pump timer per child.
- Written and updated locally only. Finishing writes a synced `feedings` or `pump_sessions` row and deletes the timer in one transaction; discarding deletes the timer.

### 3.3 `local_reminders`

| Field | Type | Constraints / notes |
|---|---|---|
| `id` | text | PK, UUIDv7 |
| `space_id` | text | NOT NULL; used to purge reminders on membership removal |
| `child_id` | text | NOT NULL |
| `kind` | text | NOT NULL, CHECK IN (`pump_interval`, `milk_fixed_times`, `milk_gap`, `medicine`) |
| `title` | text | NULL; required 1-60 characters for `medicine`, optional for others (max 60) |
| `times_local_json` | text | NULL; JSON array of 1-8 `HH:mm` strings (24-hour); required for `milk_fixed_times` and `medicine`, null otherwise |
| `interval_minutes` | integer | NULL, CHECK 30-720; required for `pump_interval`, null otherwise |
| `gap_minutes` | integer | NULL, CHECK 15-720; required for `milk_gap`, null otherwise |
| `days_of_week_json` | text | NULL; JSON array of unique integers 0-6 (0 = Sunday); only for `medicine`; NULL means every day |
| `enabled` | integer | NOT NULL DEFAULT 1, CHECK IN (0, 1) |
| `snoozed_until` | text | NULL, ISO UTC |
| `created_at` | text | NOT NULL, ISO UTC |
| `updated_at` | text | NOT NULL, ISO UTC |

Kind-specific requirements are validated by Zod and by unit tests of the reminder planner. Reminder definitions are device-local and never sync.

### 3.4 `photo_uploads`

| Field | Type | Constraints / notes |
|---|---|---|
| `id` | text | PK, UUIDv7 |
| `space_id` | text | NOT NULL |
| `child_id` | text | NOT NULL |
| `achievement_id` | text | NOT NULL |
| `local_uri` | text | NOT NULL; app-private cache path |
| `storage_path` | text | NOT NULL; format `{space_id}/{child_id}/{achievement_id}/{uuid}.jpg` |
| `state` | text | NOT NULL, CHECK IN (`pending`, `uploading`, `failed`) |
| `attempts` | integer | NOT NULL DEFAULT 0, CHECK >= 0 |
| `last_error` | text | NULL, scrubbed message with no child data |
| `created_at`, `updated_at` | text | NOT NULL, ISO UTC |

- On success: update the synced `milestone_achievements.photo_storage_path` and `photo_uploaded_at`, then delete the queue row and remove the temporary file when it is safe to do so.
- On failure: increment `attempts`, set `state = 'failed'`, store a scrubbed error, and retry on next foreground or connectivity change with exponential backoff (max 5 automatic attempts before manual retry).
- On achievement deletion or membership loss: cancel the upload, delete the queued row, and delete the local file/cache.

### 3.5 `sync_failures`

| Field | Type | Constraints / notes |
|---|---|---|
| `id` | text | PK, UUIDv7 |
| `table_name` | text | NOT NULL |
| `op` | text | NOT NULL, CHECK IN (`PUT`, `PATCH`, `DELETE`) |
| `row_id` | text | NULL |
| `payload_json` | text | NOT NULL; local only, never sent to crash reporting |
| `error_code` | text | NULL |
| `error_message` | text | NOT NULL, scrubbed |
| `created_at` | text | NOT NULL, ISO UTC |
| `resolved_at` | text | NULL, ISO UTC |

- The uploader persists a fatal rejected mutation here before completing the PowerSync transaction, so the queue is not blocked and the failure is visible as a sync issue. Retryable errors throw and stay in the PowerSync queue.
- The UI shows a calm sync-issue banner with a retry/help action. Payloads are never logged or sent to diagnostics.

## 4. Access Control Summary (RLS)

Helper functions (security definer, `SET search_path = ''`, STABLE where possible, execute granted to `authenticated`, revoked from `public` and `anon`):

- `is_space_member(p_space_id uuid)`: exists a `space_members` row for `auth.uid()`.
- `is_space_owner(p_space_id uuid)`: exists a `space_members` row with `role = 'owner'` for `auth.uid()`.

| Table | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `profiles` | own or shared-space member | own row only | own row only | none |
| `spaces` | member | RPC `create_space` only | owner | RPC/Edge cleanup only |
| `space_members` | member | RPC only | RPC only | RPC only |
| `space_invites`, `invite_redemption_attempts` | none | none | none | none |
| `children` | member | owner | owner (incl. soft delete) | none |
| All care, growth, milestone, milk tables | member | member | member (soft delete via update) | none |

All member-scoped policies use both `USING` and `WITH CHECK` with `is_space_member(space_id)`. Triggers reject changing `space_id`, `child_id`, `created_by`, or `created_at` on UPDATE.

## 5. RPC and Edge Function Contract Summary

Full request, response, and error behavior lives in [contracts/data-and-access.md](./contracts/data-and-access.md).

| Name | Kind | Caller | Purpose |
|---|---|---|---|
| `create_space(p_name text)` | RPC, security definer | authenticated | Atomically inserts `spaces` and an `owner` membership; returns the space |
| `create_invite(p_space_id uuid)` | RPC, security definer | owner | Rate-limited invite creation; returns raw code once, stores hash only |
| `revoke_invite(p_invite_id uuid)` | RPC, security definer | owner | Sets `revoked_at` |
| `redeem_invite(p_code text)` | RPC, security definer | authenticated | Validates code, expiry, revocation, rate limits; inserts caregiver membership |
| `remove_space_member(p_space_id uuid, p_user_id uuid)` | RPC, security definer | owner | Removes a caregiver; owner cannot be removed |
| `leave_space(p_space_id uuid)` | RPC, security definer | caregiver | Removes caller's membership; owner blocked until transfer/delete |
| `transfer_ownership(p_space_id uuid, p_new_owner_id uuid)` | RPC, security definer | owner | Atomic demote-then-promote inside one transaction |
| `get_my_space_ids()` | RPC, stable | authenticated | Returns space IDs for the caller; used for revocation reconciliation |
| `delete_space(p_space_id uuid)` | RPC, security definer | owner | Hard-deletes space graph through cascade; invoked by `delete-space` Edge Function so Storage cleanup runs in a controlled flow |
| `delete-space` | Edge Function | authenticated owner | Verifies caller, invokes `delete_space`, removes Storage objects under `{space_id}/` |
| `delete-account` | Edge Function | authenticated | Blocks when caller owns a space with remaining data; otherwise deletes auth user and profile via admin API |

## 6. PowerSync Sync Streams

The sync configuration lives in `powersync/sync-config.yaml` and is validated by the local verification scripts. It uses Sync Streams edition 3 for PowerSync Cloud instances:

```yaml
config:
  edition: 3

streams:
  user_profile:
    auto_subscribe: true
    query: |
      SELECT user_id AS id, user_id, display_name, created_at, updated_at
      FROM profiles
      WHERE user_id::text = auth.user_id()

  space:
    auto_subscribe: true
    with:
      user_spaces: |
        SELECT space_id
        FROM space_members
        WHERE user_id::text = auth.user_id()
    queries:
      - SELECT * FROM spaces WHERE id IN user_spaces
      - SELECT space_id::text || '.' || user_id::text AS id, space_id, user_id, role, joined_at FROM space_members WHERE space_id IN user_spaces
      - SELECT user_id AS id, user_id, display_name, created_at, updated_at FROM profiles WHERE user_id IN (SELECT user_id FROM space_members WHERE space_id IN user_spaces)
      - SELECT * FROM children WHERE space_id IN user_spaces
      - SELECT * FROM feedings WHERE space_id IN user_spaces
      - SELECT * FROM pump_sessions WHERE space_id IN user_spaces
      - SELECT * FROM diaper_changes WHERE space_id IN user_spaces
      - SELECT * FROM sleep_sessions WHERE space_id IN user_spaces
      - SELECT * FROM growth_measurements WHERE space_id IN user_spaces
      - SELECT * FROM milestone_achievements WHERE space_id IN user_spaces
      - SELECT * FROM milk_items WHERE space_id IN user_spaces
```

- PowerSync requires a text `id` column on every synced table. `profiles` and `space_members` keep their Postgres primary keys (`user_id`, and `(space_id, user_id)`) and expose a synthetic local `id` through the aliases above. The uploader maps `profiles` writes back to `user_id`; `space_members` is read-only on the client.
- Soft-deleted rows are intentionally included; the client filters them at query time so deletes propagate.
- `space_invites`, `invite_redemption_attempts`, and all local-only tables are excluded from replication and sync config.
- On membership removal, the next sync no longer returns the space stream data for that user. Client reconciliation via `get_my_space_ids()` is a second line of defense and explicitly wipes local rows, cached photos, and local reminders for lost spaces.
- The implementation lives in `powersync/sync-config.yaml` and is checked locally by `pnpm powersync:validate` and `tests/contracts/schema-contract.test.ts`.

## 7. Content Data (Bundled, Not Synced)

Bundled content files live under `src/content/` with source artifacts in `content-sources/`:

- **WHO growth LMS tables**: six datasets (weight-for-age, length-for-age, head circumference-for-age; boys and girls), ages 0-36 months, each point `{ ageMonths, l, m, s }` after verifying WHO granularity (see [contracts/growth-calculation.md](./contracts/growth-calculation.md)). Metadata: publisher, title, indicator, version or publication date, URL, retrievedAt, sha256, license note.
- **CDC milestone catalogue**: checklist ages 2, 4, 6, 9, 12, 15, 18, 24, 30, 36 months; categories; stable key; source English text; reviewed Indonesian text; reviewer name and review date; source URL and page review/update dates.
- **CDC milk storage guidance**: rules for freshly expressed and thawed milk, fridge, freezer, room temperature, leftover handling, no refreezing; source page update date and PDF date; reviewed Indonesian wording.
- **Attribution manifest**: rendered on the "Sumber & metode" screen and inline citations.

## 7A. Monetization and Ads Data

- **No child or family data in ads**: `children`, `feedings`, `pump_sessions`, `diaper_changes`, `sleep_sessions`, `growth_measurements`, `milestone_achievements`, `milk_items`, `spaces`, `space_members`, `profiles`, and photo paths/URLs are not inputs to any ad request, ad targeting, or ad SDK callback. See `contracts/ads-and-monetization.md`.
- **Ad consent**: managed by the Google UMP SDK in platform storage. The app records only `local_preferences.ads_explanation_acknowledged_version` (device-local). No ad consent state is stored in Postgres or synced between devices.
- **Ad configuration**: AdMob app IDs, ad unit IDs, test device IDs, and blocked categories are build/console configuration, not database rows.
- **Premium (post-launch, not in v1.0)**: future tables such as `subscriptions`/`entitlements` are added only by the premium spec. No premium columns or tables are created in this feature.
- **Future social sharing (post-v1.0, not in v1.0)**: new tables for shared moments, circles, reactions, comments, and moderation are added only by a later spec; existing child health tables get no public visibility flags now.

## 8. Derived Read Models (Not Stored)

| Read model | Inputs | Rules |
|---|---|---|
| Today summary | `feedings`, `pump_sessions`, `diaper_changes`, `sleep_sessions`, `local_active_timers` | Latest non-deleted entry per type for the active child; active sleep is `sleep_sessions` with `ended_at IS NULL`; local day boundaries use the device timezone |
| Firsts timeline | `milestone_achievements` + bundled catalogue | Join by `milestone_key`; order by `achieved_on`, then `created_at`; age shown from `child.birth_date` |
| Growth chart series | `growth_measurements` + WHO LMS content + `children` | Age on `measured_on`; per-indicator points; see growth contract |
| Reminder next occurrences | `local_reminders` + synced care logs + `local_preferences.thaw_lead_minutes` + milk items for US8 | See [contracts/reminder-scheduling.md](./contracts/reminder-scheduling.md) |
| Stash use-first list | `milk_items` + CDC guidance content | Stored items only, sorted by expressed time ascending; derived guidance label never "safe/unsafe" |
| Space list and role | `spaces`, `space_members`, `profiles` | Active child from `local_preferences` must belong to a current space |
| Membership reconciliation | `get_my_space_ids()` RPC + local `spaces` | Any local space absent from the RPC result is wiped locally |

## 9. Deletion and Retention Behavior

- **Soft delete**: every user-deletable domain row sets `deleted_at`; queries hide it; sync propagates it; history is retained for other space members.
- **Caregiver leaves or deletes account**: membership row is removed; records remain with `created_by`/`updated_by` set to NULL if the profile is deleted; UI shows "Anggota yang keluar".
- **Owner deletes space**: `delete-space` Edge Function removes Storage objects under the space prefix, then `delete_space` cascades spaces, memberships, children, logs, measurements, achievements, and milk items. Invites cascade. Active data is gone; provider backups follow documented retention.
- **Owner deletes account**: blocked while the user owns any space until ownership is transferred or each owned space is deleted. Then auth user deletion cascades profile and memberships and nulls creator references in other spaces.
- **Sign-out**: client wipes local SQLite database, SecureStore session keys, cached photos, and local reminders after server session revocation.
