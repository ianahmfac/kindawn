---

description: "Task list for Kindawn MVP implementation"
---

# Tasks: Kindawn MVP

**Input**: Design documents from `specs/001-kindawn-mvp/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Required by the Kindawn Constitution. Every user story starts with failing domain or database tests, then implementation, then component/integration verification. No story is done without its checkpoint evidence.

**Organization**: Tasks are grouped by user story priority so each story delivers a testable increment. Field constraints are cited from `data-model.md` as `Table.field`; canonical definitions live there and are not duplicated here.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on incomplete tasks)
- **[Story]**: User story label (`US1` through `US8`); omitted in Setup, Foundational, and Polish phases
- Exact file paths are relative to the repository root

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Scaffold the Expo SDK 58 app, tooling, design tokens, i18n, and safety helpers. No user story starts until Setup and Foundational phases are complete.

- [x] T001 Scaffold the Expo SDK 58 TypeScript strict app at the repository root while preserving `.specify/`, `.opencode/`, `specs/`, and `docs/` (scaffold into a temporary directory and merge app files if the generator refuses a non-empty directory); enable Expo Router, set `packageManager` and `.nvmrc` to Node 26, and create `app.config.ts` with placeholder identifiers and `src/app/_layout.tsx`.
- [x] T002 [P] Configure EAS development, preview, and production profiles in `eas.json`, add `expo-dev-client`, runtime version policy keyed to app version, `.env.example`, and `scripts/verify-env.mjs`; document required accounts and secret locations in `docs/TECH_STACK.md`.
- [x] T003 [P] Configure ESLint (`eslint-config-expo`), Prettier, strict `tsconfig.json` with `@/*` path alias, and local scripts in `package.json` (`lint`, `format:check`, `typecheck`, `verify`). No hosted CI or GitHub Actions workflow (owner decision 2026-12-30).
- [x] T004 [P] Configure Jest with `jest-expo` and React Native Testing Library in `jest.config.js` and `jest.setup.ts`; add Maestro directory `.maestro/`, pgTAP test helper `supabase/tests/helpers.sql`, Deno test config `supabase/functions/deno.json`, and scripts `test`, `test:db`, `test:functions`, `test:e2e`, `verify`, `verify:all` in `package.json`.
- [x] T005 [P] Implement design tokens, day/dark/night themes, theme provider, and font loading from `DESIGN.md` in `src/design/tokens.ts`, `src/design/themes.ts`, `src/design/ThemeProvider.tsx`, `src/design/useTheme.ts`, and `assets/fonts/` with OFL license files; add a token contrast unit test in `src/design/tokens.test.ts`.
- [x] T006 [P] Set up i18n and locale-aware formatting in `src/i18n/index.ts`, `src/i18n/locales/id.json`, `src/i18n/locales/en.json`, and `src/lib/format.ts` using `i18next`, `react-i18next`, `expo-localization`, and `Intl`; add tests for date, number, duration, and unit formatting.
- [x] T007 [P] Implement core helpers in `src/lib/id.ts` (UUIDv7), `src/lib/clock.ts` (injectable clock), `src/lib/result.ts`, and `src/domain/age/` (local day bounds, completed months, ages in days, DST-safe date utilities) with unit tests `src/domain/age/*.test.ts`.
- [x] T008 [P] Create content provenance types and validation helpers in `src/content/provenance.ts` and `src/content/provenance.test.ts`, plus `content-sources/README.md` describing source artifacts, checksums, transformation scripts, and reviewer metadata.
- [x] T009 [P] Implement privacy-safe diagnostics in `src/services/diagnostics.ts` (no child data in messages, redaction helper, no-op default) with tests `src/services/diagnostics.test.ts`, and create `docs/verification/device-matrix.md` from the matrix in `quickstart.md`.

**Checkpoint**: Development build runs with theming, i18n, tests, lint, typecheck, and local verification scripts.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Backend schema and authorization, sync configuration, local database, uploader, auth, onboarding, app shell, and design primitives. Every user story depends on this phase.

**Critical**: Do not start a user story until T010-T028 are complete and the Checkpoint Foundation is validated.

### Backend Schema, Security, and Sync Configuration

- [x] T010 Create `supabase/migrations/202612290001_identity_family.sql` for `profiles`, `spaces`, `space_members`, and `children` with all constraints and indexes from `data-model.md` (`profiles.user_id`, `profiles.display_name`, `spaces.id`, `spaces.name`, `spaces.created_by`, `space_members.space_id`, `space_members.user_id`, `space_members.role`, `space_members.joined_at`, `children.id`, `children.space_id`, `children.name`, `children.birth_date`, `children.due_date`, `children.sex_for_growth`, `children.timezone`), plus trigger functions `set_audit_fields`, `enforce_immutable_columns`, `validate_child_dates`, and the single-owner partial unique index.
- [x] T011 Create `supabase/migrations/202612290002_care.sql` for `feedings`, `pump_sessions`, `diaper_changes`, and `sleep_sessions` with constraints, cross-field CHECKs, partial unique active-sleep index, audit fields, and indexes from `data-model.md` (`feedings.id`, `feedings.space_id`, `feedings.child_id`, `feedings.method`, `feedings.started_at`, `feedings.ended_at`, `feedings.left_seconds`, `feedings.right_seconds`, `feedings.bottle_ml`, `feedings.note`; `pump_sessions.started_at`, `pump_sessions.ended_at`, `pump_sessions.left_ml`, `pump_sessions.right_ml`, `pump_sessions.note`; `diaper_changes.occurred_at`, `diaper_changes.kind`, `diaper_changes.note`; `sleep_sessions.started_at`, `sleep_sessions.ended_at`, `sleep_sessions.note`); leave `feedings.milk_item_id` without its foreign key until T013.
- [x] T012 Create `supabase/migrations/202612290003_growth_milestones.sql` for `growth_measurements` and `milestone_achievements` with all constraints, indexes, and triggers from `data-model.md` (`growth_measurements.measured_on`, `growth_measurements.weight_g`, `growth_measurements.length_mm`, `growth_measurements.head_mm`, `growth_measurements.note`; `milestone_achievements.milestone_key`, `milestone_achievements.achieved_on`, `milestone_achievements.note`, `milestone_achievements.photo_storage_path`, `milestone_achievements.photo_uploaded_at`) including date checks against `children.birth_date`.
- [x] T013 Create `supabase/migrations/202612290004_milk_items.sql` for `milk_items` with all state-consistency CHECKs, the `enforce_milk_transition` trigger, and indexes from `data-model.md` (`milk_items.pump_session_id`, `milk_items.volume_ml`, `milk_items.expressed_at`, `milk_items.location`, `milk_items.status`, `milk_items.thaw_started_at`, `milk_items.thawed_at`, `milk_items.ended_at`, `milk_items.note`), and add the `feedings.milk_item_id` foreign key to `milk_items(id)` ON DELETE SET NULL in the same migration.
- [x] T014 Implement helper functions `is_space_member` and `is_space_owner` and all RLS policies, grants, and revokes from `data-model.md` section 4 and `contracts/data-and-access.md` section 1 in `supabase/migrations/202612290005_rls.sql`; add baseline pgTAP tests `supabase/tests/001_rls_baseline.test.sql` for anonymous denial, cross-space denial, member CRUD, owner-only `children` writes, no hard deletes, and immutable audit columns.
- [x] T015 Implement `create_space` security-definer RPC (profile fallback, space insert, owner membership insert in one transaction, fixed empty `search_path`) in `supabase/migrations/202612290006_create_space.sql` with pgTAP tests `supabase/tests/002_create_space.test.sql`.
- [x] T016 Create private Storage bucket `milestone-photos` with 5 MB limit, allowed MIME type `image/jpeg`, and membership-scoped Storage policies using `is_space_member` in `supabase/migrations/202612290007_storage.sql`, following `contracts/storage-and-photos.md` sections 1-2.
- [x] T017 [P] Write `powersync/sync-config.yaml` with the `user_profile` and `space` bucket definitions from `data-model.md` section 6 and `scripts/validate-powersync.sh`; verify `space_invites`, `invite_redemption_attempts`, and local-only tables are excluded.
- [x] T018 Build the synced Drizzle schema in `src/db/schema.ts` from `data-model.md` sections 2.1-2.13, infer `DrizzleAppSchema`, and add the schema contract test `tests/contracts/schema-contract.test.ts` covering Postgres migrations, Drizzle columns/enums, sync config coverage, and excluded server/local tables.
- [x] T019 Build the `localOnly` Drizzle tables and Zod schemas in `src/db/local-schema.ts` from `data-model.md` section 3 (`local_preferences.key`, `local_preferences.value_json`, `local_preferences.updated_at`, `local_preferences.theme_mode`, `local_preferences.locale`, `local_preferences.active_child_id`, `local_preferences.onboarding_complete`, `local_preferences.last_bottle_type`, `local_preferences.last_bottle_ml`, `local_preferences.thaw_lead_minutes`, `local_preferences.notification_education_shown`, `local_preferences.ads_explanation_acknowledged_version`; `local_active_timers.child_id`, `local_active_timers.kind`, `local_active_timers.started_at`, `local_active_timers.active_side`, `local_active_timers.left_seconds`, `local_active_timers.right_seconds`; `local_reminders.space_id`, `local_reminders.child_id`, `local_reminders.kind`, `local_reminders.title`, `local_reminders.times_local_json`, `local_reminders.interval_minutes`, `local_reminders.gap_minutes`, `local_reminders.days_of_week_json`, `local_reminders.enabled`, `local_reminders.snoozed_until`; `photo_uploads.space_id`, `photo_uploads.child_id`, `photo_uploads.achievement_id`, `photo_uploads.local_uri`, `photo_uploads.storage_path`, `photo_uploads.state`, `photo_uploads.attempts`, `photo_uploads.last_error`; `sync_failures.table_name`, `sync_failures.op`, `sync_failures.row_id`, `sync_failures.payload_json`, `sync_failures.error_code`, `sync_failures.error_message`) with tests `src/db/local-schema.test.ts`.

### Local Database, Uploader, and Sync Lifecycle

- [x] T020 Create the PowerSync + Drizzle client in `src/db/client.ts`, typed query helpers in `src/db/queries/index.ts`, local preference store in `src/db/local-preferences.ts`, and initialization tests with an in-memory or test SQLite database.
- [x] T021 Implement the sequential uploader in `src/services/sync/uploader.ts` following `contracts/data-and-access.md` section 4: verify returned rows for PUT/PATCH, classify retryable versus fatal errors, persist fatal errors to `sync_failures` before completing the transaction, invalidate credentials on auth errors, and never log payloads; add unit tests `src/services/sync/uploader.test.ts` with a mocked Supabase client.
- [x] T022 Implement sync lifecycle and status in `src/services/sync/lifecycle.ts` and `src/services/sync/status.ts` (connect after auth, disconnect and wipe hooks on sign-out, expose offline/syncing/synced/failed/pending states) and the `SyncBanner` primitive in `src/components/SyncBanner.tsx`; add tests `src/services/sync/status.test.ts`.
- [x] T023 Implement Supabase client and auth service in `src/services/supabase.ts` and `src/services/auth.ts` with native Apple and Google ID-token exchange, email OTP request/verify, chunked `expo-secure-store` session storage, and session provider `src/features/auth/SessionProvider.tsx`; add adapter tests `src/services/auth.test.ts` (no real network).

### Onboarding, App Shell, and Design Primitives

- [x] T024 Create auth routes `src/app/(auth)/sign-in.tsx`, `src/app/(auth)/verify-email.tsx`, and route gating in `src/app/_layout.tsx` (protected and onboarding-only groups, loading state, localized errors); add RNTL tests `src/features/auth/__tests__/sign-in.test.tsx`.
- [x] T025 Build onboarding routes `src/app/(onboarding)/profile.tsx`, `create-space.tsx`, `child.tsx`, and `ready.tsx` with the adult (18+) acknowledgement from FR-001, child form validation from `data-model.md` (`children.name`, `birth_date`, `due_date`, `sex_for_growth`, `timezone`), `create_space` RPC integration, local child insert, active-child preference, and the "untuk kurva pertumbuhan WHO" helper copy; add validation and flow tests `src/features/onboarding/__tests__/onboarding.test.tsx`.
- [x] T026 Create the tab shell `src/app/(tabs)/_layout.tsx`, initial real screens for Today, Growth, Firsts, and More with honest empty states, the child switcher component, and route wiring in `src/app/(tabs)/index.tsx`, `growth.tsx`, `firsts.tsx`, `more.tsx` (More includes a reserved, clearly separated "Untuk Orang Tua" section shell that is empty until US7); add tests `src/components/__tests__/ChildSwitcher.test.tsx`.
- [x] T027 Build shared design primitives from `DESIGN.md` in `src/components/` (Screen, Button, IconButton, PressableScale, Sheet, Field, Stepper, Toast/Undo provider, EmptyState, ListRow, ChildSwitcher, ThemeToggle) using tokens only; add component tests covering 44 pt / 48 dp minimum targets, night-mode 64 pt primary targets, disabled and pressed states, and accessible names.
- [x] T028 Create test fixtures and harness in `tests/fixtures/` (fake clock, user/space/child/entry factories, local DB fixture, mock Supabase client) and document how tests run in `tests/fixtures/README.md`.

**Checkpoint**: Foundation ready. A signed-in user can complete onboarding, has a synced family space and child, sees the tab shell, and local data infrastructure is tested. All user stories can now begin.

> Implementation note (2026-12-30): T010-T028 are implemented and `pnpm verify` passes (24 suites, 116 tests plus sync-config validation). The pgTAP files are written but `pnpm test:db` has not been executed yet because Docker/Postgres is not available on the current machine; run it before the US2 backend checkpoint. See `docs/verification/phase2-foundational.md`.

---

## Phase 3: User Story 1 - Catat perawatan harian dalam satu atau dua ketukan (Priority: P1)

**Goal**: A parent can log feeding, pumping, diapers, and sleep offline in at most two taps on the common path, with no keyboard, night mode, undo, and crash-safe timers.

**Independent Test**: Complete Scenario A in `quickstart.md` on one device in airplane mode.

### Tests and Domain Logic for US1

- [x] T029 [US1] Write failing domain tests `src/domain/care/*.test.ts` for care input validation, timer math and side switching, quick-log defaults, and local-day grouping, citing rules for `feedings.method`, `feedings.started_at`, `feedings.ended_at`, `feedings.left_seconds`, `feedings.right_seconds`, `feedings.bottle_ml`, `pump_sessions.left_ml`, `pump_sessions.right_ml`, `diaper_changes.kind`, `diaper_changes.occurred_at`, `sleep_sessions.started_at`, and `sleep_sessions.ended_at` from `data-model.md`.
- [x] T030 [US1] Implement pure care domain functions in `src/domain/care/` (validation, timer math, last-used defaults, duration and volume presets, local-day grouping) and pass T029 tests without adding medical thresholds.
- [x] T031 [US1] Implement persisted local timer operations in `src/db/local-timers.ts` for nursing and pumping timers (start, side switch, pause-safe updates, finish into a synced feeding or pump row, discard, recovery after app kill), citing `local_active_timers.child_id`, `local_active_timers.kind`, `local_active_timers.started_at`, `local_active_timers.active_side`, `local_active_timers.left_seconds`, `local_active_timers.right_seconds`; add tests `src/db/local-timers.test.ts`.
- [x] T032 [US1] Implement care write and query modules in `src/db/mutations/care.ts` and `src/db/queries/care.ts` for feeding, pumping, diaper, and sleep create/edit/soft-delete with UUIDv7 IDs, Zod validation, and snapshot-based undo; cite `feedings.note`, `pump_sessions.note`, `diaper_changes.note`, `sleep_sessions.note`, and the soft-delete `deleted_at` rule; add tests `src/db/mutations/care.test.ts`.

### UI and Interactions for US1

- [x] T033 [US1] Build the Today screen in `src/app/(tabs)/index.tsx` and `src/features/care/TodayScreen.tsx` with latest feeding/pumping/diaper/sleep summary, active sleep banner, quick-action row, chronological local-day timeline, author labels, sync pending indicator, empty state, and accessible names; add tests `src/features/care/__tests__/TodayScreen.test.tsx`.
- [x] T034 [US1] Build the bottle quick-log sheet in `src/app/log/bottle.tsx` and `src/features/care/BottleSheet.tsx` with breast-milk/formula toggle, volume presets and stepper, remembered last-used defaults (`local_preferences.last_bottle_type` and `local_preferences.last_bottle_ml`), optional custom keypad, one-tap save with Undo, and no keyboard on the common path; add tests `src/features/care/__tests__/BottleSheet.test.tsx` proving the two-tap path.
- [ ] T035 [US1] Build nursing and pumping timer screens in `src/app/log/nursing.tsx`, `src/app/log/pump.tsx`, and `src/features/care/timers/` with one-tap side switch, per-side elapsed time, finish and discard, pump volume per side, and timer restore after app kill; add tests `src/features/care/__tests__/timers.test.tsx` and cite timer fields from T031.
- [ ] T036 [US1] Build diaper quick actions and sleep logging in `src/features/care/DiaperSheet.tsx`, `src/features/care/SleepSheet.tsx`, `src/app/log/diaper.tsx`, and `src/app/log/sleep.tsx`: one-tap wet/dirty/mixed with Undo, sleep start/stop, manual time adjustment, shared active sleep for all space members, and a calm review when a stopped sleep exceeds 24 hours; add tests `src/features/care/__tests__/diaper-sleep.test.tsx`.
- [ ] T037 [US1] Implement log detail, edit, delete, and undo integration in `src/features/care/LogDetailSheet.tsx` and `src/features/care/UndoProvider.tsx` (at least 5-second undo window, snapshot restore, cancels or reverses unsynced writes, soft delete after commit); add tests `src/features/care/__tests__/undo.test.tsx`.
- [ ] T038 [US1] Complete night mode for Today, quick-log sheets, active timers, and log detail in `src/features/care/night/` and theme-aware component variants: low-glare palette, primary controls at least 64 pt tall on phones, reduced secondary content, preserved summary and all logging actions, persisted `local_preferences.theme_mode`, and verified one-handed reach at phone and tablet widths; no ad slot may render in night mode (ad components arrive in US7 and must unmount immediately when night mode activates); add layout tests `src/features/care/__tests__/night-mode.test.tsx`.
- [ ] T039 [US1] Add Maestro flow `.maestro/us1_offline_daily_care.yaml` covering seeded launch, bottle quick log, diaper log and undo, night mode toggle, and timer finish with stable `testID`/accessibility labels; run it on an iOS simulator and an Android emulator.
- [ ] T040 [US1] Verify Scenario A in `quickstart.md`: offline app relaunch, airplane-mode logging, app-kill timer recovery, active sleep across a second member, 200% text, VoiceOver/TalkBack, and day/night screenshots on phone and tablet; record evidence and fixes in `docs/verification/us1-daily-care.md`.

**Checkpoint**: US1 works on one device offline and meets tap, undo, timer, night-mode, and accessibility requirements.

---

## Phase 4: User Story 2 - Ruang keluarga bersama untuk kedua orang tua dan pengasuh (Priority: P1)

**Goal**: Owners invite caregivers with single-use codes, both devices share one space with reliable sync, roles and ownership are enforced, and removed members lose access plus local data.

**Independent Test**: Complete Scenario B in `quickstart.md` with two physical devices and check the pgTAP suite.

### Database and API for US2

- [ ] T041 [US2] Write failing pgTAP tests `supabase/tests/010_family_access.test.sql` for the full RLS and RPC matrix in `contracts/data-and-access.md` section 6: invite create/redeem/expire/revoke/rate-limit, roles, cross-space denial, remove member, leave space, transfer ownership, and audit behavior.
- [ ] T042 [US2] Implement `create_invite`, `revoke_invite`, `redeem_invite`, `remove_space_member`, `leave_space`, `transfer_ownership`, and `get_my_space_ids` in `supabase/migrations/202612290008_family_rpcs.sql` with hashing, row locks, rate limiting, single-owner swap order, stable error tokens, and fixed empty `search_path`; cite `space_invites.id`, `space_invites.space_id`, `space_invites.token_hash`, `space_invites.role`, `space_invites.created_by`, `space_invites.created_at`, `space_invites.expires_at`, `space_invites.revoked_at`, `space_invites.redeemed_by`, `space_invites.redeemed_at`, `invite_redemption_attempts.user_id`, `invite_redemption_attempts.attempted_at`, `invite_redemption_attempts.outcome` from `data-model.md`; pass T041 tests.
- [ ] T043 [US2] Build the family API client and services in `src/features/family/api.ts` and `src/services/invites.ts` (RPC calls, token normalization, expiry formatting, error-token mapping to localized copy, no logging of raw codes) with unit tests `src/features/family/__tests__/api.test.ts`.

### Invite, Membership, and Reconciliation UI for US2

- [ ] T044 [US2] Build the family settings screen and invite creation UI in `src/app/family/index.tsx`, `src/app/family/invite.tsx`, and `src/features/family/` with member list, roles, join date, "Anggota yang keluar" attribution, create invite sheet that shows the code once with expiry and share-sheet action, and revoke action; add tests `src/features/family/__tests__/invite-create.test.tsx`.
- [ ] T045 [US2] Build invite redemption in `src/app/invite/redeem.tsx` with code input (paste and manual), validation, deep link `kindawn://invite?code=...` handling, loading/success/error states, and neutral copy for invalid, expired, redeemed, already-member, and rate-limited outcomes; add tests `src/features/family/__tests__/invite-redeem.test.tsx`.
- [ ] T046 [US2] Build member management in `src/features/family/MemberManagementSheet.tsx`: owner remove caregiver, caregiver leave space, owner transfer ownership (demote-to-caregiver result explained), and blocking copy when an owner tries to leave or delete an account while others remain; add tests `src/features/family/__tests__/members.test.tsx`.
- [ ] T047 [US2] Implement membership reconciliation and local wipe in `src/services/sync/reconcile.ts` and `src/features/family/AccessEndedScreen.tsx` per `contracts/data-and-access.md` section 5: trigger on foreground, reconnect, checkpoint, and auth/zero-row upload failures; compare `get_my_space_ids`; cancel and delete `local_reminders` for lost `space_id`; delete `photo_uploads` rows and cached files; delete local space rows, update `local_preferences.active_child_id`, and show access-ended state; add tests `src/services/sync/reconcile.test.ts` using a seeded local database.
- [ ] T048 [US2] Build sync issue visibility in `src/features/settings/SyncIssuesSheet.tsx` and integrate it with `SyncBanner`: list unresolved `sync_failures` without exposing payloads in logs, provide help and dismissal/retry actions, and clear resolved rows after server reconciliation; add tests `src/features/settings/__tests__/sync-issues.test.tsx`.
- [ ] T049 [US2] Verify sync semantics with an uploader integration test `src/services/sync/sync-semantics.test.ts` (different-field merge, same-field server-authoritative last-write-wins, duplicate-free retry, soft-delete propagation, zero-row RLS failure path) and the two-device manual drill in `quickstart.md` Scenario B; record evidence in `docs/verification/us2-shared-space.md`.
- [ ] T050 [US2] Add Maestro flow `.maestro/us2_family_flow.yaml` for family screen, invite creation/revoke, member management visibility, and access-ended screen with seeded state; run on iOS and Android simulators.
- [ ] T051 [US2] Verify Scenario B and the RLS pgTAP suite, revocation wipe on a physical device, owner guards, and cross-device convergence; fix findings and record results in `docs/verification/us2-shared-space.md`.

**Checkpoint**: US1 + US2 is the first usable increment: offline logging plus a shared family space with secure invites and revocation.

---

## Phase 5: User Story 3 - Pengingat yang menyesuaikan (Priority: P2)

**Goal**: Device-local reminders for pumping intervals, milk feeding schedules, and medicine or vitamins shift automatically with logs, respect the 60-notification cap, and work offline.

**Independent Test**: Complete Scenario C in `quickstart.md` and pass the planner test matrix.

### Planner and Local Reminder Data for US3

- [ ] T052 [US3] Write failing unit tests `src/domain/reminders/*.test.ts` for the full matrix in `contracts/reminder-scheduling.md` section 8: pump interval anchors, milk gap across methods, fixed times, medicine weekdays, DST spring/fall, timezone change, snooze, global sort, 60-cap, coverage-short, determinism, and duplicate suppression; cite `local_reminders.kind`, `local_reminders.interval_minutes`, `local_reminders.gap_minutes`, `local_reminders.times_local_json`, `local_reminders.days_of_week_json`, `local_reminders.enabled`, `local_reminders.snoozed_until` from `data-model.md`.
- [ ] T053 [US3] Implement the pure planner in `src/domain/reminders/` (`planner.ts`, `occurrences.ts`, `queue.ts`, `types.ts`) with no React Native or Expo imports; pass T052 tests, including exact-anchor and skipped-occurrence behavior.
- [ ] T054 [US3] Implement the local reminder repository and kind-specific Zod schemas in `src/db/local-reminders.ts` and `src/domain/reminders/schema.ts` for create, edit, pause, delete, snooze, and space purge; cite `local_reminders.id`, `local_reminders.space_id`, `local_reminders.child_id`, `local_reminders.kind`, `local_reminders.title` (max 60), `local_reminders.times_local_json`, `local_reminders.interval_minutes`, `local_reminders.gap_minutes`, `local_reminders.days_of_week_json`, `local_reminders.enabled`, `local_reminders.snoozed_until`; add tests `src/db/local-reminders.test.ts`.

### Notification Adapter and Reminder UI for US3

- [ ] T055 [US3] Implement the local notification adapter in `src/services/notifications/adapter.ts`: Android `reminders` channel, permission state checks, explanation-then-request flow helper, cancel-all + schedule at most 60 one-off date triggers, coverage-short persistence, and failure handling; add mocked tests `src/services/notifications/adapter.test.ts`.
- [ ] T056 [US3] Implement notification actions and background tasks in `src/services/notifications/tasks.ts`: register notification response and background task handlers for "Tunda 10 menit", "Tandai selesai" (medicine only, no dose recorded), and "Catat" deep links; add background refill task; unit test handlers with fake clocks in `src/services/notifications/tasks.test.ts`.
- [ ] T057 [US3] Wire automatic rebuilds in `src/features/reminders/useReminderRebuild.ts`: triggers for cold start, foreground, reminder CRUD, PowerSync log subscriptions for feedings and pump sessions, permission grant, local day/timezone change, and purge; serialize and debounce rebuilds; add tests `src/features/reminders/__tests__/rebuild.test.tsx`.
- [ ] T058 [US3] Build the reminder list screen `src/app/reminders/index.tsx` and `src/features/reminders/ReminderListScreen.tsx` with next occurrence and basis text, enabled toggle, permission status with settings guidance, coverage-short notice, empty state, and "Pengingat belum terjadwal ulang" failure state; add tests `src/features/reminders/__tests__/list.test.tsx`.
- [ ] T059 [US3] Build reminder add/edit in `src/app/reminders/edit.tsx` and `src/features/reminders/ReminderForm.tsx`: kind picker, presets and steppers for intervals/gaps, time picker for fixed times and medicine, optional weekday selection, user-entered medicine label only with no dose suggestions, explanation-before-permission confirmation screen, and snooze display; add tests `src/features/reminders/__tests__/form.test.tsx`.
- [ ] T060 [US3] Integrate notification deep links and response handling in `src/app/_layout.tsx` and `src/features/reminders/deep-links.ts`: map `reminderId`, `childId`, `kind`, and target quick-log route; guard against inaccessible or deleted child; add tests `src/features/reminders/__tests__/deep-links.test.tsx`.
- [ ] T061 [US3] Run the physical-device notification matrix from Scenario C on iOS and Android (permission not requested early, deny/allow, offline fire, snooze, deep link, timezone change, queue <=60, membership purge); record evidence and fixes in `docs/verification/us3-reminders.md`.

**Checkpoint**: Reminders are deterministic in unit tests and verified on physical devices; no queue exceeds 60 notifications.

---

## Phase 6: User Story 4 - Pertumbuhan di kurva WHO tanpa penilaian (Priority: P2)

**Goal**: Parents record weight, length, and head circumference and see neutral positions on WHO 0-36 month curves with citations and accessible alternatives.

**Independent Test**: Complete Scenario D in `quickstart.md` and pass official WHO reference validation.

### WHO Content and Domain Calculation for US4

- [ ] T062 [US4] Acquire WHO Child Growth Standards LMS tables into `content-sources/who/` with unmodified source files and README, write the transformation script to `src/content/who/` for the six datasets and `manifest.json` from `data-model.md` section 7, and write the mandatory method validation note in `src/domain/growth/README.md` per `contracts/growth-calculation.md` section 3; add provenance and dataset tests `src/content/who/who-content.test.ts`.
- [ ] T063 [US4] Write failing unit tests `src/domain/growth/*.test.ts` for LMS formula (`L != 0` and `L == 0`), age-to-row lookup per validated method, official WHO reference points for both sexes and all three indicators within tolerance, curve sampling, age 0, leap day, 36 months, beyond 36 months, dates before birth, and `|z| > 3` out-of-range behavior.
- [ ] T064 [US4] Implement `src/domain/growth/` (dataset loading, age/lookup, z-score, percentile, neutral position summary, curve series generation, display conversion helpers) and pass T063 tests without adding diagnostic labels or color categories.
- [ ] T065 [US4] Implement growth mutations and queries in `src/db/mutations/growth.ts` and `src/db/queries/growth.ts` with Zod validation, integer canonical units, soft delete, and future/before-birth date rejection; cite `growth_measurements.measured_on`, `growth_measurements.weight_g`, `growth_measurements.length_mm`, `growth_measurements.head_mm`, `growth_measurements.note` from `data-model.md`; add tests `src/db/mutations/growth.test.ts`.

### Growth UI for US4

- [ ] T066 [US4] Build the measurement entry/edit sheet in `src/app/growth/add.tsx` and `src/features/growth/MeasurementSheet.tsx`: date picker, kg and cm inputs converted to integer grams and millimetres, optional fields, calm validation messages, edit and delete with undo; add tests `src/features/growth/__tests__/MeasurementSheet.test.tsx`.
- [ ] T067 [US4] Build the accessible SVG chart `src/features/growth/GrowthChart.tsx` with 3/15/50/85/97 percentile curves, line-style and label distinctions, child points and line, empty/one-point/many-point/out-of-range states, and chart accessibility label; add component tests `src/features/growth/__tests__/GrowthChart.test.tsx`.
- [ ] T068 [US4] Build the growth overview in `src/app/(tabs)/growth.tsx` and `src/features/growth/GrowthScreen.tsx`: child switcher, indicator tabs, latest position summary, chart, measurement table, neutral out-of-range and 36-month notes, source line, and link to "Sumber & metode"; add tests `src/features/growth/__tests__/GrowthScreen.test.tsx`.
- [ ] T069 [US4] Build the shared "Sumber & metode" screen `src/app/settings/sources.tsx` and `src/content/sources.ts` rendering content manifests (publisher, indicator, sex, version, retrieval date, review status) and the not-a-diagnosis statement; add growth content sections and tests `src/content/sources.test.tsx`.
- [ ] T070 [US4] Verify Scenario D: reference tests, copy scan for forbidden judgment words, VoiceOver/TalkBack chart traversal, 200% text, color-blind simulation, source sheet, and screenshots in day/night on phone and tablet; record evidence and fixes in `docs/verification/us4-growth.md`.

**Checkpoint**: Growth charts are validated against WHO references, choose neutral language, and are accessible without the visual chart.

---

## Phase 7: User Story 5 - Daftar momen perkembangan dan linimasa pertama (Priority: P2)

**Goal**: Parents see the CDC checklist recommended for their child's age, check off milestones with dates, notes, and private photos (offline-capable), and browse a firsts timeline.

**Independent Test**: Complete Scenario E in `quickstart.md` and validate the checklist selection matrix.

### CDC Content and Milestone Domain for US5

- [ ] T071 [US5] Acquire CDC milestone checklists 2-36 months into `content-sources/cdc/milestones/`, build `src/content/cdc-milestones/catalogue.json` and `manifest.json` per `contracts/milestones-and-content.md` section 1 and `data-model.md` section 7, add checksum/count/key/category validation tests `src/content/cdc-milestones/milestones-content.test.ts`, and document the Indonesian reviewer sign-off workflow in `docs/content-review.md`; as of 2026-12-29 no reviewer is confirmed, so mark every Indonesian health text unreviewed until a named reviewer signs off and keep source-language fallback available; never ship machine translation as reviewed copy.
- [ ] T072 [US5] Write failing unit tests `src/domain/milestones/*.test.ts` for the checklist selection matrix in `contracts/milestones-and-content.md` section 2: completed months, month-end and leap-day dates, exactly 3 weeks early versus more than 3 weeks early, corrected-age default and chronological switch, under 2 months preview, 36 months and older, browse-all behavior, unknown-key fallback, and timeline ordering.
- [ ] T073 [US5] Implement `src/domain/milestones/` (recommendChecklist, basis explanation, catalogue lookups, age at achievement, timeline sort, unknown key placeholder) using `children.birth_date`, `children.due_date`, and `milestone_achievements.achieved_on` semantics; pass T072 tests.

### Achievement, Photo, and Timeline Implementation for US5

- [ ] T074 [US5] Implement achievement mutations and queries in `src/db/mutations/milestones.ts` and `src/db/queries/milestones.ts` with Zod validation, soft delete and undo, and duplicate unique-violation (`23505`) resolution keeping the earliest achievement with a neutral notice; cite `milestone_achievements.milestone_key`, `milestone_achievements.achieved_on`, `milestone_achievements.note`, `milestone_achievements.photo_storage_path`, `milestone_achievements.photo_uploaded_at` from `data-model.md`; add tests `src/db/mutations/milestones.test.ts`.
- [ ] T075 [US5] Build the checklist screen `src/app/milestones/index.tsx` and `src/features/milestones/ChecklistScreen.tsx`: recommended checklist highlight, corrected-age chip and chronological switch with basis explanation, browse all checklists, preview and past-scope notes, required CDC framing, not-a-screening statement, provider conversation guidance, and CDC source line; add tests `src/features/milestones/__tests__/ChecklistScreen.test.tsx`.
- [ ] T076 [US5] Build the achievement sheet `src/features/milestones/AchievementSheet.tsx`: check and uncheck with date default today, backdating, optional note, undo, checked state, and photo attach/replace/remove entry points; add tests `src/features/milestones/__tests__/AchievementSheet.test.tsx`.
- [ ] T077 [US5] Implement the photo pipeline in `src/services/photo-pipeline.ts`: system picker permission behavior, resize longest edge to 1600 px, JPEG 0.8 re-encode, EXIF/GPS removal, private file copy, and enqueue `photo_uploads` (cite `photo_uploads.space_id`, `photo_uploads.child_id`, `photo_uploads.achievement_id`, `photo_uploads.local_uri`, `photo_uploads.storage_path`, `photo_uploads.state`, `photo_uploads.attempts`, `photo_uploads.last_error`); add tests `src/services/photo-pipeline.test.ts` verifying output format, size, and stripped metadata.
- [ ] T078 [US5] Implement signed URL access, upload worker, replace/remove, and cleanup in `src/services/storage.ts` and `src/services/photo-worker.ts` per `contracts/storage-and-photos.md` sections 2-6: 10-minute signed URLs, pending/failed states, backoff up to 5 automatic attempts, fatal handling with membership reconciliation, old object deletion after replace, cache purge on sign-out/revocation; add unit tests `src/services/photo-worker.test.ts` and Storage RLS tests `supabase/tests/020_storage.test.sql`.
- [ ] T079 [US5] Build the firsts timeline in `src/app/(tabs)/firsts.tsx` and `src/features/milestones/FirstsTimeline.tsx` with newest-first chronological order, category filters, milestone text, date and age, photo states (local pending, remote, failed, none), note, author, entry to detail sheet, and empty state; add tests `src/features/milestones/__tests__/FirstsTimeline.test.tsx`.
- [ ] T080 [US5] Verify Scenario E: checklist matrix in the app, offline check + photo queue, upload and second-device visibility, EXIF/GPS check, replace/remove cleanup, timeline filters, copy scan, screen reader, 200% text, and reviewer sign-off status; record evidence and fixes in `docs/verification/us5-milestones.md`.

**Checkpoint**: CDC milestones, photo queue, and firsts timeline work offline and across devices with reviewed framing.

---

## Phase 8: User Story 6 - Kendali data keluarga dan transparansi sumber (Priority: P2)

**Goal**: Families can export their data, delete spaces and accounts safely, sign out with a local wipe, and read source, privacy, and legal information.

**Independent Test**: Complete Scenario F in `quickstart.md` and the account deletion Deno tests.

- [ ] T081 [US6] Build the local export service in `src/services/export.ts` and UI in `src/features/data-controls/ExportSheet.tsx`: JSON and CSV for children, care logs, growth, achievements, and milk items; photo staging and zip archive via `fflate`; system share sheet; staging cleanup; exclude secrets, invite hashes, tokens, and spaces the user does not belong to; add tests `src/services/export.test.ts` with a seeded fixture.
- [ ] T082 [US6] Write failing Deno tests `supabase/functions/delete-space/index.test.ts`, `supabase/functions/delete-account/index.test.ts`, and `supabase/functions/_shared/cors.test.ts` for owner guards, 409 `owner_must_transfer_or_delete`, Storage prefix cleanup and pending-cleanup behavior, auth user deletion, and no child data in logs.
- [ ] T083 [US6] Implement Edge Functions `supabase/functions/delete-space/index.ts`, `supabase/functions/delete-account/index.ts`, `supabase/functions/_shared/` and migration `supabase/migrations/202612290009_delete_space.sql` (`delete_space` RPC) following `contracts/data-and-access.md` sections 2-3 and deletion rules in `data-model.md` section 9; pass T082 tests.
- [ ] T084 [US6] Build client deletion and sign-out flows in `src/services/account-deletion.ts`, `src/services/auth-wipe.ts`, `src/features/data-controls/DeleteSpaceFlow.tsx`, and `src/features/data-controls/DeleteAccountFlow.tsx`: owner blocking with transfer/delete options, clear confirmation copy, Edge Function calls, sign-out wipe of SQLite, SecureStore, cached photos, and local reminders, and access-ended handling; add tests `src/services/auth-wipe.test.ts` and `src/features/data-controls/__tests__/delete-flows.test.tsx`.
- [ ] T085 [US6] Build data, legal, and sources screens in `src/app/settings/index.tsx`, `src/app/settings/data.tsx`, and `src/app/(auth)/sign-in.tsx` links: privacy policy, terms, "Sumber & metode", open-source licenses, export and delete entry points, plus a link placeholder to "Tentang iklan & privasi" completed in US7; use approved legal copy when available, otherwise an explicit `[LEGAL COPY PENDING]` placeholder that cannot ship as final; add reachability tests `src/features/data-controls/__tests__/legal-links.test.tsx`.
- [ ] T086 [US6] Add privacy guardrails: dependency audit script `scripts/audit-dependencies.mjs` that allows only `react-native-google-mobile-ads` as an ad SDK and fails on analytics, attribution, mediation, behavioral-advertising, or additional ad-network packages (with the full allowlist finalized in T094), diagnostics scrub tests, and an opt-in Sentry wrapper `src/services/sentry.ts` disabled by default with `beforeSend` scrubbing (or an explicit decision to omit Sentry); write `docs/launch/privacy-review.md` covering data map, region, retention, subprocessors including Google AdMob/UMP, and draft App Store/Google Play data-safety notes without claiming unverified compliance.
- [ ] T087 [US6] Verify Scenario F: export archive contents, caregiver export scope, owner blocking, caregiver account deletion, space deletion with Storage cleanup, sole-owner deletion, sign-out wipe, dependency allowlist (no analytics or behavioral-tracking SDKs), and legal link reachability; record evidence and fixes in `docs/verification/us6-data-controls.md`.

**Checkpoint**: US1-US6 satisfy export, deletion, source transparency, and privacy controls. US7 ads still must pass before v1.0 is launch-ready.

---

## Phase 9: User Story 7 - Iklan yang aman untuk keluarga dan dasar Kindawn Plus (Priority: P2, v1.0 launch scope)

**Goal**: The free v1.0 app is funded by non-personalized Google AdMob ads in exactly two labeled placements, after UMP consent, with zero child data in ad requests, zero ads on restricted surfaces and night mode, and no premium billing yet.

**Independent Test**: Complete Scenario H in `quickstart.md` on physical iOS and Android devices with AdMob test ads, plus the automated placement, payload, consent, and dependency guards. No production ad revenue is required to pass the checkpoint.

### Ad Setup, Consent, and Guards for US7

- [ ] T088 [US7] Create AdMob apps and test/production ad units for Android and iOS, register test devices, and configure UMP messages and blocked categories in the AdMob console; document account steps, unit IDs, UMP message IDs, test device hashes, and blocked categories in `docs/ads/admob-setup.md`; add environment variables from `contracts/ads-and-monetization.md` section 7 to `.env.example` and build-time validation in `scripts/verify-env.mjs` (production fails on missing production IDs; dev/preview falls back to test IDs).
- [ ] T089 [US7] Write failing guard tests `tests/privacy/ads-policy.test.ts` and `src/features/ads/__tests__/ad-guards.test.tsx` covering: restricted surfaces and night mode import/mount no ad components; request context allowlist rejects child/space/user fields; `nonPersonalizedOnly` always true; consent required before SDK init; dev/preview selects `TestIds`, production selects production unit IDs and rejects test IDs; ad slot collapses on no-fill/offline; dependency allowlist contains only `react-native-google-mobile-ads` as an ad SDK.
- [ ] T090 [US7] Implement ad configuration, consent, and lifecycle services in `src/services/ads/config.ts`, `src/services/ads/consent.ts`, `src/services/ads/lifecycle.ts`, and `src/services/ads/request-context.ts` per `contracts/ads-and-monetization.md` sections 2, 4, and 5: UMP `gatherConsent` / `getConsentInfo().canRequestAds`, lazy `mobileAds().initialize()` only on allowed day/dark surfaces after onboarding and consent, non-personalized request options, `setRequestConfiguration` for test devices/content rating, allowlist-only request context, and no SDK call during night mode, onboarding, or sign-in; verify exact installed v17 API names in `node_modules/react-native-google-mobile-ads` before coding; add mocked tests `src/services/ads/ads.test.ts`.
- [ ] T091 [US7] Build labeled ad container components in `src/components/ads/AdLabel.tsx`, `src/components/ads/AdBannerSlot.tsx`, and `src/components/ads/NativeAdCard.tsx` using design tokens and `BannerAd` with `requestOptions={{ requestNonPersonalizedAdsOnly: true }}`: app-rendered "Iklan" label, no-fill/offline/consent-denied collapse with zero layout impact, loading state that reserves no visible blank gap, and accessible label semantics; add component tests `src/components/ads/__tests__/ads.test.tsx`.
- [ ] T092 [US7] Integrate the two allowed placements and controls: add the Today end-of-scroll banner in `src/features/care/TodayScreen.tsx` visible only in day/dark mode (not sticky, not above the tab bar), add the More tab "Untuk Orang Tua" native card in `src/app/(tabs)/more.tsx` with explanation line and link, build `src/features/ads/AdExplanationSheet.tsx` (record `local_preferences.ads_explanation_acknowledged_version`), and build `src/app/settings/ads.tsx` ("Tentang iklan & privasi", privacy policy link, UMP privacy options entry, no fake remove-ads button); verify night-mode switch unmounts the slot in the same render; add integration tests `src/features/ads/__tests__/placements.test.tsx`.
- [ ] T093 [US7] Apply AdMob request/content controls and privacy declarations: configure `maxAdContentRating` and child-directed/under-age settings per Google policy for an adult parenting audience, block all categories in `contracts/ads-and-monetization.md` section 6, document evidence in `docs/ads/admob-setup.md`; add draft "Contains ads" declarations and privacy-label/data-safety text naming Google AdMob and UMP in `docs/launch/privacy-review.md`; prepare the privacy policy section describing ads, consent, and that child records are not shared with advertisers.
- [ ] T094 [US7] Complete ad privacy guardrails: finalize `scripts/audit-dependencies.mjs` to allow only `react-native-google-mobile-ads` as an ad SDK and reject analytics, attribution, mediation, behavioral, or second-network packages; add static payload scan and unit tests proving ad request context/builder never accepts child, space, member, measurement, note, photo, invite, or token fields; extend `src/services/diagnostics.ts` tests so ad events log placement/result only and never child data; record results in `docs/verification/us7-ads.md`.
- [ ] T095 [US7] Verify Scenario H on physical iOS and Android devices plus simulators with AdMob test ads: in-app explanation before UMP form, deny/allow consent paths, zero ad SDK initialization on night-mode launch and restricted surfaces, no ad requests on restricted surfaces in network capture, banner only at end of Today scroll in day/dark, native card only in More "Untuk Orang Tua", immediate unmount on night-mode toggle, offline/no-fill collapse with no layout shift, logging latency unaffected, debug/release ID selection, blocked category evidence, and automated test suite green; fix findings and record evidence in `docs/verification/us7-ads.md`.
- [ ] T096 [US7] Write ADR `docs/decisions/003-premium-billing.md` for post-launch "Kindawn Plus": one subscription per family space, removes ads, free-forever guardrails, billing provider comparison (e.g., RevenueCat vs store-native), server-verified entitlements, restore/cancel UX, and explicitly no billing code or purchase UI in v1.0; link it from `docs/MONETIZATION.md` and `docs/PRODUCT_IDEAS.md`.

**Checkpoint**: v1.0 is launch-ready on monetization: ads render only in the two allowed placements after consent, restricted surfaces and night mode stay ad-free, child data never enters ad requests, and automated plus physical-device evidence is recorded. Billing and premium UI are intentionally absent.

---

## Phase 10: User Story 8 - Stok ASI dengan panduan dan pengingat (Priority: P3)

**Goal**: After v1.0 launch, pumping parents can track milk stash, follow cited CDC guidance, see what to use first, convert items to bottle feeds, and receive thaw reminders.

**Independent Test**: Complete Scenario G in `quickstart.md` with fake-clock boundary tests.

- [ ] T097 [US8] Acquire and version CDC "Breast Milk Storage and Preparation" guidance into `content-sources/cdc/milk-storage/`, `src/content/cdc-milk-storage/guidance.json`, and its `manifest.json` per `contracts/milestones-and-content.md` section 5, with source page/PDF dates, checksum, and reviewer metadata (no reviewer confirmed as of 2026-12-29; keep Indonesian milk guidance unreviewed and source-language-only until a named reviewer signs off); add content tests `src/content/cdc-milk-storage/milk-content.test.ts` and update `src/app/settings/sources.tsx`.
- [ ] T098 [US8] Write failing tests and implement pure milk domain logic in `src/domain/milk-storage/`: state machine (`stored`, `thawing`, `thawed`, `used`, `discarded`), refreeze block, derived use-by guidance for `milk_items.volume_ml`, `expressed_at`, `location`, `status`, `thaw_started_at`, `thawed_at`, `ended_at`, neutral overdue label, no automatic deletion, use-first sort (thawed, thawing, stored; oldest first), and display helpers; tests `src/domain/milk-storage/*.test.ts` cover exact boundaries and one second past.
- [ ] T099 [US8] Implement milk item mutations and queries in `src/db/mutations/milk.ts` and `src/db/queries/milk.ts` with Zod validation, local transactional state transitions, soft delete and undo, optional `pump_session_id` link, and `note` max 200; cite `milk_items.pump_session_id`, `milk_items.volume_ml`, `milk_items.expressed_at`, `milk_items.location`, `milk_items.status`, `milk_items.thaw_started_at`, `milk_items.thawed_at`, `milk_items.ended_at`, `milk_items.note` from `data-model.md`; add tests `src/db/mutations/milk.test.ts`.
- [ ] T100 [US8] Build stash screens in `src/app/stash/index.tsx`, `src/app/stash/add.tsx`, and `src/features/milk-stash/`: list with "Pakai dulu" reason and CDC guidance, neutral overdue state, add/edit/remove item, and "Simpan ke stok" action from the pump sheet linked to the pump session; add tests `src/features/milk-stash/__tests__/StashScreen.test.tsx`.
- [ ] T101 [US8] Build the thaw workflow and bottle conversion UI and services in `src/features/milk-stash/ThawSheet.tsx`, `src/services/milk-actions.ts`: move frozen item to fridge, confirm complete thaw, use/discard with undo, blocked refreeze with CDC citation, "Gunakan untuk minum" prefilling a `bottle_breast` feeding and marking the item used in one local flow with leftover guidance and sync-failure handling; add tests `src/services/milk-actions.test.ts`.
- [ ] T102 [US8] Extend the reminder planner and settings for thaw reminders per `contracts/reminder-scheduling.md` section 3: `local_preferences.thaw_lead_minutes` (60-1440 or null), frozen-item detection, candidate generation from milk fixed/gap reminders, deduplication, rebuild triggers on `milk_items` changes, and a lead-time setting screen; add planner and adapter tests `src/domain/reminders/thaw.test.ts`.
- [ ] T103 [US8] Verify Scenario G: Maestro flow `.maestro/us8_milk_stash.yaml` (seeded local state), fake-clock guidance boundary tests, refreeze block, conversion to feeding, thaw reminder on device, copy scan for no "aman/tidak aman" verdicts, screen-reader pass, and reviewer sign-off status; record evidence and fixes in `docs/verification/us8-milk-stash.md`.

**Checkpoint**: Milk stash ships with cited guidance, safe state transitions, and working local thaw reminders.

---

## Phase 11: Polish and Cross-Cutting Concerns

**Purpose**: Release-wide performance, accessibility, security, content review, compliance, and convergence across all shipped stories.

- [ ] T104 Profile and optimize on the reference mid-range Android device and one iPhone: cold/warm start with and without ad slots, tap-to-paint latency, 200-entry timeline scroll, growth chart rendering, sync propagation, and ad-slot no-layout-shift checks; fix regressions and record measurements in `docs/verification/performance.md`.
- [ ] T105 Run the full accessibility audit: VoiceOver and TalkBack on primary flows, 200% text scaling, contrast token checks, reduced motion, touch targets, night mode, 320 pt phone and tablet layouts; fix findings and record in `docs/verification/accessibility.md`.
- [ ] T106 Run the security review: full pgTAP suite, Storage RLS, invite brute-force/rate-limit test, secrets scan, dependency audit (only approved ad SDK; no analytics/behavioral/mediation packages), AdMob/UMP consent and test-ID checks, ad-request allowlist evidence, diagnostics/Sentry scrubbing, sign-out wipe, and revocation drills; fix findings and record in `docs/verification/security.md`.
- [ ] T107 Complete content review sign-off: WHO and CDC manifests, Indonesian health copy reviewer approval or source-language fallback, forbidden-word copy scan across id and en locales, and "Sumber & metode" completeness. No reviewer is confirmed as of 2026-12-29: record the actual status in `docs/verification/content-review.md`; if no qualified reviewer has signed off, ship affected health copy in source language with a clear label or hold it from release, and never claim reviewed Indonesian copy. Recruiting a reviewer is an owner action tracked here.
- [ ] T108 Finish the launch compliance pack: approved privacy policy and terms (naming Google AdMob/UMP, ads, consent, retention, and data region), "Contains ads" declarations, App Store privacy labels, Google Play Data Safety answers, adult-audience (18+) positioning, account deletion instructions, store screenshots and feature copy (no invented claims or ratings), and final logo/icon approval per `DESIGN.md` and asset approval rules; no placeholders may ship.
- [ ] T109 Run full regression: `pnpm verify:all`, all Maestro flows on iOS and Android, two-device sync and revocation drills, physical notification matrix, ad privacy and physical-device test-ad verification (no ads in night mode/restricted surfaces), export/delete flows against a production-like environment, and upgrade from the previous schema version; fix and record in `docs/verification/release-regression.md`.
- [ ] T110 Sync documentation and run `/speckit.converge`: update `spec.md`, `plan.md`, `data-model.md`, `contracts/`, `quickstart.md`, `AGENTS.md`, `DESIGN.md`, `docs/MONETIZATION.md`, and `docs/ads/admob-setup.md` if implementation changed decisions; resolve remaining converge gaps, including the content-reviewer status.
- [ ] T111 Build release candidates with the EAS production profile in `eas.json` (production AdMob app/unit IDs required; test IDs rejected), smoke test on physical iOS and Android devices, verify store submission metadata and "Contains ads" declarations in `docs/launch/store-submission.md`, and tag the release candidate after all gates pass.
- [ ] T112 (Post-launch, optional) Spike the Expo SDK 59 upgrade after it is stable and PowerSync/OP-SQLite plus `react-native-google-mobile-ads` compatibility is confirmed; record the decision and validation in `docs/decisions/sdk-59-upgrade.md`; keep SDK 58 as the launch baseline.

---

## Dependencies and Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies. T001 must finish before T002-T009.
- **Foundational (Phase 2)**: Depends on Setup. Backend migrations (T010-T016) can proceed in parallel with client scaffolding pieces only where interfaces are stable; T017-T022 depend on schema decisions; T023-T028 depend on T020-T022. Blocks all user stories.
- **US1 (Phase 3)**: Starts after Foundational. No dependency on US2.
- **US2 (Phase 4)**: Starts after Foundational. Uses T047 to purge reminders and queued photos created by later stories; those hooks are no-ops until US3/US5 exist.
- **US3 (Phase 5)**: Starts after Foundational; needs US1 log tables and writes (T032) for anchors. Do not start before US1 is complete.
- **US4 (Phase 6)**: Starts after Foundational; uses T069 sources screen. Independent of US2/US3.
- **US5 (Phase 7)**: Starts after Foundational and T016 Storage; extends T069 sources screen. Independent of US3/US4.
- **US6 (Phase 8)**: Starts after US2 (membership/RPCs) and US5 (photo cleanup/export) for full behavior; export can start in parallel after US4 if needed.
- **US7 (Phase 9, v1.0 launch scope)**: Starts once US1 Today screen (T033) and the More tab shell (T026) exist and onboarding/sign-in gating (T023-T025) is in place. Chart/photo/reminder stories do not block it. It must pass before v1.0 release polish.
- **US8 (Phase 10, post-launch)**: Needs US1 pumping/feeding logs, US3 reminder planner, and common UI. Do not ship in the v1.0 launch scope.
- **Polish (Phase 11)**: Depends on all stories in the release scope (US1-US6 + US7 for launch; US8 only if it is included in a later release).

### User Story Dependencies

| Story | Priority | Depends on | Can be tested independently by |
|---|---|---|---|
| US1 Daily care | P1 | Foundational | Scenario A offline on one device |
| US2 Shared space | P1 | Foundational | Scenario B with two devices + pgTAP |
| US3 Reminders | P2 | US1 logs | Scenario C + planner tests |
| US4 Growth | P2 | Foundational | Scenario D + WHO reference tests |
| US5 Milestones | P2 | Foundational + Storage | Scenario E + selection matrix |
| US6 Data controls | P2 | US2 + Storage + US5 | Scenario F + Deno tests |
| US7 Ads | P2 (launch) | Foundational T023-T026 + US1 Today | Scenario H + ad guard tests + physical-device test ads |
| US8 Milk stash | P3 (post-launch) | US1 + US3 | Scenario G + boundary tests |

### Within Each Story

1. Write failing tests or pgTAP/Deno tests first.
2. Implement domain/data/RPC layer and make tests pass.
3. Implement UI and wire state.
4. Add component/integration tests and E2E where applicable.
5. Run the independent scenario, record evidence, fix findings, then move on.

### Parallel Opportunities

- Setup: T002-T009 are independent after T001.
- Foundational: T010-T016 backend migrations can be sequential by one owner; T017-T022 client data layer can run alongside once T010-T013 define tables; T023-T028 UI/onboarding can run alongside backend work with mocked RPCs.
- US1: T029-T032 are sequential domain-to-data; T033-T036 use those modules and can be split across Today, bottle, timers, and diaper/sleep once T031-T032 land.
- US2: T041-T042 backend then T043-T046 UI can proceed in parallel; T047-T048 sync UI can proceed alongside.
- US4: T062-T064 domain/content sequential; T066-T068 UI can be split across entry, chart, and overview once T065 lands.
- US5: T071-T073 content/domain sequential; T077-T078 photo pipeline can run in parallel with T075-T076 UI after T074 lands.
- US6: T081 export, T082-T083 Edge Functions, and T085-T086 legal/privacy assets can run in parallel.
- US7: T088 AdMob/UMP account setup, T089 guard tests, and T096 premium ADR can start in parallel; T090 lifecycle/consent then T091 ad containers; T092 placements and T093 category/privacy declarations can run in parallel after T091; T094 privacy guardrails runs alongside T092-T093; T095 device verification runs last.
- US8: T097-T099 content/domain/data sequential; T100-T101 UI can start after T099; T102 planner extension can run once T097/T098 are done.

---

## Parallel Example: US2 After T042

```text
Task A: T043 family API client and error mapping (src/features/family/api.ts)
Task B: T044 family screen and invite creation UI (src/app/family/*)
Task C: T047 membership reconciliation and local wipe (src/services/sync/reconcile.ts)
Task D: T048 sync issue visibility (src/features/settings/SyncIssuesSheet.tsx)
```

## Parallel Example: US6

```text
Task A: T081 local export archive (src/services/export.ts)
Task B: T082-T083 Edge Functions and delete_space RPC (supabase/functions/*)
Task C: T085 legal and sources screens (src/app/settings/*)
Task D: T086 privacy guardrails and privacy review notes (scripts/, docs/launch/privacy-review.md)
```

## Parallel Example: US7

```text
Task A: T088 AdMob apps, ad units, UMP messages, blocked categories (docs/ads/admob-setup.md)
Task B: T089 ad guard tests (src/features/ads/__tests__/ad-guards.test.tsx, tests/privacy/ads-policy.test.ts)
Task C: T090 consent and lifecycle services (src/services/ads/*)
Task D: T096 premium billing ADR (docs/decisions/003-premium-billing.md)
```

---

## Implementation Strategy

### Increment 1: Foundation (T001-T028)

Complete Setup and Foundational phases, validate the schema contract test, pgTAP baseline, onboarding, sync status, and design primitives. Stop and demo a development build.

### Increment 2: MVP = US1 + US2 (T029-T051)

Deliver offline daily care, night mode, shared family spaces, invites, and revocation. Stop at each checkpoint and run Scenario A and Scenario B, including a physical two-device drill. This increment is usable by a family and still ad-free.

### Increment 3: Core Launch Features = US3 + US4 + US5 + US6 (T052-T087)

Deliver reminders, growth, milestones, and data controls in priority order. After each story, run its independent scenario and record evidence. Do not launch until US6, content review (or documented source-language fallback), and privacy/legal gates pass.

### Increment 4: Monetization = US7 (T088-T096)

Add AdMob/UMP, consent, the two labeled placements, placement guards, and physical-device verification. This completes the v1.0 launch scope. Premium billing and any "remove ads" purchase UI remain out of scope until a separate premium spec.

### Increment 5: Post-Launch = US8 (T097-T103)

Ship milk stash only after CDC content review and reminder planner extension pass; keep it outside the v1.0 launch scope until then.

### Increment 6: Release Polish (T104-T112)

Performance, accessibility, security, content review sign-off or fallback, compliance pack (including "Contains ads" declarations), full regression, converge, and production builds. Only then tag the release.

## Notes

- `[P]` marks tasks that touch different files and can run concurrently after their dependencies finish.
- `[USx]` maps a task to the user story in `spec.md`.
- Every constrained field in `data-model.md` must remain cited in at least one migration, schema, or data-layer task; update tasks when `data-model.md` changes.
- Tests are mandatory by constitution; do not skip failing-test steps or mark a story complete without checkpoint evidence.
- Health content tests and translation reviewer sign-off are release blockers. As of 2026-12-29 no reviewer is confirmed; unreviewed health copy stays in source language with a clear label or is held from release.
- Ads are governed by `contracts/ads-and-monetization.md`; any new placement, format, network, or SDK requires updating that contract, the spec, the privacy policy, and store declarations first.
- Never log child data, invite codes, tokens, photo paths, or ad request payloads containing them in plain diagnostics. Child names, weights, birth dates, notes, and photos are core app data and belong in the family space, not in logs or ad calls.
