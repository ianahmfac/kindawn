# Kindawn Constitution

<!-- Brand: Kindawn (selected working brand, pending trademark and domain clearance). Rename only through a documented amendment. -->

## Core Principles

### I. Family-Controlled Data and Sharing

A child's care and health records are sensitive family data. Parents choose what to record, including a child's name, weight, birth date, notes, and photos, and v1 lets them choose who in their family space sees it. Social-style sharing (parent-managed profiles, selected moments, reactions, circles) is a planned direction after v1 and is allowed only as an explicit, opt-in, parent-controlled feature introduced through a separate spec; the default is always private. The app collects only what a feature needs and never sells child data. Child records, notes, measurements, birth dates, photos, identifiers, and invite codes are never shared with advertisers or placed in ad requests. Access is deny-by-default at every layer: database row-level security, private photo storage, short-lived signed URLs, hashed single-use invite codes, and tokens kept in OS secure storage. Every family can export its data and delete an account in the product. Leaving or being removed from a family space revokes server access immediately and wipes synced local data on the removed device at the next online reconciliation.

**Rationale**: Parents trust the app with intimate data and may later want to share selected moments with people they choose. That trust depends on default privacy, family control, and never monetizing child data. A leak or dark pattern could break trust permanently and may violate Indonesian personal data protection law and app store policy.

### II. Inform, Never Diagnose

Every health number shown to a family comes from a cited WHO or CDC source with a version and retrieval date. Growth charts show where a measurement sits on a curve, never a verdict. The words "normal", "abnormal", "delayed", "stunting", "underweight", "obese", and traffic-light diagnoses never appear as an app judgment. Developmental milestones describe what most children do by an age; they are not presented as a screening result. The app does not give medicine doses, sleep training advice, or AI-generated health conclusions.

**Rationale**: The product's stated spirit is to inform, never diagnose. Diagnosis belongs to the family and their healthcare provider.

### III. One-Handed at 3 AM

The most common daily logs (bottle with last-used volume, diaper, nursing start/stop, sleep start/stop) must be possible in at most two taps with no keyboard, with the default time set to now and Undo available after saving. Night mode is a first-class theme with a low-glare palette and larger primary controls, not a color filter. Active timers survive app kill and restart. Network availability never blocks a save. Confirmation dialogs are not used for routine logging.

**Rationale**: A half-asleep parent holding a baby has one free hand, low light, and no patience for forms. Speed and forgiveness matter more than feature density here.

### IV. Offline-First, Shared Truth

The app reads and writes the on-device SQLite database first. PowerSync replicates changes with Supabase Postgres; the server is authoritative for conflicts and enforces row-level security. Every entry created offline is queued and synced when connectivity returns. Sync status is visible, and failed uploads are persisted and surfaced, never silently dropped. Shared records are attributed to the caregiver who created or last edited them. Care logs are soft-deleted so deletions propagate.

**Rationale**: A 3 AM feed happens in places with no signal. Two parents and a caregiver need one shared record without waiting on a spinner.

### V. Boring Stack, One Source of Truth

Use Expo SDK 58 (React Native 0.88, React 19.3), TypeScript strict, Expo Router, PowerSync with OP-SQLite and Drizzle, and Supabase for Postgres, Auth, private Storage, and Edge Functions. Domain data has one reactive source: local SQLite through PowerSync hooks. Do not add Redux, Zustand, or TanStack Query for domain data, a second database library, or a second sync engine without an approved plan amendment. Monetization uses only the approved ad integration: `react-native-google-mobile-ads` (Google Mobile Ads + UMP) in non-personalized mode, isolated in `src/features/ads` and `src/services/ads`; no mediation, second ad network, behavioral targeting, or analytics SDK. A premium billing SDK is added only through the separate premium spec. New dependencies need a stated job and a rejected alternative.

**Rationale**: A small team can ship faster when data flow is predictable. Every extra cache, sync layer, or unvetted SDK is another place where a parent's log or a child's data can leak.

### VI. Content Is Versioned and Reviewed

WHO growth tables, CDC milestone checklists, and CDC milk storage guidance live as bundled, versioned content files with publisher, source URL, retrieval date, checksum, and reviewed Indonesian translations. No health number is hardcoded in a component. Health content changes require a source check, a domain test, and a content review before merge. The app never fetches health numbers at runtime.

**Rationale**: Health guidance changes and translation errors can cause real harm. Provenance and review are the only reliable defense.

### VII. Verified Before Claimed

A change is done only when it is verified at the right level: pure unit tests for calculations and scheduling rules, component tests for interactive states, pgTAP tests for row-level security and RPCs, Maestro flows for critical journeys, and physical-device checks for notifications. Every UI change is checked in both day and night modes, at phone and tablet widths, with empty, loading, error, and offline states, and with accessibility checks. State what was not verified.

**Rationale**: Child health data and one-tap logging leave little room for "it looked fine in code." Evidence beats confidence.

### VIII. Spec Before Code

Non-trivial work follows GitHub Spec Kit: constitution, spec, clarify when needed, plan, tasks, analyze, implement, converge. Specs describe what and why without implementation details; plans own technical decisions; tasks cite exact files and data-model fields. When behavior changes, the spec, plan, data model, and tasks change in the same pull request. Trivial reversible fixes may skip the full flow but still pass the quality gates.

**Rationale**: The product covers care logs, sync, reminders, health content, ads, and privacy. Written decisions keep those areas consistent as the app grows.

### IX. Ads Stay Out of the Way

The free tier is funded by clearly labeled, non-personalized ads. Ads never appear in night mode, logging sheets, active timers, growth charts, milestone pages, reminders, onboarding or sign-in, family invite or member management, export or deletion flows, or source pages. They are restricted to the placements named in the spec: one banner at the end of the Today scroll in day or dark mode, and one labeled native card in the "Untuk Orang Tua" section of the More tab. No interstitials, app-open ads, rewarded video, autoplay sound or video, expanding overlays, or ads that cover controls, timers, the Undo snackbar, or health information. Ad content unsafe for a parenting audience is blocked, including breast-milk substitutes, infant formula and follow-up formula, tobacco and nicotine, alcohol, gambling, dating, weight-loss and body-image products, and medical or supplement claims. In Indonesia the formula-ad block follows PP No. 28 Tahun 2024 Article 33 and the WHO International Code of Marketing of Breast-milk Substitutes. It applies only to advertising: formula and mixed feeding are first-class logging options, never shamed, and neutral cited feeding information remains allowed and encouraged for families who need it. Premium, when introduced later, removes all ads and may add non-core extras, but logging, night mode, export, account and data deletion, source information, and core health data remain free.

**Rationale**: Ads should pay for a free app without taxing the moments parents need it most. In a child health app, an ad in the wrong place or with the wrong data is not just annoying; it can harm trust and children.

## Additional Constraints

### Technology and Platform

- Mobile only: iOS and Android phones and tablets. Both platforms are required for v1; web is not a supported target.
- Minimum OS versions follow Expo SDK 58 defaults at scaffold time. Physical device testing is required for iOS and Android before release.
- Development builds via EAS are required. Expo Go is not supported because PowerSync uses native OP-SQLite and notifications are tested as native behavior.
- Package manager is pnpm (version pinned in `package.json`). Node version is pinned in `.nvmrc`. Lockfile is committed.
- TypeScript strict mode is mandatory. `any` requires a comment explaining why `unknown` plus validation is not viable.

### Data and Security

- All synced child-scoped tables carry `space_id`; every synced domain row carries `created_by`, `updated_by`, `created_at`, `updated_at`, and (where deletion is user-visible) `deleted_at` as defined in `data-model.md`.
- Canonical units are integers: grams, millimetres, millilitres, seconds, UTC timestamps. Display conversion happens at the edge.
- IDs are client-generated UUIDv7 values. Primary keys never come from a remote sequence.
- Client writes to membership and invite tables happen only through security-definer RPCs. The Supabase service role key never ships in the app.
- Photos are compressed, stripped of EXIF location data, stored in a private bucket, and accessed through short-lived signed URLs.
- Child names, notes, measurements, birth dates, photos, invite codes, and tokens are core app data and may be entered, stored, displayed, exported by the family, and shared only through explicit opt-in features. They never enter logs, crash breadcrumbs, analytics, ad requests, or notification bodies beyond what a generic reminder needs (no child name, volume, or dose).
- Invite codes are at least 60 bits of entropy, stored only as hashes, single-use, expire within 24 hours, and are rate-limited on redemption.

### Monetization and Ads

- The free tier is supported by the approved ad SDK in non-personalized mode; premium is planned for later and requires its own spec before any billing code or purchase UI exists.
- Ads may load only inside the two allowed placements and never on restricted surfaces. The ad SDK is initialized lazily, only after UMP consent permits ad requests and only when an allowed ad surface is visited in day or dark mode.
- Ad requests contain only an allowlist: ad unit ID, placement name, non-personalized flag, language, app version, and platform. They never contain child or family records, identifiers, notes, measurements, photos, invite codes, or user-level health context. No SDK-level behavioral targeting, remarketing, or cross-app tracking.
- Debug and preview builds use Google test ad units and registered test devices. Release builds use production IDs from build configuration. No accidental live ads in development or test ads in release.
- Blocked ad categories, consent messaging, "Contains ads" store declarations, and privacy labels are configured and reviewed before release. AdMob/UMP is a named subprocessor in the privacy policy.
- If ads fail to load or the device is offline, the layout collapses cleanly with no error and no effect on logging or timers.

### Health Content

- Growth: WHO Child Growth Standards, 0-36 months, sex-specific weight-for-age, length-for-age, and head circumference-for-age, using the LMS method.
- Milestones: CDC "Learn the Signs. Act Early." checklists for 2, 4, 6, 9, 12, 15, 18, 24, 30, and 36 months.
- Milk storage: CDC "Breast Milk Storage and Preparation" guidance, versioned with the source page date. The app displays guidance, never an automatic "safe" or "unsafe" verdict.
- Indonesian translations of health content require documented review by a qualified human reviewer. Machine translation alone is not acceptable. As of 2026-12-29 no reviewer is confirmed; unreviewed content is shown in its source language with a clear label or held from release, and finding a reviewer is a launch task.
- A "Sumber & metode" screen and an inline citation on each health screen are release blockers.

### Accessibility and Design

- Follow `DESIGN.md` and the antislop rules in `during` mode. Palette, type, spacing, radius, and motion come from tokens, not raw values in components.
- WCAG 2.2 AA contrast: 4.5:1 for normal text, 3:1 for large text and meaningful UI boundaries. Status is never communicated by color alone.
- Touch targets are at least 44x44 pt on iOS and 48x48 dp on Android. Night mode primary actions are at least 64 pt tall.
- Layouts support dynamic type up to 200% without clipping, reduced motion, screen-reader labels, and one-handed reach. Breakpoints cover 320 pt phones, modern phones, tablets at 600 dp and above, and landscape.
- UI copy is Indonesian by default with English available, plain, specific, and free of AI marketing buzzwords, fabricated claims, and em dashes.

### Performance

- A log tap updates the UI within 100 ms on supported devices.
- The Today screen becomes interactive within 2 seconds on a warm start and 3 seconds on a cold start on the reference mid-range Android device, with no network.
- Online changes appear on a second device within 5 seconds at p95 in the test environment.
- Local notification planning schedules at most 60 pending requests, keeping a safety margin under the observed iOS limit of about 64.

## Development Workflow

1. **Constitution**: Amend only when a principle changes, with a version bump and migration note.
2. **Specify**: `/speckit.specify` creates a prioritized, technology-agnostic spec under `specs/NNN-name/`.
3. **Clarify**: `/speckit.clarify` resolves high-impact ambiguity. Unresolved markers block planning.
4. **Plan**: `/speckit.plan` produces `plan.md`, `research.md`, `data-model.md`, `contracts/`, and `quickstart.md`; it must pass the constitution check.
5. **Tasks**: `/speckit.tasks` produces dependency-ordered tasks by user story with exact paths and data-model citations.
6. **Analyze and Checklist**: `/speckit.analyze` and `/speckit.checklist` run before implementation for non-trivial work.
7. **Implement**: `/speckit.implement` executes tasks story by story. Stop at each story checkpoint, validate independently, then continue.
8. **Converge**: `/speckit.converge` finds gaps after implementation; repeat until criteria are met and gates pass.

Quality gates for every pull request:

- `pnpm verify` (lint, typecheck, unit and component tests) passes.
- Database changes: migrations apply from a clean database, pgTAP tests pass, and a contract test keeps Postgres, PowerSync sync rules, and the local Drizzle schema aligned.
- UI changes: verified on iOS and Android (simulator plus at least one physical device before release), day and night modes, phone and tablet, accessibility, empty/loading/error/offline states.
- Health content changes: source provenance updated, reference tests pass, translation review documented.
- Privacy or auth changes: RLS and revocation tests updated, threat notes recorded, no secrets or child data in logs.
- Ad or monetization changes: placement guard tests pass, restricted surfaces make zero app-initiated ad requests, request payload allowlist verified, consent required before SDK initialization, dependency audit lists only the approved ad SDK, and physical-device checks record the result.
- Spec, plan, data model, tasks, and docs updated in the same change when behavior or decisions move.

## Governance

This constitution supersedes ad hoc habits and convenience shortcuts. The latest version lives in `.specify/memory/constitution.md`; pull requests that conflict with a principle must either change the approach or amend the constitution first. Amendments require a written rationale, a semantic version bump (MAJOR for incompatible principle changes, MINOR for additions, PATCH for clarifications), an update to `Last Amended`, and review of dependent specs and templates. Every implementation plan must include a Constitution Check before and after design. `AGENTS.md` holds operational rules for coding agents; `DESIGN.md` holds visual direction; `docs/TECH_STACK.md` holds the chosen stack and rejected alternatives. When those documents conflict, the constitution wins, then the approved spec and plan.

**Version**: 2.0.0 | **Ratified**: 2026-12-29 | **Last Amended**: 2026-12-29

**Amendment 2.0.0 (2026-12-29)**: Owner direction changed the business model to an ad-funded free tier with a premium ad-free tier planned later, and set a post-v1 direction of parent-controlled social-style sharing. Principle I, Principle V, and Additional Constraints were revised; Principle IX (Ads Stay Out of the Way) was added. Child records remain private by default, never sold, and isolated from advertising. This supersedes the earlier v1.0.0 statement that the product contained no advertising at all.
