# Phase 0 Research: Kindawn MVP

**Feature**: `001-kindawn-mvp` | **Date**: 2026-12-29 | **Plan**: [plan.md](./plan.md)

This document records the technical and product decisions that shape the plan. Sources were checked on 2026-12-29 unless stated otherwise. Exact package versions are resolved by the Expo SDK at scaffold time and pinned in the lockfile.

## D1. Mobile Framework: Expo SDK 58, Development Builds Only

**Decision**: Build a single Expo app using Expo SDK 58 (React Native 0.88, React 19.3), TypeScript strict, and Expo Router. Use EAS development builds and production builds. Do not rely on Expo Go.

**Rationale**:
- Expo SDK 58 is the current stable line as of 2026-12-29. SDK 59 is in beta (React Native 0.89, stable expected early January 2027 per Expo's changelog), so starting on stable 58 avoids beta churn. Upgrade to 59 after stable is validated with PowerSync and OP-SQLite.
- Expo Router is the default router for new Expo apps and provides file-based routing, typed routes, and deep linking, which the reminder and notification flows need.
- PowerSync's native SQLite adapter uses OP-SQLite and cannot run in Expo Go's sandbox. Local notifications and native OP-SQLite behavior must be tested in a development build anyway, so maintaining an Expo Go path adds complexity without release value.
- Expo SDK 58's published toolchain floor is Xcode 26, iOS 15.1+, Android minSdk 24, compile/target SDK 37, JDK 17, and Node 22.13+, 24.3+, or 26+.

**Alternatives considered**:
- Bare React Native CLI: more native control, but loses Expo's managed native module alignment, EAS build pipeline, and config plugins for no v1 benefit.
- Flutter: strong platform, but the user asked for React Native and the team's code-sharing and TypeScript domain logic fit React Native better.
- Expo Go-first development: rejected because OP-SQLite, PowerSync, and native notification behavior cannot be trusted inside Expo Go.

## D2. Local Database and Sync: PowerSync + OP-SQLite + Drizzle

**Decision**: Use PowerSync (`@powersync/react-native` with OP-SQLite) as the sync engine and Drizzle ORM (`@powersync/drizzle-driver`) as the typed client schema layer. PowerSync watches the local SQLite database; the app reads with reactive queries and writes locally. Uploads go to Supabase PostgREST using the signed-in user's token so RLS applies. The server is authoritative for conflicts (per-field last-write-wins via PATCH/upsert).

**Rationale**:
- The product requires offline-first logging at 3 AM, multi-device sharing, and revocation when a caregiver is removed. Hand-rolling an outbox with retries, idempotency, ordering, schema reconciliation, and conflict resolution is a large correctness risk.
- PowerSync provides a maintained React Native SDK, local SQLite persistence, sync rules scoped to a family space, and documented upload patterns against Supabase. Its documentation describes the upload queue as sequential and server-authoritative, with per-field last-write-wins as the simple backend behavior.
- Drizzle gives one typed schema for the local tables, and `DrizzleAppSchema` can infer the PowerSync client schema from Drizzle tables so the team maintains one client-side definition. `toCompilableQuery` converts Drizzle queries for PowerSync hooks.
- OP-SQLite is PowerSync's recommended native adapter for development builds and production; the SQL.js adapter is only needed for Expo Go, which this project does not support.

**Trade-offs accepted**:
- PowerSync is an additional infrastructure dependency (Cloud or self-hosted). Vendor terms, region, backup, and exit/export plan are recorded in the privacy policy and reviewed before launch.
- Local SQLite schema and Postgres schema are defined separately. A contract test (data model + migrations + sync rules + client schema) is mandatory to prevent drift.
- PowerSync is unopinionated about conflict resolution on the backend. The product chooses server-authoritative per-field last-write-wins for edits. Logs are created with client-generated UUIDv7 keys, so creates from two offline devices cannot collide; soft deletes are updates, which keeps the upload path uniform.

**Alternatives considered**:
- Custom outbox with `expo-sqlite`: rejected for v1 because bidirectional sync, retry safety, and conflict behavior are core correctness risks.
- WatermelonDB: mature local-first database, but weaker fit with the chosen Supabase + PowerSync + Drizzle stack and more custom sync adapter work.
- Raw `expo-sqlite` + manual refresh: rejected; no shared real-time updates.
- Supabase Realtime alone: rejected; it does not provide offline writes or durable local queries.

## D3. Backend: Supabase for Postgres, Auth, Storage, and Functions

**Decision**: Use Supabase for Postgres, Auth, private Storage, and a small number of Edge Functions. Row-level security is enabled on every exposed table. Membership changes, invite lifecycle, ownership transfer, and space deletion are security-definer RPCs. Account deletion is the only Edge Function in the v1 critical path.

**Rationale**:
- Supabase provides the four backend primitives the product needs with one auth model and one local development stack.
- RLS is the server-side enforcement point for both the app and PowerSync uploads through PostgREST. Authorization is not trusted to the client.
- Private Storage with membership-based policies and signed URLs fits milestone photos. Photo binaries are never stored in SQLite or synced through PowerSync.
- A small RPC surface is easier to audit and test with pgTAP than many ad hoc tables with broad write policies.

**Authentication**:
- Native Sign in with Apple (`expo-apple-authentication`) and native Google sign-in exchange ID tokens with Supabase Auth. Email one-time code is the fallback.
- Apple sign-in is required on iOS when Google sign-in is offered.
- Tokens are persisted in `expo-secure-store` using a chunked storage adapter because the session JSON can exceed the per-item size limit. Tokens never live in SQLite, logs, or analytics.

**Invite design**:
- Crockford Base32 code with at least 60 bits of entropy, displayed as `XXXX-XXXX-XXXX`.
- Stored as SHA-256 hash plus server-side rate limiting. Single use, expires within 24 hours, revocable by the owner.
- Redemption happens inside a security-definer RPC that checks expiry, revocation, prior redemption, and membership, and records attempts for throttling. Raw codes never enter logs.

**Alternatives considered**:
- Firebase: strong mobile SDKs, but relational sharing and row-level authorization fit Postgres better, and SQL sync with PowerSync is more direct.
- Custom API server: more control, more operations, slower path to a tested v1.
- Clerk/Auth0 for auth only: adds a second identity layer without removing the need for Postgres authorization.

## D4. Data Access and State: No Overlapping Client State Library

**Decision**: Domain data flows through PowerSync reactive queries built from Drizzle queries. Local component state handles transient UI. `localOnly` tables hold device preferences, active nursing/pumping timers, local reminders, photo upload queue, and sync failures. Do not add Redux, Zustand, MobX, or TanStack Query for domain data in v1.

**Rationale**:
- A second cache over already reactive SQLite creates stale-data bugs and duplicate loading states.
- Server-only operations (RPCs, signed URLs, account deletion) use thin service functions and explicit mutation state. There is no server REST cache to manage.
- Marking local-only tables `localOnly` in the PowerSync schema prevents them from being uploaded by accident.

**Alternative considered**: TanStack Query for RPC and server state. Rejected for v1 to keep one data layer; revisit only if server-only data grows.

## D5. Reminders: Device-Local Local Notifications, Rolling Queue

**Decision**: Use `expo-notifications` for local notifications only in v1. Reminder rules are stored in a local-only table and are not synced. The notification planner computes future occurrences, sorts them, and schedules at most 60 one-off notifications. Rebuild on app start, foreground, reminder or relevant log change, permission grant, day change, and timezone change. Use `expo-background-task` as a best-effort refill, never as the correctness guarantee.

**Rationale**:
- Pumping reminders belong to the pumping parent, and each caregiver should choose which reminders they receive. Syncing reminder definitions would create duplicate or unwanted alerts.
- Next-occurrence scheduling is dynamic (pump intervals shift, gaps depend on the latest feed), so one-off notifications generated from a deterministic planner are simpler to reason about than repeating platform triggers.
- iOS keeps only a limited number of pending notifications (commonly observed around 64; Apple does not expose the quota in current UserNotifications docs). Scheduling at most 60 with deterministic sorting keeps a safety margin. Luminder's 2026 field write-up documents this behavior and the cap-and-refill strategy; the exact platform limit must be rechecked on target OS versions during US3.
- Gap and interval logic run against local synced logs, so the planner can react to entries created by either caregiver. Fixed-time reminders use local wall-clock times.
- No remote push in v1 removes APNs/FCM push credential work and avoids partner-activity notification noise. Push is a later idea.

**Alternatives considered**:
- Server-driven scheduled push: more infrastructure, requires network and credentials, fails offline, and duplicates local scheduling.
- Repeating native triggers only: cannot express shifting pump intervals or gap-after-feed rules.
- Syncing reminder definitions across devices: rejected for v1 because of duplicate alerts and unclear ownership.

**Open validation for US3**: confirm the current iOS pending-notification behavior and Android delivery latency on target OS versions with a physical-device test matrix. The cap of 60 is the product budget regardless of the observed OS limit.

## D6. Growth: WHO Child Growth Standards 0-36 Months with LMS

**Decision**: Bundle WHO Child Growth Standards LMS tables for boys and girls, 0-36 months, for weight-for-age, length-for-age, and head circumference-for-age. Use the LMS formula to compute z-scores and percentiles. Display percentile curves 3, 15, 50, 85, and 97 with the child's points and a neutral position summary. Bundle data as versioned content files with provenance and checksums.

**Rationale**:
- WHO Child Growth Standards are the standard for children from birth to 60 months and are explicitly recommended by CDC for infants and toddlers under 24 months regardless of feeding type. WHO remains the right single curve family for a 0-36 month product aimed at Indonesian and global families.
- CDC's US-specific guidance switches from WHO charts to CDC 2000 charts at 24 months. Applying that switch only in one market would mix two chart systems in the same timeline. The app keeps WHO 0-36 months and explains in "Sumber & metode" that providers may use other charts, especially after 24 months.
- The LMS method is the published basis of the WHO standards. Showing percentile curves without diagnostic zones delivers "where the child is on the curve" without labeling the child.
- WHO growth data is health content, not configuration. It must be bundled, versioned, and validated against official reference values.

**Implementation gate for US4**:
- Download the official WHO tables and record publisher, URL, retrieval date, and checksum in `content-sources/`.
- Confirm the WHO-recommended age granularity and LMS lookup or interpolation method before writing the calculator. WHO publishes monthly LMS tables and separate z-score/percentile outputs; the team must not assume that linear interpolation is automatically equivalent to the official WHO calculation. The chosen method and its maximum error versus published reference points must be documented and tested.
- If a tolerance cannot be met with monthly interpolation, adopt the official day-level method or restrict displayed precision, rather than shipping unvalidated numbers.
- Do not extrapolate beyond 0-36 months or beyond the published data range. Show a neutral out-of-range state.

**Alternatives considered**:
- Switching to CDC 2000 charts at 24 months: rejected for v1 because it complicates one global product and exceeds the stated 0-36 month WHO chart idea; revisit if launching in the US with local clinical review.
- Third-party growth chart library with embedded data: rejected because provenance, versioning, and calculation transparency would be opaque.
- Charting library based on Skia: not needed. A custom SVG chart with `react-native-svg` and `d3-scale`/`d3-shape` gives full control over labels, accessibility, and neutral styling without a heavier native dependency.

## D7. Milestones: CDC "Learn the Signs. Act Early." Checklists

**Decision**: Bundle the CDC milestone checklists for 2, 4, 6, 9, 12, 15, 18, 24, 30, and 36 months, grouped by the four CDC domains: social/emotional, language/communication, cognitive, and movement/physical. Recommended checklist selection follows CDC's printed and online instructions: use corrected age when born more than 3 weeks early; if age falls between checklist ages, use the younger checklist. Show that this is not a validated screening tool.

**Rationale**:
- CDC checklists are public, well-structured, and explicitly framed as things most children (75% or more) do by a certain age. That framing aligns with "inform, never diagnose."
- CDC's checklists include 4-month and 2-year to 3-year checkpoints, giving coverage across 0-36 months. The app stops at 36 months in v1 and links families to provider conversations.
- The CDC page retrieved on 2026-12-29 is reviewed December 15, 2026 and updated February 16, 2026; content files store that version metadata.

**Content risks**:
- CDC milestones are US-developed and not a substitute for validated screening tools such as those recommended by AAP. The app presents them as a memory and conversation aid, not a screening result.
- Indonesian translations need qualified human review; the CDC page has translations in other languages, but the app must verify availability and accuracy for Bahasa Indonesia before using any translation. Unreviewed content is labeled with source language rather than silently machine-translated.

**Alternatives considered**:
- WHO motor milestone windows: narrower scope, less parent-friendly than the full CDC checklists; not chosen for v1.
- Generating milestone advice with AI: rejected by product principle and safety.

## D8. Milk Stash: CDC Storage Guidance as Versioned Content

**Decision**: Implement milk stash in US8 using the CDC "Breast Milk Storage and Preparation" guidance as cited content. Store item volume, expressed time, location, state, thaw timestamps, and optional link to a pumping session. Compute use-by guidance from the cited table. Never print "safe" or "unsafe" verdicts and never auto-delete expired items.

**Source facts captured 2026-12-29** (CDC page updated August 14, 2026; table in PDF dated May 2024; adapted from Academy of Breastfeeding Medicine Clinical Protocol #8, revised 2017):
- Freshly expressed or pumped: room temperature (77°F / 25°C or colder) up to 4 hours; refrigerator (40°F / 4°C) up to 4 days; freezer (0°F / -18°C or colder) about 6 months is best, up to 12 months acceptable.
- Thawed, previously frozen: room temperature 1-2 hours; refrigerator up to 24 hours from when it is completely thawed, not from when it was removed from the freezer; never refreeze.
- Leftover from a feeding: use within 2 hours after the baby finishes the bottle.
- Always thaw the oldest milk first (first in, first out). Do not thaw or heat in a microwave.

**Rationale**:
- These numbers are health guidance with real consequences. They must show the source date and wording, not be buried as silent code constants.
- The product decision "derive guidance, do not diagnose" stays consistent: if guidance time passes, the UI asks the parent to review, use, or discard the item.

**Design notes**:
- The "use first" suggestion sorts by expressed time with frozen items considered and shows why, citing CDC's thaw-oldest-first guidance. The parent can override.
- Thawed milk is tracked by a full-thaw confirmation time, because CDC starts the 24-hour fridge window when milk is completely thawed, not when it leaves the freezer.
- Thaw reminders reuse the D5 planner and are tied to the next milk-feeding reminder minus a parent-chosen lead time.
- US8 is P3; content review and a dedicated test suite are required before it ships.

## D9. UI Foundation: Custom Tokens and Components

**Decision**: Build a small in-house design system on React Native `StyleSheet` plus typed theme tokens (`src/design`). Use bundled fonts (Fraunces for display, Plus Jakarta Sans for body/UI), Phosphor icons via `phosphor-react-native` and `react-native-svg`, and SVG-based charts. Use Expo Router modals or full-screen sheets for logging flows; add a bottom-sheet library only if native modal ergonomics fail on a tested flow. Use `react-native-reanimated` only for motion with a stated purpose.

**Rationale**:
- A warm, distinctive identity is a product requirement. Restyle, Tamagui, gluestack, or NativeWind would add a layer of abstraction and, in practice, push screens toward library defaults.
- Tokens plus primitives are enough for a small app, fully typed, and keep night mode a first-class theme instead of an overlay.
- Phosphor's rounded icon terminals and weight range fit the warm tone better than a default thin-stroke icon set. The four care actions may receive a small custom icon family after visual direction approval; no final logo is assumed here.
- Native modals keep accessibility, focus, and back-button behavior predictable. A custom gesture sheet is added only if user testing proves a need.
- Use React Native `Pressable`, `Animated`, and native modal transitions for the minimal motion in v1; add Reanimated or Gesture Handler only when a concrete interaction needs them.

**Alternatives considered**:
- shadcn-style React Native ports or gluestack: component completeness is tempting, but visual identity and bundle surface matter more for this small feature set.
- Tamagui: powerful but heavier configuration and runtime than needed.
- Victory Native/Skia charts: overkill; SVG with pure geometry is testable and accessible.

## D10. Design Direction: Warm, Calm, Low-Glare

**Decision**: Adopt `DESIGN.md` direction: "Buku catatan bayi yang tenang" with warm oat and forest ink in day mode, a warm near-black and sage in night mode, a "garis tumbuh" growth-line motif, and dials ENERGY 1 / RHYTHM 2 / MOTION 1.

**Rationale**: The app is used by tired parents in the dark and by families looking back at firsts. Visual calm, clear hierarchy, and one accent support both moments. The full specification, palette, and anti-slop constraints live in `DESIGN.md`.

## D11. Testing Strategy

**Decision**:
- Jest with `jest-expo` and React Native Testing Library for domain and component tests.
- Pure TypeScript domain modules for age and unit conversion, WHO LMS calculation, milestone selection, reminder next-occurrence planning, and milk guidance, tested with table-driven cases.
- pgTAP tests via Supabase CLI for RLS, RPC authorization, invite lifecycle, ownership transfer, and cascade/delete behavior.
- Deno tests for Edge Functions.
- Maestro flows in `.maestro/` for critical journeys on iOS and Android: onboarding, offline logging, night mode, invite and share, growth entry and chart, milestone with photo, export and delete.
- Physical-device verification for local notifications, permission states, timezone changes, photo library, and background behavior.
- Manual two-device sync drills (online, offline, conflict, revocation) recorded in the feature verification notes.
- Contract tests comparing Postgres tables, PowerSync sync config, Drizzle client schema, and documented data model.

**Rationale**: The risk is concentrated in calculation, permissions, sync, and native notification behavior. Each layer gets the cheapest test that can catch its failures; no single layer is asked to prove everything.

**Not chosen**: Detox (heavier native setup than Maestro for the same smoke journeys), snapshot-only tests, and end-to-end tests running against a shared production project.

## D12. Privacy and Security Architecture

**Decision**:
- RLS is deny-by-default on every synced table. A security-definer helper checks space membership and ownership with a fixed empty `search_path`.
- Client writes to `space_members` and invites happen only through RPCs. `space_invites` is never synced to clients.
- Invite redemption is rate-limited and records attempts; codes are hashed.
- Photos use a private Storage bucket with membership-scoped policies and short-lived signed URLs. Images are re-encoded to strip EXIF.
- Membership revocation combines server-side RLS, PowerSync's sync-rule bucket removal, and a client reconciliation RPC (`get_my_space_ids`) on foreground and reconnect. Any local space no longer returned is wiped along with cached photos and local reminders. This defense-in-depth exists because a removed device must not keep relying on cached access.
- Sign-out deletes the local database, secure-store keys, cached photos, and local reminders. The next sign-in pulls fresh data.
- Account deletion is an Edge Function that verifies the caller, enforces owner transfer/delete rules, removes Storage objects, and deletes the auth user. Shared records keep `created_by = NULL` and display "Anggota yang keluar".
- No service-role key in the app. No analytics, attribution, or behavioral-advertising SDK. The only approved third-party monetization SDK is `react-native-google-mobile-ads` (AdMob + UMP) in non-personalized mode under D16. Crash reporting, if enabled, is opt-in and scrubbed.

**Threat notes**:
- A removed member who copied data off the device before removal cannot be controlled by the app. The privacy policy discloses this limit; the app only guarantees removal of its own local copy at the next online check.
- Logs and Crashlytics-style breadcrumbs are treated as untrusted output surfaces; child data is never logged.
- Local SQLite relies on OS file encryption and device passcode. App-level database encryption is a later hardening item; the threat model and privacy page must state this honestly.

## D13. Internationalization and Content Review

**Decision**: Bahasa Indonesia is the default locale, English is second. Use `i18next` + `react-i18next` + `expo-localization`, with `Intl` for dates, numbers, and units. All strings live in locale files. Health content separates source-language fields and reviewed translation fields with reviewer metadata. A local verification test fails when an ID translation is missing for a visible UI string, except health content explicitly flagged as source-language-only.

**Rationale**: The product is Indonesian-first, and health copy must not be machine-translated without review. Indonesian has its own natural register; copy should sound like a thoughtful midwife or friend, not a translated manual.

## D14. Environments and Local Verification (No Hosted CI)

**Decision (owner direction, 2026-12-30)**:
- Local development uses Supabase CLI, a local PowerSync instance or a staging instance, and Expo development builds.
- There is no GitHub Actions workflow or hosted CI pipeline. Before committing, merging, or releasing, run `pnpm verify`; when backend and functions exist, also run `pnpm test:db` and `pnpm test:functions` locally. The scripts cover lint, format check, typecheck, Jest, pgTAP (with local Supabase), Edge Function tests, content reference tests, sync-config validation, and contract tests.
- EAS Build profiles: `development` (dev client, internal), `preview` (internal distribution), `production` (store builds). EAS Submit handles store submission. EAS is a build service, not a CI pipeline.
- Supabase migrations are forward-only and applied locally or through an explicit manual migration step per environment. PowerSync sync config is deployed per environment with local validation first.
- EAS Update is optional after launch, with runtime version pinned to the app version and a staged rollout policy. It is not used for native module changes.
- Environments: local, staging, production. Secrets stay in EAS/Supabase environment settings or local gitignored env files; no production data in development.

## D15. Observability and Analytics

**Decision**: In v1, instrument a visible sync state and local structured diagnostics without child data. Crash reporting with `@sentry/react-native` may be added before launch, disabled by default until the user opts in, with `sendDefaultPii: false` and a `beforeSend` scrubber. Do not add product analytics or attribution SDKs in v1. Ad interaction is measured only through AdMob reporting needed for payouts and placement health; no child or family data is attached.

**Rationale**: The product promise says no selling or feeds. A minimal crash signal is useful for reliability, but only if it cannot carry a child's name, note, measurement, photo path, or invite code. Analytics can be reconsidered later with an opt-in, event-only design and a privacy review.

## D16. Monetization: Non-Personalized AdMob in Two Placements; Premium Later

**Decision (owner direction, 2026-12-29)**: Kindawn v1.0 is free and funded by ads. Use `react-native-google-mobile-ads` (Google Mobile Ads + UMP) with non-personalized ads only. Ads appear in exactly two placements: an end-of-scroll adaptive banner on Today in day/dark mode, and one labeled native card in the "Untuk Orang Tua" section of the More tab. No ads in night mode, logging, timers, growth, milestones, reminders, family/invite management, onboarding/sign-in, export/delete, legal, or source pages. Ad requests use an allowlist (placement, unit ID, `nonPersonalizedOnly: true`, language, app version, platform) and never child/family data. Block unsafe categories. Premium ("Kindawn Plus", working name) is planned after launch via a separate spec; no billing code or purchase UI in v1.

**Rationale**:
- The owner wants ad revenue now and a premium tier later. The free tier must remain genuinely useful after premium launches, so logging, night mode, export, deletion, sources, and core health data stay free.
- Non-personalized, contextual ads avoid behavioral profiling and cross-app tracking, which is the minimum bar for a child health product. They still use a third-party SDK: Google may process IP, device, and ad-interaction data under its own terms, so the privacy policy and store labels must state that honestly.
- Restricting ads to two placements, and removing them entirely from night mode and the 3 AM loop, keeps the product promise intact. A banner at the end of scroll does not cover controls; a native card in More is easy to ignore.
- Lazy initialization after UMP consent (`AdsConsent.gatherConsent`, then `AdsConsent.getConsentInfo().canRequestAds`) prevents any ad SDK call during onboarding, sign-in, or night-mode launch. The installed library docs note that UMP's `gatherConsent` combines consent info update and form loading; `requestNonPersonalizedAdsOnly: true` must be passed on every request.
- Test ads in development/preview (TestIds + registered test devices) avoid invalid traffic and accidental live clicks. Release builds must carry production IDs from build configuration.
- Blocking breast-milk substitute and infant formula ads is both a product-ethics requirement and, in Indonesia, a legal-risk control. PP No. 28 Tahun 2024 Article 33 (implementing Health Law No. 17 of 2023) restricts promotion and advertising of infant formula, breast-milk substitutes, and follow-up formula, including in mass and social media, alongside the WHO International Code of Marketing of Breast-milk Substitutes. This blocks ads only: formula and mixed feeding remain first-class log types, and neutral cited feeding information is not restricted. Any sponsored formula content requires legal review before it is considered.

**Alternatives considered**:
- Subscription-only / no ads: cleaner privacy, but the owner explicitly rejected it for v1 revenue. Premium remains planned later.
- Personalized ads, mediation, or multiple networks: rejected because child health context plus behavioral targeting breaks trust and raises platform-policy and legal risk.
- Interstitial, app-open, or rewarded video ads: rejected; they interrupt the exact moments parents need the app, and rewarded video could pressure low-income users.
- Direct-sold house ads only: not practical for a new app without a sales team and traffic; revisit if direct sponsors become viable.

**Implementation notes and gates**:
- `react-native-google-mobile-ads` is configured as an Expo config plugin with `androidAppId` and `iosAppId`. It does not run in Expo Go. The v17 line requires React Native 0.86+, New Architecture, iOS 15.1+, and Android minSdk 24, matching Expo SDK 58.
- Consent: show a short in-app "Kenapa ada iklan" explanation before the UMP form on the first allowed ad surface; record `ads_explanation_acknowledged_version` locally. If `canRequestAds` is false, never initialize `mobileAds()` and never request ads.
- No ATT prompt is added for non-personalized ads. If legal or Google configuration requires it, stop and amend `contracts/ads-and-monetization.md`.
- Test with UMP debug geography and test devices; remove overrides from release. Verify actual v17 method names (including the privacy-options form API) against installed docs during T088-T090.
- Premium and billing are deferred; see D17 and `docs/MONETIZATION.md`.

## D17. Post-Launch Direction: Premium Tier and Parent-Controlled Social-Style Sharing

**Decision**:
- **Premium ("Kindawn Plus", working name)** is not built in v1. A separate spec (projected `specs/002-kindawn-plus/`) will add store billing, server-verified entitlements per family space, ad removal, and non-core extras. Constraints are already fixed in FR-074 and `contracts/ads-and-monetization.md` section 8. No billing SDK or fake purchase button appears in v1.
- **Social-style sharing** is a direction from the owner after v1.0, not part of v1. It will be introduced only through a separate spec and will start with parent-controlled opt-in sharing of selected moments (photos, milestones, notes) to chosen circles, not public discovery of children. Future features need adult-only accounts, default-private visibility, reporting/blocking, moderation, data export/deletion, and legal review. Ads never use data from those features for targeting.

**Rationale**: The owner wants the product to grow toward a social-media-like experience. Building that into v1 would conflict with the family-space privacy model, add moderation and child-safety obligations, and slow the launch. Recording it as a separate spec keeps the data model and storage compatible (new tables and policies can be added without exposing current child health tables) while making the safety gates explicit.

**Open questions for the later social spec**: which relationships can join a circle; whether profiles are visible outside invited circles; whether comments are allowed; how photos are moderated and reported; age assurance for adult account holders; store age-rating impact; and whether a public creator or community feed is ever appropriate around young children (default recommendation: no public child discovery).

## Sources Checked

- Expo changelog, "Expo SDK 59 Beta is now available" (2026-12-16): https://expo.dev/changelog/sdk-59-beta
- Expo documentation, Notifications: https://docs.expo.dev/versions/latest/sdk/notifications/
- Expo documentation, Push notifications setup and local notifications guidance: https://docs.expo.dev/push-notifications/push-notifications-setup/ and https://docs.expo.dev/push-notifications/what-you-need-to-know/
- Expo documentation, create-expo-app and development builds: https://docs.expo.dev/build/setup/ and https://docs.expo.dev/develop/development-builds/introduction/
- React Native version compatibility matrix (refreshed 2026-12-26): https://reactnative.dev/
- PowerSync documentation, React Native and Expo SDK, Drizzle ORM, sync rules, Supabase authenticator and uploader, update conflicts: https://docs.powersync.com/ (Context7 library `/powersync-ja/powersync-docs`)
- CDC, Using WHO Growth Standard Charts and What Growth Charts Are Recommended: https://www.cdc.gov/growth-chart-training/hcp/using-growth-charts/who-using.html and https://www.cdc.gov/growth-chart-training/hcp/overview/recommended.html
- WHO Child Growth Standards: https://www.who.int/tools/child-growth-standards/standards
- CDC, Learn the Signs. Act Early. milestones index (reviewed 2026-12-15): https://www.cdc.gov/act-early/milestones/index.html
- CDC, 2 Month Online Milestone Checklist (corrected age and younger-checklist instructions): https://www.cdc.gov/act-early/digital-online-checklist/2-months.html
- CDC, Breast Milk Storage and Preparation (updated 2026-08-14): https://www.cdc.gov/breastfeeding/breast-milk-preparation-and-storage/handling-breastmilk.html
- CDC, Storage and Preparation of Breast Milk PDF (May 2024): https://www.cdc.gov/breastfeeding/media/pdfs/preparation-of-breast-milk_H.pdf
- iOS 64 pending notification behavior field write-up (2026-11): https://duyph.com/en/blog/ios-64-pending-notification-limit
- `react-native-google-mobile-ads` documentation via Context7 (`/invertase/react-native-google-mobile-ads`, retrieved 2026-12-29): Expo config plugin app IDs; `AdsConsent.gatherConsent`; `AdsConsent.getConsentInfo().canRequestAds`; `mobileAds().setRequestConfiguration`; `mobileAds().initialize`; `BannerAd` with `requestOptions.requestNonPersonalizedAdsOnly: true`; `TestIds` and test device identifiers; UMP debug geography.
- Kementerian Kesehatan RI, "Penjelasan Aturan Susu Formula Bayi" (10 August 2024), explaining PP No. 28 Tahun 2024 Article 33 on formula promotion and advertising: https://kemkes.go.id/id/penjelasan-aturan-susu-formula-bayi
- WHO Indonesia, World Breastfeeding Week 2026 note on Health Law No. 17 of 2023, PP No. 28 of 2024, and restrictions on marketing of breast-milk substitutes: https://www.who.int/indonesia/news/detail/03-08-2026-world-breastfeeding-week-2026--strengthening-breastfeeding-support-for-every-mother-and-baby
- UIZZE free catalogue packs inspected for UI references on 2026-12-29: Baby Daybook (`https://uizze.com/apps/67164c26-0f9c-4a65-9602-72773c8298d5`), Huckleberry (`https://uizze.com/apps/8dfd7ea2-3e53-4f28-8c4f-9ca6b0f5107c`), ParentLove (`https://uizze.com/apps/59aeeee9-3bfd-4f95-a9bc-6960461b7edd`).
- Brand name shortlist collisions checked on 2026-12-29 included Wee Hours, TinyHours, Small Hours, Little Hours, Tend/Tendly/Tendling, Nestling, Kinfold, Kinleaf, Kinbloom, Kept, Everkeep, Hearthkin, Bairn, Sprig, Poppet, and others; every shortlisted generic baby-tracker name had at least one close baby-app collision. Kindawn (kin + dawn) was chosen as a distinctive coined name and still requires formal trademark, domain, and store-name clearance before launch. Not legal advice.

Items requiring implementation-phase verification are marked in the relevant decisions (PowerSync package version and plan availability, exact WHO LMS granularity, iOS pending-notification behavior on target OS, Supabase and PowerSync regional availability, and final legal review).
