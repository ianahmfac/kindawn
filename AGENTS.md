# AGENTS.md

Operational rules for coding agents working on **Kindawn** (working brand name; subject to trademark and domain clearance), a local-first React Native companion for parents of children aged 0-36 months.

Read these before changing code, in order:

1. `.specify/memory/constitution.md` (non-negotiable principles)
2. `specs/001-kindawn-mvp/spec.md` and `specs/001-kindawn-mvp/plan.md`
3. `specs/001-kindawn-mvp/data-model.md` and `specs/001-kindawn-mvp/contracts/`
4. `DESIGN.md` for any user-facing or copy change
5. `docs/TECH_STACK.md` for chosen libraries and rejected alternatives

Phase 1 (Setup, T001-T009) and Phase 2 (Foundational, T010-T028) are implemented: Expo SDK 58 scaffold, tooling, design tokens/themes/fonts, i18n, core helpers, content provenance, diagnostics, Supabase migrations/RLS/RPC/Storage, PowerSync sync config, Drizzle schemas, uploader, auth/onboarding routes, tab shell, design primitives, and tests. T029-T034 (US1 pure care domain logic, persisted local timers, snapshot-based care mutations/queries, the Today screen, and the bottle quick-log sheet) are also implemented; implementation continues at T035 (US1 nursing and pumping timer screens). See `docs/verification/phase1-setup.md` and `docs/verification/phase2-foundational.md` for what was verified and what remains device-only or database-run-only (pgTAP tests still need a machine with Docker/Supabase running).

## 1. Non-Negotiable Rules

- **Inform, never diagnose.** Growth charts show position on a curve; they never judge. Never ship "normal", "abnormal", "delayed", "terlambat", "stunting", "underweight", "obese", traffic lights, risk scores, or "should have" as app conclusions. Milestones describe what most children do; they are not a screening result.
- **Cite every health number.** WHO growth tables, CDC milestones, and CDC milk storage guidance are bundled, versioned content with publisher, source URL, retrieval date, checksum, and reviewed translations. No health numbers hardcoded in components. No runtime fetch for health data.
- **Offline-first.** Saves never wait on the network. UI reads and writes local SQLite through PowerSync and Drizzle; the server is the sync and conflict authority. Network errors never block a log.
- **3 AM usability.** Common logs take at most two taps, no keyboard, with Undo for at least 5 seconds. Night mode is a first-class theme with primary targets of at least 64 pt on phones. Active nursing and pumping timers survive app kill.
- **Family-controlled data and sharing.** Parents can enter and store a child's name, weight, birth date, notes, and photos; these are core app data and must be displayed, editable, exportable, and shareable through features that explicitly opt in. Default is private to the family space. Future social-style sharing (parent-managed profiles, selected moments, circles, reactions, comments) is a post-v1.0 direction that requires its own spec, opt-in controls, moderation, and legal review. Child data is never sold, never sent in ad requests, and never used for behavioral targeting; raw child fields, invite codes, and tokens never go into logs, crash breadcrumbs, analytics, non-generic notification bodies, or error diagnostics.
- **Ads stay out of the way.** v1.0 is ad-funded. Ads are allowed only through `react-native-google-mobile-ads` (AdMob + UMP) in non-personalized mode, in the two placements defined by `specs/001-kindawn-mvp/contracts/ads-and-monetization.md`: an end-of-scroll banner on Today in day/dark mode and a labeled native card under "Untuk Orang Tua" in More. Never show ads in night mode, onboarding/sign-in, logging sheets, timers, growth, milestones, reminders, family/invite management, export/delete, or source pages. No interstitials, app-open ads, rewarded video, autoplay sound/video, mediation, second ad network, behavioral tracking, or ATT prompt for non-personalized ads. Ads carry the app-rendered label "Iklan" and block unsafe categories (breast-milk substitutes/infant formula/follow-up formula, tobacco, alcohol, gambling, dating, weight-loss, medical claims; the formula-ad block follows PP No. 28/2024 Article 33 and the WHO Code in Indonesia). Formula and mixed feeding remain first-class logging options and must never be shamed or restricted. Premium ("Kindawn Plus") is planned later through a separate spec; do not add billing SDKs or fake purchase buttons in v1.0.
- **Deny by default.** RLS on every synced table. Membership and invite writes happen only through security-definer RPCs. The Supabase service role key never ships in the app. Photos live in a private bucket with short-lived signed URLs.
- **Accessibility and privacy are gates.** Not follow-ups. A screen without empty/loading/error/offline states, accessible labels, and night-mode checks is not done.
- **Spec before code.** Non-trivial work follows Spec Kit. Update spec, plan, data model, contracts, and tasks in the same change when behavior or schema moves.

## 2. Tech Stack (Source of Truth: `docs/TECH_STACK.md`)

| Layer | Choice | Notes |
|---|---|---|
| Runtime | Expo SDK 58 (React Native 0.88, React 19.3), TypeScript strict, Expo Router | Start on stable 58; SDK 59 upgrade is a separate post-stable task |
| Tooling | Node 26 in `.nvmrc`, pnpm 12 pinned, EAS Build/Submit, local verification scripts | No hosted CI or GitHub Actions pipeline; run `pnpm verify` locally before committing or releasing. Do not switch package manager without an approved plan change |
| Device builds | EAS development builds and store builds | Expo Go is unsupported (native OP-SQLite and notifications) |
| Local data | `@powersync/react-native`, `@op-engineering/op-sqlite`, `@powersync/react`, `@powersync/drizzle-driver`, `drizzle-orm` | `localOnly` tables for device state; no second database library |
| Backend | Supabase Postgres, Auth, private Storage, Edge Functions | Forward-only SQL migrations, RLS, security-definer RPCs, pgTAP |
| Auth | Supabase Auth: native Apple and Google ID-token exchange, email OTP fallback; `expo-secure-store` | Session storage adapter must handle SecureStore size limits |
| Notifications | `expo-notifications` local only, `expo-task-manager`, `expo-background-task` | Device-local reminders; no remote push in v1; cap at 60 pending |
| UI | Custom tokens and StyleSheet primitives, bundled Fraunces and Plus Jakarta Sans, Phosphor icons, `react-native-svg` | No heavy UI kit; no raw hex outside `src/design` |
| Charts | `react-native-svg`, `d3-scale`, `d3-shape`, pure LMS domain module | No Skia chart library in v1 |
| Forms and validation | `react-hook-form`, `zod`, `@hookform/resolvers` | Zod schemas for all user input and local mutations |
| Dates and i18n | `date-fns` v4 with `@date-fns/tz`, `i18next`, `react-i18next`, `expo-localization`, `Intl` | `id` default, `en` second; no moment.js |
| Media | `expo-image-picker`, `expo-image-manipulator`, `expo-image`, `expo-file-system`, `expo-sharing` | Resize, JPEG re-encode, strip EXIF; private bucket only |
| Testing | Jest (`jest-expo`), RNTL, Maestro, pgTAP, Deno tests | Domain tests first, then data, UI, device checks |
| Ads | `react-native-google-mobile-ads` (Google Mobile Ads + UMP), Expo config plugin with app IDs | Non-personalized only; lazy init after consent and only on allowed day/dark surfaces; test IDs in dev/preview, production IDs in release; see `contracts/ads-and-monetization.md` |
| Premium billing (later) | StoreKit / Google Play Billing via a provider chosen in the premium spec | Not installed in v1; no purchase UI yet |
| Observability | Sync status UI and local structured diagnostics; Sentry optional, opt-in, scrubbed | No analytics SDK in v1; ads are the only approved third-party SDK category |

Explicitly rejected for v1 unless the plan changes: bare React Native CLI, Flutter, Expo Go support, custom outbox sync, WatermelonDB, Firebase, Redux/Zustand/MobX/TanStack Query for domain data, Tamagui/gluestack/NativeWind, Skia chart libraries, remote push infrastructure, analytics/attribution/behavioral-ad SDKs, ad mediation or additional ad networks, personalized or cross-app-tracked ads, interstitials/app-open/rewarded ads, billing SDKs before the premium spec, service-role keys in the client, and runtime-fetched health content.

## 3. Repository Structure

```text
src/app/                 Expo Router routes only (thin composition files)
src/components/          Shared design primitives (including labeled ad containers)
src/features/<domain>/   Feature UI, hooks, feature-specific components (including ads placement policy)
src/db/                  Drizzle schema, PowerSync client, queries, mutations, local stores
src/domain/              Pure TypeScript domain logic (no React Native or Expo imports)
src/content/             Bundled WHO/CDC content, manifests, sources
src/services/            Supabase, auth, storage, photo pipeline, sync, notifications, ads, export, diagnostics
src/design/              Tokens, themes, ThemeProvider
src/i18n/                i18next setup and locale files
src/lib/                 Small platform-agnostic helpers
assets/                  Fonts and approved images only
content-sources/         Unmodified upstream health content and provenance
supabase/                Migrations, Edge Functions, pgTAP tests
powersync/               sync-config.yaml
tests/                   Contract tests, fixtures, cross-cutting test helpers
.maestro/                E2E flows
specs/NNN-name/          Spec Kit artifacts per feature
docs/                    Tech stack, monetization, product ideas, ads setup, decisions, verification notes, launch pack
```

Placement rules:
- Route files in `src/app/` only wire providers and render a screen from `src/features/`. Keep them thin.
- Pure calculations and rules go in `src/domain/` with zero React Native or Expo imports, so Jest runs them fast and they can be reused by scripts.
- SQL, RLS, RPCs, and triggers live in `supabase/migrations/`. Edge Functions live in `supabase/functions/`.
- Any new synced table or column means updating, in one PR: Postgres migration, `src/db/schema.ts`, `powersync/sync-config.yaml`, `data-model.md`, and `tests/contracts/schema-contract.test.ts`.
- Any new local-only table/column means updating `src/db/local-schema.ts`, `data-model.md`, and Zod schemas; never add it to Postgres or sync config.

## 4. Spec-Driven Development Workflow (GitHub Spec Kit)

Spec Kit 1.5.1 is initialized for OpenCode in `.opencode/commands/` with artifacts in `.specify/` and `specs/`.

Commands, one step at a time with review between steps:

1. `/speckit.constitution` for principle changes only.
2. `/speckit.specify` for a new feature. Write what and why, no stack details. Keep the spec under `specs/NNN-name/`.
3. `/speckit.clarify` when a high-impact ambiguity remains. Never plan with unresolved markers.
4. `/speckit.plan`: produce `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`; pass the Constitution Check before and after design.
5. `/speckit.tasks`: dependency-ordered tasks by user story with exact paths and `data-model.md` field citations.
6. `/speckit.analyze` and `/speckit.checklist` for non-trivial work before implementation.
7. `/speckit.implement`: execute phase by phase, story by story. Stop at each checkpoint, verify independently, then continue.
8. `/speckit.converge`: find remaining gaps, append tasks, repeat until acceptance criteria and gates pass.

Rules:
- The current feature is `specs/001-kindawn-mvp/` (`.specify/feature.json` points to it).
- New features get the next sequential number and their own spec directory. One feature per specify invocation.
- Trivial reversible fixes (typo, single style bug) may skip the full flow but still satisfy the Definition of Done.
- Do not silently change behavior that contradicts `spec.md`. Update the spec and checklist first, or open a question.
- After implementation changes a decision, update `plan.md`, `data-model.md`, `contracts/`, or `research.md` in the same change. `tasks.md` checkboxes reflect reality.
- Use `docs/decisions/NNN-title.md` for architectural decisions that do not fit in `research.md`.

## 5. Data, Sync, and Backend Rules

### Schema and IDs
- Canonical units are integers: grams (`*_g`), millimetres (`*_mm`), millilitres (`*_ml`), seconds (`*_seconds`). Convert to kg/cm only in the UI.
- Timestamps are UTC ISO-8601 in SQLite / `timestamptz` in Postgres. Calendar dates are `YYYY-MM-DD`; local-day grouping uses the device timezone through the shared date helpers.
- Client-generated UUIDv7 for all primary keys. Never use a remote sequence for synced rows.
- Every synced domain record carries `created_by`, `updated_by`, `created_at`, and `updated_at`, plus `deleted_at` where user deletion exists. Every synced child-scoped record carries `space_id`; `profiles` is user-scoped and `spaces`/`space_members` are space-scoped as defined in `data-model.md`. `space_invites` and `invite_redemption_attempts` never sync.
- Audit fields are server-managed (`set_audit_fields` trigger). `created_by`, `space_id`, `child_id`, and `created_at` are immutable on update for authenticated users.

### Local-first reads and writes
- Domain reads use PowerSync reactive queries (`useQuery` with `toCompilableQuery` for Drizzle queries). Do not copy synced rows into component state or a second cache.
- Domain mutations write to local SQLite first inside a transaction, generate UUIDv7, and return optimistic data for Undo. Never block a save on network.
- Active nursing and pumping timers live in `local_active_timers`; active sleep is a synced `sleep_sessions` row with `ended_at IS NULL`.
- Soft delete (`deleted_at`) for all user-visible deletes. Never issue hard `DELETE` on synced tables from app code.
- Use `localOnly` tables only for device state listed in `data-model.md` section 3.

### Sync uploader
- Process PowerSync's upload queue sequentially per `contracts/data-and-access.md` section 4.
- PUT = upsert with returned `id`; PATCH = update changed columns only with returned `id`. Requesting returned rows is mandatory because RLS can hide rows with a 200 and zero affected rows.
- Retryable errors (network, 408, 429, 5xx, expired token) throw so PowerSync retries. Fatal errors (Postgres 22xxx/23xxx, 42501, zero-row update) are persisted to `sync_failures` before completing the transaction, then surfaced in UI. Never silently drop a mutation.
- Never log payloads. `sync_failures.payload_json` stays local.
- Server acceptance order defines last-write-wins for edits to the same field. New rows from offline devices never collide because keys are client-generated.

### Backend authorization and RPCs
- RLS is enabled on every `public` table. Use `is_space_member` and `is_space_owner` with `USING` and `WITH CHECK`.
- Security-definer functions: `SET search_path = ''`, schema-qualified names, validate `auth.uid()`, revoke from `public` and `anon`.
- Memberships, invites, ownership transfer, and space deletion are RPC/Edge Function only. No client DML policy on `space_members` or invite tables.
- Migration files are forward-only. Never edit an applied migration; add a new one. Test from a clean database with `pnpm test:db`.
- Invite codes: 12 Crockford Base32 characters (>=60 bits), SHA-256 hash only, single-use, max 24h expiry, rate-limited. Raw codes never enter logs or analytics.
- Membership revocation: `get_my_space_ids` reconciliation on foreground, reconnect, checkpoint, and auth/zero-row failures. Wipe local rows, cached photos, photo queue, and local reminders for lost spaces before showing anything else.

### Photos and storage
- Bucket `milestone-photos` is private, JPEG only, 5 MB limit. Path format `{space_id}/{child_id}/{achievement_id}/{photo_uuid}.jpg`.
- Every selected image is resized (longest edge <=1600 px), re-encoded to JPEG 0.8 to strip EXIF/GPS, then stored in an app-private cache path before upload.
- Metadata syncs; bytes do not. `milestone_achievements.photo_storage_path` and `photo_uploaded_at` stay NULL until upload succeeds.
- Signed URLs expire in 10 minutes and are never stored in DB, logs, or notifications.
- Sign-out and membership loss purge the SQLite database (sign-out), cached images, queued uploads, and local reminders for affected spaces.

### Monetization, Ads, and Future Sharing

- Ads are implemented only through `src/services/ads/` and `src/features/ads/`, per `contracts/ads-and-monetization.md`. No ad imports inside `src/features/care`, `growth`, `milestones`, `reminders`, `family`, or `data-controls`; placements are composed only in Today (end of scroll, day/dark) and More ("Untuk Orang Tua").
- All ad requests use `requestNonPersonalizedAdsOnly: true`. Never pass child/space/user fields, notes, measurements, dates of birth, photos, invite codes, or health context to any ad API, custom targeting, callback, or deep link. The request context builder is allowlist-only and unit tested.
- Consent: gather UMP consent only when the first allowed ad surface opens in day/dark mode, show the short in-app explanation first, read `canRequestAds`, and call `mobileAds().initialize()` only when it is true. If consent is denied, the app works fully with no ads. Use the SDK's current consent API; verify method names against installed docs before coding.
- Night mode and restricted surfaces never mount ad components, never initialize the ad SDK, and never issue app-initiated ad requests. Switching to night mode unmounts the slot immediately.
- Build config: AdMob app IDs and unit IDs come from build environment variables; development/preview use `TestIds` and registered test devices, release uses production IDs and fails prebuild if missing. Remove UMP debug geography/test overrides from release. UMP consent is device-side only; never sync it to Postgres.
- No purchase or billing code in v1.0. Premium ("Kindawn Plus", later) requires a separate spec and must remove ads for the whole space, keep logging/night mode/export/deletion/source pages/core health data free, verify receipts server-side, and provide store-compliant restore and cancellation. No fake "remove ads" buttons before then.
- Social-style sharing is not in v1.0. Do not add public profile flags, feeds, reactions, or public storage buckets to existing tables. A later spec defines opt-in shared moments, circles, comments, reporting/blocking, moderation, adult-only accounts, and legal review; these features never feed ad targeting.

## 6. UI, UX, and Copy Rules

- Read `DESIGN.md` first. Apply antislop in `during` mode. Dials: ENERGY 1 / RHYTHM 2 / MOTION 1.
- Use tokens from `src/design/`. No raw colors, spacing, radii, or font sizes in feature code unless a documented exception is approved.
- Every screen defines loading, empty, error, offline, sync-pending, and night-mode states. Every interactive element performs a real action. No dead navigation items (antislop R-24).
- Touch targets: 44x44 pt iOS, 48x48 dp Android. Night-mode primary actions at least 64 pt tall. Contrast: 4.5:1 normal text, 3:1 large text and meaningful boundaries. Status is never color-only.
- Support dynamic type up to 200%, reduced motion, screen readers (accessible names, hints, values, focus order), and one-handed reach. Charts require a text summary and table alternative.
- Tablet layouts (>=600 dp) use the extra space (for example list-detail) and do not stretch phone cards. Test 320 pt phones too.
- All strings live in `src/i18n/locales/id.json` and `en.json`. Indonesian is the default. No sentence concatenation; use interpolation and plural rules. Dates, numbers, and units use `Intl`.
- Copy is plain, warm, specific, and calm. No medical judgment, no shaming ("Anda lupa"), no AI buzzwords ("seamless", "powerful", "effortless"), no fabricated claims, no em dash characters. Use commas, periods, colons, or parentheses.
- Health copy must be reviewer-approved for Indonesian. Until then, show source-language content with a clear label rather than machine translation presented as final.
- No emojis in headings, no fake testimonials, no fake statistics, no invented social proof.
- Do not create final logos, avatars, or marketing images without owner approval (antislop R-23). Use text or an explicit placeholder.
- Motion serves feedback and orientation only: press states, sheet transitions, milestone check, chart reveal. Respect reduced motion. No confetti, bouncing, or looping decoration.
- Ads are never part of the empty, loading, or error state of an app screen. They sit in their own labeled container using tokens, collapse cleanly when unavailable, and never shift controls or appear in night mode. Do not style an ad to look like app content.
- Future social/share controls must be explicit, default private, and never use pressure or public-by-default visibility for a child's photos or milestones.

## 7. Testing and Quality Gates

Target commands (created in Phase 1, T001-T004):

| Command | Purpose |
|---|---|
| `pnpm verify` | lint, format check, typecheck, Jest unit/component/contract tests |
| `pnpm test:db` | Supabase reset + pgTAP RLS/RPC suites |
| `pnpm test:functions` | Deno tests for Edge Functions |
| `pnpm test:e2e` | Maestro flows |
| `pnpm verify:all` | `verify` + `test:db` + `test:functions` |

Required by change type:
- Domain/calculation change: table-driven unit tests, including boundaries and invalid input. Content tests when sources or manifests change.
- Data layer or schema change: migration + pgTAP + schema contract test; test offline/online behavior where relevant.
- UI change: RNTL tests plus real verification on iOS and Android simulators and at least one physical device before release; day/dark/night themes; phone, 320 pt, tablet, landscape; VoiceOver/TalkBack and 200% text.
- Notification change: planner unit tests with fake clock and timezone; physical-device checks for permission, offline delivery, actions, deep links, and queue <=60.
- Auth/privacy change: RLS pgTAP, revocation/wipe test, no-secret/no-PII logging check, dependency audit when packages change.
- Ads/monetization change: placement guard tests (restricted surfaces import no ad components), request-context allowlist test, consent-gate test, night-mode unmount test, dependency audit (only approved ad SDK), test vs production ID config test, and physical-device checks recorded in `docs/verification/us7-ads.md`.
- Health content change: provenance manifest, checksum test, reference tests, copy scan, reviewer sign-off or source-language fallback.
- Bug fix: add a regression test that fails before the fix.

Definition of Done for every task and PR:
- Acceptance criteria in the linked spec story met; no out-of-scope behavior changes.
- Relevant tests written and passing; `pnpm verify` passes; database/function tests pass when touched.
- Offline, error, empty, loading, and sync states handled for user-facing changes.
- Accessibility, contrast, night mode, and copy rules checked; no forbidden judgment words or em dashes.
- No new child data in logs, crash reports, ad requests, or URLs; no secrets committed; no unapproved ad, analytics, attribution, or behavioral-tracking dependency added.
- Docs, spec artifacts, and `data-model.md` citations updated when decisions change.
- Verification evidence recorded in `docs/verification/` for story checkpoints. Never claim a device, visual, accessibility, or performance result you did not measure. State what was not verified.

## 8. Security and Privacy Checklist

- Run `scripts/audit-dependencies.mjs` after dependency changes. Only `react-native-google-mobile-ads` is allowed as an ad SDK. No analytics, attribution, mediation, second ad network, or behavioral-advertising packages in v1.
- AdMob/UMP setup: consent before SDK init, `nonPersonalizedOnly: true`, allowlisted request context, blocked categories applied, test IDs in dev/preview, production IDs in release, no ATT prompt for non-personalized ads. If Google's policy or legal review seems to require tracking or a different format, stop and amend the contract rather than enabling it silently.
- Child names, birth dates, weights, measurements, notes, and photos are allowed and expected in the family space and scene UI, as are formula and mixed-feeding logs without stigma; never log them, never include them in ad requests, crash reports, analytics, or non-generic notification text, and never expose them outside the access rules.
- Crash reporting (if enabled) is opt-in, off by default, scrubbed in `beforeSend`, and never includes child names, notes, measurements, dates of birth, photos, storage paths, invite codes, or tokens.
- Screenshots and logs used in debugging must not contain real child data. Use fixtures.
- Never commit `.env.local`, service role keys, Apple/Google secrets, EAS tokens, or PowerSync admin credentials.
- Invite codes are secrets: do not put them in analytics, clipboard is user-initiated only, share only via the system share sheet.
- Deleting an account or space is a server-verified operation. Owners with remaining members must transfer ownership or delete the space first. Shared records remain for the child's continuity and attribution becomes "Anggota yang keluar".
- Legal and privacy copy needs owner and qualified counsel approval before launch. Do not claim GDPR, HIPAA, PDP Law, or SOC 2 compliance without reviewed evidence. This project is not legal advice.
- Report security issues privately to the owner; do not open public issues with exploit details.

## 9. Code Conventions

- TypeScript strict. Avoid `any`; use `unknown` plus Zod parsing. Prefer `type` and small pure functions. Use named exports except route components required by Expo Router.
- DB columns use snake_case; TypeScript uses camelCase. Components use PascalCase filenames; routes use kebab-case filenames as required by Expo Router.
- React function components and hooks only. Derive state; do not mirror synced query results in `useState` or effects. Keep effects for external synchronization only (notifications, subscriptions, timers).
- No `console.log` in app code. Use `src/services/diagnostics.ts` with scrubbed event names and IDs only.
- Errors: use typed result types at domain boundaries, map RPC/upload error tokens to localized copy, never show raw Postgres or HTTP errors.
- Comments explain why, not what. No commented-out code. Load `antislop-code` before comment-cleanup work.
- Imports use the `@/*` alias, ordered external, internal, relative; no circular feature imports. Shared UI goes in `src/components`, feature-specific UI in the feature folder.
- Git: Conventional Commits (`feat(care): ...`, `fix(sync): ...`, `docs(spec): ...`), small focused commits, no secrets, one spec branch per feature where git is available.
- Formatting is Prettier's responsibility; lint rules are not disabled inline without a comment explaining why.

## 10. Commands Cheat Sheet (After Phase 1 Setup)

```bash
pnpm install
pnpm supabase:start
pnpm db:reset
pnpm powersync:validate
pnpm ios
pnpm android
pnpm verify
pnpm verify:all
pnpm test:e2e
```

See `specs/001-kindawn-mvp/quickstart.md` for full setup, validation scenarios, and the device matrix, `docs/MONETIZATION.md` for the business model, and `specs/001-kindawn-mvp/contracts/ads-and-monetization.md` for the binding ad rules.
