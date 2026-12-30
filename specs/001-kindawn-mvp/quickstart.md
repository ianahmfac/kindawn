# Quickstart and Validation Guide: Kindawn MVP

**Feature**: `001-kindawn-mvp` | **Plan**: [plan.md](./plan.md)

> Status note (2026-12-30): Phase 1 (T001-T009) and Phase 2 (T010-T028) are implemented. `pnpm install`, `pnpm verify`, `pnpm powersync:validate`, `pnpm verify:env`, `pnpm test`, `pnpm lint`, `pnpm typecheck`, and `pnpm expo export` work today. Commands that need a local Supabase/Docker stack or native tooling (`pnpm supabase:start`, `pnpm db:reset`, `pnpm test:db`, `pnpm test:functions`, `pnpm test:e2e`, `pnpm verify:all`) still need Docker/Deno/Maestro installed; on the current machine Docker and Deno are absent, so the pgTAP tests have not been executed yet. Update this file if the scripts change.

## 1. Prerequisites

- Node 26 LTS matching `.nvmrc` (React Native matrix minimum 22.13+, 24.3+, or 26+).
- pnpm 12 enabled through Corepack or a global install matching `packageManager`.
- Xcode 26 with an iOS 15.1+ simulator and a physical iPhone for notification and camera/photo checks.
- Android Studio with JDK 17, Android SDK compile/target 37, minSdk 24, an emulator, and a physical Android device.
- Supabase CLI, Deno (for Edge Function tests), Maestro CLI, EAS CLI (`pnpm dlx eas-cli` or global), and a PowerSync account or local instance for staging-style sync tests.
- Accounts and access: Expo/EAS, Apple Developer, Google Play Console (later for release), Supabase project, PowerSync instance, Google AdMob (Android and iOS apps, two ad units, UMP messages, blocked categories, test devices), and an optional Sentry project after privacy review.
- Fonts and licenses: Fraunces and Plus Jakarta Sans (SIL Open Font License) placed under `assets/fonts/` with their license files.
- Ad testing: AdMob test app/unit IDs or `TestIds` in development and preview builds, registered test device IDs, and UMP debug geography for consent-flow tests. Release builds require production AdMob IDs and must never use test IDs.

## 2. Environment Files

Copy `.env.example` to `.env.local` after Phase 1 creates it. Expected public variables:

```bash
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
EXPO_PUBLIC_POWERSYNC_URL=
EXPO_PUBLIC_APP_ENV=development
EXPO_PUBLIC_ADMOB_ANDROID_APP_ID=
EXPO_PUBLIC_ADMOB_IOS_APP_ID=
EXPO_PUBLIC_ADMOB_TODAY_BANNER_UNIT_ID=
EXPO_PUBLIC_ADMOB_MORE_NATIVE_UNIT_ID=
```

AdMob account setup, UMP message configuration, blocked categories, and test-device documentation live in `docs/ads/admob-setup.md` (created in T088). Development and preview may run with Google test IDs; production builds fail the config check when real IDs are missing or test IDs are supplied.

- Only public configuration belongs in `EXPO_PUBLIC_*`.
- `SUPABASE_SERVICE_ROLE_KEY`, PowerSync admin credentials, Apple/Google client secrets, and EAS tokens stay in Supabase function secrets, EAS environment variables, or local shell profiles that are gitignored.
- Never put production credentials in development builds.

## 3. First Run (after Phase 1 setup)

```bash
pnpm install
pnpm supabase:start              # local Postgres, Auth, Storage, Edge runtime
pnpm db:reset                    # apply migrations, RLS, RPCs, seeds, run pgTAP
pnpm db:seed                     # optional local fixtures: two users, one space, one child
pnpm powersync:validate          # validate powersync/sync-config.yaml
pnpm start                       # Expo dev server for a development build
pnpm ios                         # build/run development client on iOS simulator
pnpm android                     # build/run development client on Android emulator
```

A cloud staging environment is used for PowerSync sync tests. Local-only work (domain tests, component tests, pgTAP, local SQLite, local notifications) runs without PowerSync Cloud.

## 4. Quality Commands

| Command | What it runs |
|---|---|
| `pnpm lint` | ESLint with `eslint-config-expo`, no warnings in changed files |
| `pnpm format:check` | Prettier check |
| `pnpm typecheck` | `tsc --noEmit` with strict mode |
| `pnpm test` | Jest domain, component, and contract tests |
| `pnpm test:watch` | Jest watch mode |
| `pnpm test:db` | Local Supabase reset plus pgTAP RLS/RPC suites |
| `pnpm test:functions` | Deno tests for `delete-space` and `delete-account` |
| `pnpm test:e2e` | Maestro flows in `.maestro/` against a built dev/preview app |
| `pnpm verify` | lint, format check, typecheck, and unit/component/contract tests |
| `pnpm verify:all` | `verify`, `test:db`, and `test:functions` (requires local Supabase) |

There is no GitHub Actions or hosted CI pipeline. Before merging or releasing, run `pnpm verify`, `pnpm test:db`, `pnpm test:functions`, and the schema contract test locally.

## 5. End-to-End Validation Scenarios

Each scenario maps to a user story and is the independent test for its checkpoint. Record evidence in `docs/verification/<feature>.md` with date, device/OS, build number, result, and notes. Use real devices for anything marked "physical".

### Scenario A: US1 offline daily care and night mode

Setup: one signed-in account, one child, device in airplane mode after initial onboarding, app restarted so network is truly unavailable.

1. From Today, tap the bottle quick action with the last-used volume. Entry saves in one tap, confirmation with Undo appears, timeline updates.
2. Open bottle sheet, pick another preset or use stepper, switch type to formula, save without keyboard. Entry appears.
3. Start nursing timer, wait, switch side, finish. Feeding stores left/right seconds. Kill the app while a second timer runs; reopen; timer continues from original start and can be finished or discarded.
4. Log wet diaper in one tap; tap Undo within 5 seconds; entry disappears.
5. Start sleep; confirm active sleep indicator; end sleep. With a second device online, start sleep on device A and stop on device B.
6. Toggle night mode. Verify low-glare palette, primary targets at least 64 pt via the accessibility inspector or layout test, and that bottle, diaper, pump, and sleep remain reachable one-handed.
7. Relaunch offline; all entries and timers are intact.

Expected: all steps succeed offline; no blocking network errors; no duplicate entries after reconnect.

### Scenario B: US2 family space, sync, conflicts, revocation

Setup: two accounts on two physical devices, local/staging backend, one child, both members online.

1. Owner creates invite; code shown once with expiry. A second create/revoke flow works; expired/used codes fail with neutral messages.
2. Second account redeems code; both see the child and existing entries.
3. Device A logs a bottle; appears on device B within 5 seconds with author label.
4. Device B goes offline, logs diaper and edits a note; reconnect; entries merge, no duplicate.
5. Both devices offline edit different fields of the same feeding; reconnect; both fields survive. Then edit the same field differently; reconnect; both converge to the later server-accepted value.
6. Owner opens members, removes caregiver. Removed device on next online check shows access-ended screen; SQLite rows, local reminders, queued photos, and cached photos for that space are gone (verified by local DB inspection in debug build).
7. Owner with a remaining member tries to leave or delete account; blocked with transfer/delete options. Transfer ownership works; old owner becomes caregiver.

Expected: zero cross-space access in pgTAP; zero surviving local rows after revocation; sync status visible through offline, pending, synced, failed states.

### Scenario C: US3 reminders

Setup: physical iOS and Android devices with local/staging backend; notification permission initially not determined.

1. Open app and complete onboarding. Confirm no notification permission prompt appeared.
2. Create pumping reminder every 3 hours. Explanation screen appears, then system prompt. Deny on one device: reminder is saved with clear guidance. Allow on another device.
3. With permission granted: log pump at time T; next occurrence is T + 3h and list explains basis. Use a fake-clock unit test for precision and a real device for delivery.
4. Create milk gap reminder (3 hours) and fixed-time reminder (3 times); log bottle/nursing and observe shift for gap, unchanged wall-clock times for fixed. Change device timezone; fixed times keep local wall-clock values.
5. Create vitamin reminder with label only; confirm no dose text is generated.
6. Airplane mode, kill app, wait for a near-term reminder (use a short test interval in a debug build). Notification fires. Tap "Tunda 10 menit"; fires again in 10 minutes. Deep link opens right child/action.
7. Inspect scheduled notifications after a rebuild; at most 60. Test a heavy schedule to trigger the coverage-short warning.
8. Remove member; local reminders for that space are cancelled and deleted.

Expected: all planner unit tests pass; physical-device delivery verified on both platforms; no duplicate notifications.

### Scenario D: US4 growth

Setup: child with birth date and sex, reference values from [contracts/growth-calculation.md](./contracts/growth-calculation.md).

1. Run unit tests against WHO reference points; record tolerance and method decision in `src/domain/growth/README.md`.
2. Add measurements at 1, 6, 12, 24, and 36 months for both a boy and a girl test profile. Switch indicators.
3. Confirm curves 3/15/50/85/97, points at correct ages, neutral position summary, source line, and "Sumber & metode" details.
4. Enter a value beyond the validated range; confirm "Di luar rentang grafik", raw value still listed, no percentile, no warning color.
5. Enter date before birth and future date; both blocked with clear copy.
6. Screen reader: chart title, source, latest position summary, table; all readable without the visual chart.
7. Copy scan: no forbidden judgment words.

Expected: reference tests pass; no diagnosis labels; chart accessible; content manifest has provenance and checksums.

### Scenario E: US5 milestones and photos

Setup: children test cases: 7 months term, 8 weeks preterm with due date, 1 month, 36 months, 37 months. Photo library with a geotagged image.

1. Selection tests run for the matrix in [contracts/milestones-and-content.md](./contracts/milestones-and-content.md); 7-month term child recommends 6 months; preterm recommends corrected age with "Usia terkoreksi" and a chronological switch.
2. Check a milestone with date, note, and geotagged photo while offline. Entry appears immediately with pending photo indicator.
3. Go online; photo uploads; second device in the space sees it after upload. Inspect uploaded object: JPEG, longest edge <= 1600 px, no EXIF/GPS.
4. Replace photo and remove photo; old objects are deleted; other device converges.
5. Timeline order, category filters, author label, and browse-all-checklists behavior verified.
6. Copy review: "75% or more", not-a-screening statement, provider conversation guidance, CDC source and dates; no "delayed" labels or traffic lights.

Expected: offline queue works, no orphan objects, reviewer sign-off recorded for Indonesian milestone text.

### Scenario F: US6 data controls

Setup: owner account with a space containing logs, growth, milestones with photos, and one caregiver account; second space owned by someone else.

1. Export owner's space. Archive contains children, care logs, growth, achievements, photos, manifest, and no invite hashes, tokens, or other-space data.
2. Export as caregiver includes only the shared space they belong to. Sign-out wipes local DB and cache.
3. Caregiver deletes account; shared space remains for owner; records created by caregiver show "Anggota yang keluar".
4. Owner with another member attempts account deletion -> blocked with transfer/delete explanation.
5. Owner deletes space -> confirmation warning -> `delete-space` cleans rows and Storage prefix. All members lose access.
6. Sole owner deletes account -> succeeds; auth user, profile, memberships removed.
7. Dependency audit confirms no analytics, attribution, or behavioral-tracking SDK (after US7, only the approved `react-native-google-mobile-ads` SDK is present); crash diagnostics (if enabled) contain no child data.
8. Privacy policy, terms, "Sumber & metode", and open-source licenses reachable from sign-in and settings.

Expected: export complete, deletion behaviors verified in pgTAP and Edge Function tests, no secret leakage.

### Scenario H: US7 ads, consent, and ad-free sensitive surfaces

Setup: development or preview build on physical iOS and Android devices plus simulators; AdMob test ads; UMP debug geography available for consent-flow testing; network proxy available. No production ads are clicked.

1. Fresh signed-in user in day mode reaches the Today screen for the first time. Confirm no ad SDK initialization happens during onboarding or sign-in. On first allowed ad surface, the in-app "Kenapa ada iklan" explanation appears before the UMP form; no ad request is sent before consent allows requests. Record `ads_explanation_acknowledged_version` locally after acknowledgement.
2. Deny consent on one device: no `mobileAds().initialize()`, no ad request, no ad slot; Today, logging, reminders, and sync still work. Allow consent on another device: at most one labeled banner appears only at the end of the Today scroll content in day mode, not fixed above the tab bar, not covering quick actions, summary, or Undo.
3. Switch to dark mode: banner remains allowed and uses token surfaces. Switch to night mode while the banner is visible: the ad component unmounts immediately, no blank space remains, and no new ad request occurs. Launch the app fresh in night mode: no ad SDK initialization and no ad requests.
4. Open every restricted surface (quick-log sheets, active timers, growth, milestones, reminders, family/invite/member management, export/delete, legal, source pages): no ad components and zero app-initiated ad requests in network/log capture.
5. Open More: one native ad card appears only inside the labeled "Untuk Orang Tua" section with an explanation line and "Tentang iklan & privasi" link. There is no remove-ads purchase button.
6. Inspect ad request context in tests and proxy capture: only placement, unit ID, non-personalized flag, language, app version, and platform; never child name, ID, birth date, measurements, notes, photos, space/member IDs, invite codes, or tokens. Confirm blocked categories (infant formula/breast-milk substitutes, tobacco, alcohol, gambling, dating, weight-loss, medical claims) are configured and documented.
7. Go offline and also simulate no-fill/test failure: ad slot collapses with no error, no layout shift, and logging latency stays within target.
8. Inspect build configuration: development/preview use test IDs; production requires production IDs and rejects test IDs; UMP debug geography/test overrides are absent from release. Dependency audit lists only `react-native-google-mobile-ads` as an ad SDK. Record all evidence and fixes in `docs/verification/us7-ads.md`.

Expected: every guard passes on iOS and Android; ads never reach night mode or restricted surfaces; child data never enters ad requests; the app remains fully usable with ads denied or offline.

### Scenario G: US8 milk stash (post-launch)

Setup: local/staging backend; at least one child.

1. Log pump, choose "Simpan ke stok", add volume, time, fridge/freezer.
2. Add items with different expressed times and states; verify use-first sort (thawed, thawing, stored; oldest first within group) and CDC explanation.
3. Move frozen item -> thawing -> thawed; verify timestamps and 24h-from-thawed guidance; attempt refreeze and confirm it is blocked with CDC citation.
4. Advance fake clock past guidance windows; verify "Melewati panduan CDC", item not deleted, no "safe/unsafe" wording. Test exact boundary vs one second past.
5. Use thawed item for bottle feed; feeding prefilled with volume and item becomes used; CDC leftover guidance shown.
6. Set thaw lead time; verify thaw notification before next milk feed when frozen items exist; none when no frozen items or no milk reminders.
7. Concurrent status changes on two offline devices converge; final state shown and correction path documented.

Expected: guidance derivation tests pass; reviewer sign-off for milk guidance; no verdict language.

## 6. Reference Device and Accessibility Matrix

Maintain in `docs/verification/device-matrix.md`:

- Reference mid-range Android device (define exact model before performance work, for example a 2022-2023 mid-range Samsung or Xiaomi phone) for cold start, tap latency, timeline scroll.
- Current iPhone and one older supported iPhone or simulator (iOS 15.1+ minimum).
- Android API 24 or lowest supported emulator plus current Android physical device.
- Tablet: one iPad and one Android tablet at 600 dp+ width, portrait and landscape.
- Themes: day, dark, night on every primary screen.
- Accessibility: VoiceOver and TalkBack on Today, quick-log, growth chart, milestones, reminders, invite flow; 200% text scaling; reduced motion; color-blind simulation for care categories and chart labels.
- Text scaling and contrast checks fail the release gate when clipped text or measured contrast below thresholds is found.

## 7. Release Checklist (summary)

- [ ] `pnpm verify:all` green on `main`.
- [ ] EAS production builds for iOS and Android install and pass smoke flows.
- [ ] Physical-device notification matrix signed off.
- [ ] Ad privacy and device matrix signed off: test ads on iOS and Android, consent gate, zero ad requests on restricted surfaces/night mode, allowed placements only, blocked categories configured, production IDs validated (Scenario H).
- [ ] Two-device sync/revocation drills signed off.
- [ ] WHO/CDC content provenance recorded, and translation review signed off by a named reviewer or source-language fallback / holding affected content documented (no reviewer confirmed as of 2026-12-29).
- [ ] Privacy policy, terms, "Contains ads" declarations, data-safety forms naming Google AdMob/UMP, account deletion, and export verified on a production-like environment.
- [ ] Accessibility and performance checklist recorded with exact devices and measurements, including ad-slot no-layout-shift and offline collapse.
- [ ] No secrets in repository or app bundle; dependency audit lists only the approved ad SDK and no analytics, attribution, mediation, or behavioral-tracking SDKs.
- [ ] Spec, plan, tasks, and docs updated to reflect shipped behavior.
