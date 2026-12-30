# Phase 2 Foundational Verification (T010-T028)

Date: 2026-12-30
Scope: Foundational phase, `specs/001-kindawn-mvp/tasks.md` T010-T028
Result: PASS for JavaScript/TypeScript verification and bundle export; pgTAP database tests not executed yet (no Docker/Postgres available); simulator/device not run

## Environment

- Node v26.13.0, pnpm 12.16.1, macOS arm64
- Expo 58.1.5, React Native 0.88.2, React 19.3.0, TypeScript 6.0.3
- Added: `@powersync/react-native` 2.4.4, `@powersync/react` 2.3.1, `@powersync/common` 2.5.1, `@powersync/drizzle-driver` 0.8.0, `@op-engineering/op-sqlite` 18.2.5, `drizzle-orm` 0.45.4, `@supabase/supabase-js` 2.121.0, `expo-secure-store` ~58.0.4, `expo-apple-authentication` ~58.0.3, `@react-native-google-signin/google-signin` 17.0.0, `react-native-url-polyfill` 4.0.0, dev `yaml` 2.9.1
- Supabase CLI 3.0.0 installed; Docker, Deno, and system Postgres/pgTAP are not installed on this machine. `pnpm expo install --check` reports dependencies up to date; peer warnings for transitive Metro/react-dom remain benign.

## Commands Run

| Command | Result | Notes |
|---|---|---|
| `pnpm verify` | PASS | Runs lint, Prettier check, typecheck, Jest, and `pnpm powersync:validate`. 24 suites, 116 tests, 0 lint warnings. |
| `pnpm powersync:validate` | PASS | 2 buckets, 11 synced tables, excluded server/local tables absent. |
| `pnpm test` | PASS | Includes schema contract tests against migrations/Drizzle/sync config, local-only Zod and SQLite tests, uploader/auth/sync unit tests, RNTL auth/onboarding/primitive/ChildSwitcher tests, and fixture tests. |
| `pnpm typecheck` | PASS | TypeScript strict, no `any` in app code. |
| `pnpm lint` | PASS | ESLint 9 flat config, zero warnings. |
| `pnpm format:check` | PASS | Prettier covers code/config; planning docs are intentionally ignored. |
| `pnpm expo config --type public` | PASS | Loads `expo-secure-store`, `expo-apple-authentication`, and conditional Google Sign-In plugin; iOS/Android only; scheme `kindawn`. |
| `pnpm exec expo export --platform ios --output-dir dist` | PASS | iOS JS bundle built (2152 modules, 6 bundled fonts). `dist` removed after verification. |
| `pnpm verify:env` | PASS with warnings | Supabase/PowerSync/AdMob env vars are not configured in this shell; expected for local development. |
| `pnpm test:db` | NOT RUN | Requires Docker/Supabase local stack; pgTAP files `001_rls_baseline.test.sql` and `002_create_space.test.sql` are written and await execution. |
| Simulator/device run | NOT RUN | No iOS simulator/Android emulator launch or EAS build in this phase. |

## What Was Built

### Backend (T010-T016)

- `supabase/migrations/202612290001_identity_family.sql`: `profiles`, `spaces`, `space_members` (single-owner partial unique index), `space_invites`, `invite_redemption_attempts`, `children`; audit/immutable/date-validation triggers including the one-day birth-date tolerance and timezone check against `pg_timezone_names`.
- `202612290002_care.sql`: `feedings`, `pump_sessions`, `diaper_changes`, `sleep_sessions` with cross-field CHECKs and one-active-sleep partial unique index.
- `202612290003_growth_milestones.sql`: `growth_measurements`, `milestone_achievements` with child-date triggers, photo-pair CHECK, and active-per-child milestone unique index.
- `202612290004_milk_items.sql`: `milk_items` state consistency CHECKs, `enforce_milk_transition` trigger, indexes, and `feedings.milk_item_id` FK (ON DELETE SET NULL).
- `202612290005_rls.sql`: `is_space_member`/`is_space_owner` security-definer helpers, RLS on all 13 public tables, member/owner policies, server tables with no policies and revoked client grants, and least-privilege table grants.
- `202612290006_create_space.sql`: atomic security-definer RPC with profile fallback, trimmed-name validation, owner membership, fixed empty `search_path`.
- `202612290007_storage.sql`: private `milestone-photos` bucket (5 MB, `image/jpeg` only) and membership-scoped Storage policies on folder `[1]`.
- pgTAP: `supabase/tests/helpers.sql`, `001_rls_baseline.test.sql` (28 assertions), `002_create_space.test.sql` (14 assertions).

### Sync and local data (T017-T022)

- `powersync/sync-config.yaml`: `user_profile` and `space` buckets for 11 synced tables; `profiles` and `space_members` expose synthetic text `id` aliases because PowerSync requires an `id` column. `space_invites`, invite attempts, and all local-only tables are excluded.
- `scripts/validate-powersync.sh` + `.mjs` and `pnpm powersync:validate`.
- `src/db/schema.ts`: synced Drizzle schema; `tests/contracts/schema-contract.test.ts` checks Postgres/Drizzle columns, types, nullability, primary keys, enums vs Zod, sync bucket coverage, excluded tables, and RLS enablement.
- `src/db/local-schema.ts`: five `localOnly` Drizzle tables and Zod schemas/parsers with kind-specific reminder validation, preference validation, timer shape, photo path format, and sync failure payload JSON.
- `src/db/client.ts`, `src/db/app-schema.ts`, `src/db/queries/index.ts`, `src/db/local-preferences.ts`, `src/db/DatabaseProvider.tsx`; local preferences tested against real in-memory SQLite via `node:sqlite`.
- `src/services/sync/uploader.ts`: sequential uploader with key mapping for `profiles` (`user_id`), PUT upsert + PATCH changed-columns, returned-key checks, retryable/fatal classification, `sync_failures` persistence before completing, credential invalidation, membership reconciliation scheduling, and Supabase PostgREST adapter. No payloads are logged.
- `src/services/sync/lifecycle.ts`, `status.ts`, `SyncController.tsx`, `SyncBanner.tsx`, and `device-wipe.ts`; pure sync view states cover offline/pending/syncing/synced/failed.

### Auth, onboarding, shell, primitives, fixtures (T023-T028)

- `src/services/auth-storage.ts`: chunked SecureStore adapter (1000-character chunks, stale chunk cleanup, malformed marker safety).
- `src/services/supabase.ts`: lazy Supabase client with chunked SecureStore, PKCE, auto refresh, URL polyfill.
- `src/services/auth.ts` + `auth-platform.ts`: Apple hashed-nonce ID-token exchange, Google ID-token exchange, email OTP request/verify with validation, localized error mapping, subscription/session handling, sign-out wiping hook. Native modules load lazily so unit tests never touch network/native code.
- `src/features/auth/SessionProvider.tsx`: session state machine and sign-out device wipe hook; `auth` routes and pure route gating in `route-gating.ts`.
- Onboarding domain validation (`src/domain/onboarding/validation.ts`), default backend (`create_space` RPC, profile upsert, local child insert with UUIDv7, `active_child_id` and `onboarding_complete` preferences), provider, and four routes (`profile`, `create-space`, `child`, `ready`) including adult 18+ acknowledgement and "untuk kurva pertumbuhan WHO" copy.
- Tab shell: `(tabs)/_layout.tsx` with Today, Growth, Firsts, More; honest empty states; More has appearance ThemeToggle and reserved separated "Untuk Orang Tua" section shell (no ad code).
- Shared primitives: Screen, Button, IconButton, PressableScale, Sheet, Field, Stepper, ToastProvider/useToast, EmptyState, ListRow, ChildSwitcher, ThemeToggle using design tokens; night-mode primary targets 64 pt; tests cover targets, disabled/loading/pressed states, accessible names, theme switching, toast action, and child switching.
- `tests/fixtures/`: deterministic clock, row factories, in-memory SQLite fixture, mock Supabase write client, `TestProviders`, fake auth service, and README.

## Decisions and Notes

- **Synthetic `id` for PowerSync**: PowerSync requires a text `id` column on every synced table. `profiles` and `space_members` keep their Postgres primary keys and expose synthetic local `id` values via sync queries. The uploader maps `profiles` writes to `user_id` and treats `space_members` writes as forbidden. Documented in `data-model.md` section 6.
- **`local_preferences.id`**: PowerSync adds an implicit `id` column; the local preference store sets it equal to `key` while `key` remains the logical primary key. Local-only tables never exist in Postgres.
- **Google Sign-In plugin**: the Expo config plugin is included only when `EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME` is set; env placeholders were added to `.env.example`. Apple sign-in entitlement comes from `expo-apple-authentication`.
- **Sign-out wipe**: `SessionProvider` calls `onDeviceWipe` after `auth.signOut()` even when server sign-out returns an error; the root layout passes `wipeDeviceLocalData` (`disconnectAndClear({ clearLocal: true })`). Cached photo and reminder cleanup hooks arrive with those services (US1/US3).
- **Clocks/timezone caveat**: `growth_measurements.measured_on` and `milestone_achievements.achieved_on` triggers compare against server `current_date`. Evaluate one-day tolerance like `children.birth_date` if a device in UTC+7 logs early-morning local dates and hits UTC previous-day rejection; revisit in US4/US5.
- **Placeholder assets**: app icon and splash remain neutral placeholders from Phase 1; no final logo or store assets created.

## Not Verified Yet

- **pgTAP not executed**: no Docker or local Postgres/pgTAP on this machine. SQL migrations were reviewed manually and the schema contract test parses them, but live Postgres execution, RLS behavior, trigger behavior, and RPC tests remain unverified. Run `pnpm supabase:start && pnpm db:reset && pnpm test:db` on a machine with Docker and fix any failures before the US2 backend checkpoint.
- **No native build or device run**: no development build, simulator/emulator, VoiceOver/TalkBack, 200% text, or night-mode visual verification yet. The iOS JS export passed only.
- **No real Supabase/PowerSync connection test**: auth, RPC, Storage, and uploader were verified with mocks/unit tests; two-device sync and real Supabase auth flows remain scenario checks for later phases.
- **No biometric/Apple/Google console setup**: Apple/Google OAuth client IDs, SHA fingerprints, and PowerSync deployment config are environment tasks still to do.
- **Health content reviewer**: still not confirmed; no health content downloaded or translated.
- **Theme persistence**: ThemeToggle changes in-memory theme; persisting `local_preferences.theme_mode` is wired with night-mode work (T038) and local data loading in US1.

## Next

T029: write failing US1 care domain tests (`src/domain/care/*.test.ts`) before implementing care logic and Today UI. Then run pgTAP once Docker/Supabase local is available.
