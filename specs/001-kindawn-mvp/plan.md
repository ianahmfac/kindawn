# Implementation Plan: Kindawn MVP

**Branch**: `001-kindawn-mvp` | **Date**: 2026-12-29 | **Spec**: [spec.md](./spec.md)

**Note**: This plan is authored from the Spec Kit plan workflow. Research and design artifacts are in this directory. The repository currently contains planning documents only; Phase 1 tasks scaffold the app.

## Summary

Build Kindawn, a local-first Expo mobile app for parents of children aged 0-36 months, with Supabase as backend and PowerSync as the sync engine. The app lets caregivers log feedings, pumping, diapers, and sleep in one or two taps offline; share one family space through invite codes; schedule device-local reminders; plot growth on WHO curves without judgment; keep CDC milestone firsts with private photos; show non-personalized ads in a few safe placements on the free tier; export and delete family data; and, after launch, manage a milk stash with CDC guidance. A premium ad-free tier is planned for later through a separate spec.

The implementation is sliced by user story. US1 (offline daily care and night mode) plus US2 (shared family space) form the first usable increment. US3-US6 plus US7 (approved non-personalized ads) complete the v1.0 launch scope. US8 (milk stash) ships after launch. Premium billing and social-style sharing are separate post-launch specs. Health content, privacy controls, ad guards, and accessibility are engineered into the foundation, not deferred. As of 2026-12-29 no Indonesian health-content reviewer is confirmed; unreviewed content stays in source language or is held from release, and reviewer recruitment is tracked as a launch risk.

## Technical Context

**Language/Version**: TypeScript in strict mode (version pinned by the Expo SDK 58 template). Node 26 LTS in `.nvmrc` (supported by the React Native 0.88 toolchain matrix: Node 22.13+, 24.3+, or 26+). pnpm 12 with `packageManager` pinned; lockfile committed.

**Primary Dependencies**:
- Expo SDK 58 (React Native 0.88, React 19.3), Expo Router, React 19, React Native New Architecture defaults.
- Backend: Supabase (Postgres, Auth, private Storage, Edge Functions), Supabase CLI for local development.
- Local data and sync: `@powersync/react-native`, `@powersync/react`, `@op-engineering/op-sqlite`, `@powersync/drizzle-driver`, `drizzle-orm`.
- Auth: Supabase Auth with native Sign in with Apple (`expo-apple-authentication`) and Google sign-in (`@react-native-google-signin/google-signin`) using ID-token exchange, plus email one-time code fallback; `expo-secure-store` for chunked session persistence.
- Notifications: `expo-notifications`, `expo-task-manager`, `expo-background-task` (best-effort refill).
- Ads: `react-native-google-mobile-ads` (Google Mobile Ads + UMP) as an Expo config plugin with Android/iOS app IDs from build env; non-personalized requests only, lazy SDK init after UMP consent, test IDs in development/preview, production IDs in release; no mediation, second ad network, ATT prompt, or analytics/attribution SDK. Premium billing is not installed in v1.
- UI: custom tokens and StyleSheet primitives, `expo-font` with bundled Fraunces and Plus Jakarta Sans, `phosphor-react-native` with `react-native-svg`, `d3-scale` and `d3-shape` for chart geometry, `react-native-safe-area-context`, `react-native-screens`, `expo-haptics`. `react-native-reanimated` and `react-native-gesture-handler` only when a concrete interaction needs them.
- Forms and validation: `react-hook-form`, `zod`, `@hookform/resolvers`.
- Dates and i18n: `date-fns` v4 with `@date-fns/tz`, `i18next`, `react-i18next`, `expo-localization`, `Intl` formatters.
- Media: `expo-image-picker`, `expo-image-manipulator`, `expo-image`, `expo-file-system`, `expo-sharing`.
- Export packaging: `expo-file-system` and `fflate` (or an equivalent pure JS zip library) to build JSON/CSV archives locally.
- Development and testing: ESLint (`eslint-config-expo`), Prettier, Jest (`jest-expo`), React Native Testing Library, Maestro, pgTAP via Supabase CLI, Deno tests for Edge Functions, EAS Build/Submit. Verification runs locally through pnpm scripts; no hosted CI or GitHub Actions workflow. Optional opt-in `@sentry/react-native` with PII scrubbing, gated on privacy review.

**Storage**:
- On device: SQLite through PowerSync with OP-SQLite; Drizzle defines typed tables, including `localOnly` tables for preferences, active timers, local reminders, photo upload queue, and sync failures.
- Server: Supabase Postgres with RLS, forward-only SQL migrations, security-definer RPCs, and one private Storage bucket `milestone-photos`. PowerSync Cloud (or self-hosted Open Edition) reads Postgres with bucket-per-space sync rules.
- Canonical values are integers (g, mm, ml, seconds) and UTC timestamps. Photos never enter SQLite.

**Testing**:
- Domain unit tests for WHO LMS growth, age and unit calculations, milestone selection, reminder planning, milk guidance, and Zod schemas.
- Component tests with RNTL for screens, forms, charts, and states.
- pgTAP for RLS, RPCs, invite flow, role checks, ownership transfer, deletion, and triggers.
- Deno tests for `delete-space` and `delete-account` Edge Functions with mocked storage/admin clients.
- Maestro E2E for critical flows on iOS and Android; physical-device checks for notifications, permission, photo library, timezone, and offline behavior.
- Contract test aligning Postgres migrations, Drizzle client schema, PowerSync sync config, and documented enums.
- Ad privacy tests: restricted-surface import/static guards, request-context allowlist, consent gate, night-mode unmount, test-vs-production ID config, dependency audit, and physical-device test-ad verification (AdMob test units) on iOS and Android.
- Two-device sync drills recorded in verification notes for online, offline, conflict, and revocation.

**Target Platform**: Android and iOS are confirmed for v1, covering phones and tablets in portrait and landscape. Minimums: iOS 15.1+ and Android API 24+ (Expo SDK 58, also the AdMob SDK v17 baseline). No web target. Development and release use EAS development builds and store builds; Expo Go is unsupported.

**Project Type**: Mobile application with managed backend in a single repository: root Expo app, `supabase/` backend directory, `powersync/` sync configuration.

**Performance Goals**:
- Log tap paints in the UI within 100 ms on the reference mid-range Android device.
- Today screen is interactive within 2 seconds warm and 3 seconds cold with no network on the reference device.
- 60 fps while scrolling a 200-entry timeline on reference devices.
- Online change propagation to a second device within 5 seconds at p95 in the test environment.
- Growth chart renders smoothly for 36 months of curves and at least 100 measurement points per child.

**Constraints**:
- Offline-first: reads and writes hit local SQLite; no network wait on save.
- iOS local-notification pending queue is limited (commonly observed around 64); planner caps at 60.
- PowerSync native adapter and native notifications require development builds.
- Every health number cites bundled WHO or CDC content; health content is never fetched at runtime.
- RLS everywhere; no service role in the app; invite codes hashed and rate-limited; photos private with short-lived signed access.
- Monetization: free tier with approved non-personalized AdMob/UMP ads in two placements only; night mode, logging, health, family, onboarding, and data-control surfaces are ad-free. No behaviorally targeted ads, mediation, other ad networks, analytics/attribution SDKs, or ATT prompt. Child/family data never enters ad requests. Premium is post-launch through a separate spec; no billing SDK or purchase UI in v1.
- Health content reviewer is not yet confirmed; source-language fallback or holding affected content from release is required until a named reviewer signs off. Ads and future social sharing require Indonesian PDP Law, Google Play, and App Store review; not legal advice.
- Accessibility: WCAG 2.2 AA, 44 pt / 48 dp minimum targets, 64 pt night-mode primary targets, 200% dynamic type, screen-reader alternatives for charts, reduced motion.
- Bahasa Indonesia default, English second; health translations require named human reviewer.

**Scale/Scope**:
- 0-36 months; 7 user stories; approximately 35-45 screens/sheets including modals, states, and settings.
- Household design target: up to 6 members and 4 active children per space; about 200 care entries per child per day. Initial scale assumption: 10,000 monthly active families in one region close to Indonesia (to validate before launch).
- PowerSync syncs all rows for a family space (small per-family dataset). Photo bytes are capped at 5 MB after re-encode.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate question | Plan evidence | Status |
|---|---|---|---|
| I. Family-Controlled Data and Sharing | Can parents enter name/weight/birth date/photos; is sharing parent-controlled; is child data kept out of ads and logs; deny-by-default access? | Core child fields and photos are stored/displayed/exported; RLS on every table, RPC-only membership/invites, private bucket, signed URLs, `get_my_space_ids` reconciliation, export/deletion, ad request allowlist and private-by-default future sharing | PASS |
| II. Inform, Never Diagnose | Every health number cited; no judgment labels; no dosing or AI advice? | Versioned WHO and CDC content, LMS contract with neutral copy, milestone framing, milk guidance as cited content, explicit non-goals | PASS |
| III. One-Handed at 3 AM | At most two taps for common logs, no keyboard, offline, night mode, undo? | US1 requirements FR-013-FR-024, local active timers, Today quick actions, night-mode target sizes, undo contract | PASS |
| IV. Offline-First, Shared Truth | Local SQLite read/write first, PowerSync + RLS, visible sync state, deterministic conflicts? | PowerSync/OP-SQLite/Drizzle, uploader contract, sync_failures, server-authoritative LWW, two-device tests | PASS |
| V. Boring Stack, One Source of Truth | One stack, one domain data source, approved monetization SDK only? | Expo SDK 58 + Supabase + PowerSync; reactive local queries; explicit no Redux/Zustand/TanStack Query for domain data; only `react-native-google-mobile-ads` + UMP approved for ads; billing deferred | PASS |
| VI. Content Is Versioned and Reviewed | Bundled content, provenance, checksums, reviewed translations, reference tests? | `src/content/` and `content-sources/`, manifests, reviewer metadata, growth reference tests, copy scans | PASS |
| VII. Verified Before Claimed | Tests per layer, device checks, accessibility and revocation tests? | Testing strategy, pgTAP matrix, Maestro, device notification matrix, verification notes, Definition of Done | PASS |
| VIII. Spec Before Code | Spec, plan, data model, contracts, tasks produced and kept in sync? | This spec directory; local verification and docs checks require updates when behavior changes | PASS |
| IX. Ads Stay Out of the Way | Are ads limited to two safe placements, non-personalized, ad-free in night/sensitive flows, and blocked from unsafe categories? | US7, FR-066-FR-075, `contracts/ads-and-monetization.md`, `docs/MONETIZATION.md`; test-ID config, consent gate, request allowlist, and device tests; no billing UI in v1 | PASS |

**Post-Design Re-check**: All gates remain PASS after adding US7 ads, the ad contract, and the Kindawn naming/owner decisions. PowerSync replaces a higher-risk custom sync implementation. AdMob/UMP is an approved third-party SDK under the amended Principle I, V, and IX; it is isolated to two placements. No constitutional violations require complexity tracking.

## Project Structure

### Documentation (this feature)

```text
specs/001-kindawn-mvp/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── tasks.md
├── checklists/
│   └── requirements.md
└── contracts/
    ├── data-and-access.md
    ├── growth-calculation.md
    ├── reminder-scheduling.md
    ├── storage-and-photos.md
    ├── milestones-and-content.md
    └── ads-and-monetization.md
```

### Project Documentation

```text
AGENTS.md                 # Operational rules for coding agents
DESIGN.md                 # Visual direction, palette, type, layout, motion, avoids
README.md                 # Entry point and document map
docs/
├── TECH_STACK.md         # Chosen stack, versions, rationale, alternatives, accounts
├── MONETIZATION.md       # Ads model, free vs premium, social-sharing direction, compliance notes
├── PRODUCT_IDEAS.md      # Added ideas, gaps in the original brief, open questions
├── ads/                  # AdMob setup, UMP messages, blocked categories, test devices
└── launch/               # Privacy review, store declarations, content review evidence
.specify/                 # Spec Kit templates, constitution, scripts, feature.json
.opencode/commands/       # Spec Kit slash commands for OpenCode
```

### Source Code (repository root)

```text
src/
├── app/                              # Expo Router routes (thin files only)
│   ├── _layout.tsx                   # Providers, theme, auth gate, sync lifecycle
│   ├── (auth)/
│   │   ├── sign-in.tsx
│   │   └── verify-email.tsx
│   ├── (onboarding)/
│   │   ├── profile.tsx
│   │   ├── create-space.tsx
│   │   ├── child.tsx
│   │   └── ready.tsx
│   ├── (tabs)/
│   │   ├── _layout.tsx
│   │   ├── index.tsx                 # Today
│   │   ├── growth.tsx
│   │   ├── firsts.tsx
│   │   └── more.tsx
│   ├── log/
│   │   ├── nursing.tsx
│   │   ├── bottle.tsx
│   │   ├── pump.tsx
│   │   ├── diaper.tsx
│   │   └── sleep.tsx
│   ├── reminders/
│   │   ├── index.tsx
│   │   └── edit.tsx
│   ├── growth/
│   │   ├── add.tsx
│   │   └── [indicator].tsx
│   ├── milestones/
│   │   ├── index.tsx
│   │   └── [key].tsx
│   ├── stash/                        # US8
│   │   ├── index.tsx
│   │   └── add.tsx
│   ├── family/
│   │   ├── index.tsx
│   │   └── invite.tsx
│   ├── settings/
│   │   ├── index.tsx
│   │   ├── appearance.tsx
│   │   ├── ads.tsx                   # "Tentang iklan & privasi" (US7)
│   │   ├── data.tsx
│   │   └── sources.tsx
│   └── invite/
│       └── redeem.tsx
├── components/                       # Shared primitives: Screen, Button, PressableScale,
│                                     # Sheet, Field, Stepper, Toast, EmptyState, SyncBanner
├── features/
│   ├── auth/                         # Sign-in UI, session provider, SecureStore adapter
│   ├── family/                       # Space/child management, invites, members, reconciliation
│   ├── care/                         # Today, quick logs, timers, timeline, undo
│   ├── reminders/                    # Reminder UI, permission flow, notification task
│   ├── growth/                       # Growth entry, chart, table, source sheet
│   ├── milestones/                   # Checklists, achievement sheet, timeline, photo picker
│   ├── ads/                          # US7 consent/placement hooks, explanation sheet
│   ├── milk-stash/                   # US8 stash UI and conversion to bottle feed
│   ├── data-controls/                # Export archive, account deletion, legal links
│   └── settings/                     # Theme, language, sources, sync diagnostics
├── db/
│   ├── schema.ts                     # Drizzle tables (synced + localOnly)
│   ├── client.ts                     # PowerSyncDatabase + Drizzle wrapper
│   ├── queries/                      # Typed query builders and hooks
│   ├── mutations/                    # Local-first write functions (feedings, sleep, ...)
│   └── local-preferences.ts
├── domain/                           # Pure TypeScript, no React Native or Expo imports
│   ├── age/                          # Local day boundaries, completed months, corrected age
│   ├── care/                         # Validation, timer math, quick-log defaults
│   ├── growth/                       # WHO LMS loaders, z-score, percentile, curve sampling
│   ├── milestones/                   # Checklist selection, catalogue lookups, timeline order
│   ├── reminders/                    # Pure planner: pump interval, gap, fixed times, queue cap
│   ├── milk-storage/                 # US8 state machine and guidance derivation
│   └── shared/                       # Result types, unit constants, brand tokens for domain limits
├── content/                          # Bundled, reviewed, versioned content + manifests
│   ├── who/
│   ├── cdc-milestones/
│   ├── cdc-milk-storage/
│   └── sources.ts
├── services/
│   ├── supabase.ts
│   ├── auth.ts
│   ├── storage.ts                    # Signed URLs, uploads, photo cache
│   ├── photo-pipeline.ts             # Resize, re-encode, EXIF strip, queue worker
│   ├── notifications/                # expo-notifications adapter, background task, deep links
│   ├── ads/                          # AdMob/UMP config, consent, lifecycle, request context
│   ├── sync/
│   │   ├── uploader.ts               # Supabase uploader + fatal error persistence
│   │   ├── lifecycle.ts              # Connect/disconnect, membership reconciliation
│   │   └── status.ts
│   ├── export.ts
│   ├── account-deletion.ts
│   └── diagnostics.ts                # PII-free logging helpers
├── design/
│   ├── tokens.ts                     # Palette, spacing, radii, type scale, targets
│   ├── themes.ts                     # day, dark, night themes
│   ├── ThemeProvider.tsx
│   └── useTheme.ts
├── i18n/
│   ├── index.ts
│   └── locales/
│       ├── id.json
│       └── en.json
└── lib/                              # UUIDv7, clock abstraction, small helpers
assets/
├── fonts/                            # Fraunces, Plus Jakarta Sans (OFL licenses included)
└── images/                           # Approach-approved assets only
content-sources/                      # Unmodified upstream files + transformation provenance
supabase/
├── config.toml
├── migrations/                       # Forward-only SQL migrations, RLS, functions, triggers
├── functions/
│   ├── delete-space/
│   ├── delete-account/
│   └── _shared/
└── tests/                            # pgTAP suites
powersync/
└── sync-config.yaml
.maestro/                             # E2E flows
tests/
├── contracts/                        # Schema/sync/content contract tests
└── fixtures/                         # Factories, fake clocks, test users
docs/verification/                    # Device matrices and verification notes
docs/ads/                             # AdMob/UMP setup and category blocks
```

**Structure Decision**: Single root Expo app plus `supabase/` and `powersync/` directories. Feature modules own their UI and domain calls; route files stay thin and only compose screens. Pure domain code lives under `src/domain` with no Expo/React Native imports, so growth, reminder, and milestone logic runs in fast Jest tests. Backend authorization lives in Postgres RLS/RPCs, with only two Edge Functions. No monorepo tooling is added for v1; a shared workspace package can be introduced only if web/admin surfaces appear.

## Delivery Phases

1. **Setup**: scaffold Expo SDK 58, TypeScript, tooling, Supabase local config, EAS profiles, design tokens and fonts, i18n, test harness. Output: runnable development build and local verification script.
2. **Foundational**: Postgres migrations for all synced tables, RLS helpers, triggers, PowerSync sync config, Drizzle local schema and localOnly tables, auth and onboarding, app shell, child profile, sync lifecycle, uploader, design primitives, test fixtures. Blocks every user story.
3. **US1 (P1)**: offline one-tap daily care, timers, Today, timeline, undo, night mode, accessibility.
4. **US2 (P1)**: invite RPCs/UI, member management, ownership transfer, revocation reconciliation, two-device sync and conflict behavior. Combined with US1 this is the first usable increment.
5. **US3 (P2)**: reminder planner, local notification adapter, permission flow, reminder screens, notification actions and background rebuild.
6. **US4 (P2)**: WHO content ingestion and validation, growth calculator, growth entry, SVG chart, table, source view.
7. **US5 (P2)**: CDC content ingestion and translation review gate, checklist selection, achievement checking, photo pipeline and queue, firsts timeline.
8. **US6 (P2)**: export archive, Edge Functions for space/account deletion, legal and source pages, privacy scans.
9. **US7 (P2, launch)**: AdMob/UMP setup, consent flow, two labeled placements, placement guards, blocked categories, test/production ID config, ad privacy tests, and physical-device verification. Completes v1.0 launch scope together with US1-US6.
10. **US8 (P3, post-launch)**: milk stash model, CDC guidance, state machine, use-first sort, feed conversion, thaw reminders.
11. **Polish and release**: cross-story performance, accessibility audit, security review, content review sign-off or source-language fallback, real-device matrices, store assets including "Contains ads" declarations, privacy policy and data safety forms, release build. Premium billing and social-style sharing are not part of this release.

## Contracts and Decision Records

| Artifact | Purpose |
|---|---|
| [data-model.md](./data-model.md) | Canonical fields, tables, RLS, local-only tables, sync rules, deletion behavior |
| [contracts/data-and-access.md](./contracts/data-and-access.md) | RPCs, Edge Functions, uploader semantics, reconciliation, RLS test matrix |
| [contracts/growth-calculation.md](./contracts/growth-calculation.md) | WHO LMS method validation gate, formulas, display wording, tests |
| [contracts/reminder-scheduling.md](./contracts/reminder-scheduling.md) | Pure planner rules, queue cap, rebuild triggers, notification actions |
| [contracts/storage-and-photos.md](./contracts/storage-and-photos.md) | Private bucket, image pipeline, queue, replace/remove, export, cleanup |
| [contracts/milestones-and-content.md](./contracts/milestones-and-content.md) | CDC catalogue, checklist selection, copy rules, milk guidance, provenance |
| [contracts/ads-and-monetization.md](./contracts/ads-and-monetization.md) | Allowed ad placements, restricted surfaces, request allowlist, consent flow, blocked categories, build/test IDs, future premium constraints |
| [research.md](./research.md) | Decisions, alternatives, sources, implementation gates |
| [quickstart.md](./quickstart.md) | Target commands and validation scenarios after scaffolding, including the US7 ad verification scenario |
| [docs/MONETIZATION.md](../../docs/MONETIZATION.md) | Business model: free ad-funded tier, planned premium, social-sharing direction, compliance notes |

## Complexity Tracking

No Constitution Check violations. Complexity intentionally accepted and monitored:

| Accepted complexity | Why needed | Simpler alternative rejected because |
|---|---|---|
| PowerSync service plus Supabase | Offline-first real-time sharing with revocation needs a sync engine | Custom outbox risks data loss and conflict bugs; online-only breaks 3 AM use |
| Local + Postgres schemas | Drizzle on-device and SQL migrations on server serve different runtimes | A single generated schema hides RLS and Postgres features; contract tests control drift |
| Two Edge Functions | Storage cleanup and auth admin operations need service-role privileges outside the app | Doing them in the client would require secrets on device |
| AdMob + UMP native SDK | Owner chose ads as the v1 revenue source; AdMob has the best fill and tooling for the target market, with UMP consent built in | Direct-sold house ads are hard to scale for a new app; personalized ads and mediation add tracking and policy risk we reject; no-ads was overridden by the owner |

## Key Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| WHO LMS granularity or interpolation differs from official outputs | Wrong health numbers | Mandatory method validation gate before US4 merge; reference tests; out-of-range disabled |
| Indonesian health copy unreviewed or inaccurate | Harm and trust loss | Reviewer metadata; source-language fallback; copy scans; no unreviewed translation shipped as final |
| PowerSync/Supabase revocation leaves ghost local rows | Privacy breach on removed device | Sync rules plus `get_my_space_ids` reconciliation, local wipe routine, pgTAP and two-device test |
| iOS pending-notification limit or background task not running | Missed reminders | Cap 60, one-off rolling queue with >=7 day coverage, rebuild on foreground/log changes, physical-device tests |
| Multi-op local transaction split across PostgREST | Partial server state | Keep multi-op cases minimal, verify affected rows, persist sync failures, reconcile from server, surface correction; test milk conversion |
| Translation and store compliance delays | Launch slip | Start privacy policy, data safety forms, and reviewer recruitment during US3-US5, not at the end |
| Expo SDK 59 released during implementation | Upgrade churn | Start on SDK 58; schedule a dedicated upgrade spike after 59 stable and PowerSync/OP-SQLite compatibility confirmed |
| Real physical-device checks cannot run in automated tests | Native bugs reach release | Maintain a manual device matrix in `docs/verification/`; no release without recorded pass |
| Ad SDK leaks child data or violates store/ad policy | Trust loss, rejection, legal exposure | Allowlist-only request context, no child data in ads, static/unit guard tests, non-personalized only, blocked categories, UMP consent before init, privacy policy and store declaration updates, legal review before launch |
| Ads damage 3 AM usability or retention | Core value eroded | Only two placements, zero ads in night mode/logging/health/family flows, no interstitials/rewarded/app-open, offline/no-fill collapse, physical-device checks, monitor feedback after launch |
| Ads revenue may be low relative to cost; premium delayed | Sustainability risk | Track cost per family and ad revenue after launch; keep premium spec ready; do not expand ad intrusiveness to compensate. The owner accepts ads as the initial revenue bet |
| No health-content reviewer confirmed yet | Indonesian health copy may be delayed or source-language only | Recruit a qualified reviewer now; ship source-language health content with a clear label or hold affected content; record status in `docs/verification/content-review.md` |

## Phase 0 and Phase 1 Outputs

- Phase 0: `research.md` (complete, with open implementation validations called out per decision).
- Phase 1: `data-model.md`, `contracts/*.md`, `quickstart.md`, and updated Constitution Check (complete).
- Phase 2: `tasks.md` generated from this plan and the spec (complete; see task file for current 112-task breakdown).
