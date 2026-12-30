# Tech Stack: Kindawn

Status: proposed stack for the v1 build, checked against current documentation on 2026-12-29. Decisions and rejected alternatives are detailed in `specs/001-kindawn-mvp/research.md`. Business model and ad policy live in `docs/MONETIZATION.md` and `specs/001-kindawn-mvp/contracts/ads-and-monetization.md`.

## 1. Stack at a Glance

| Layer | Choice | Why this choice |
|---|---|---|
| App framework | Expo SDK 58 (React Native 0.88, React 19.3), TypeScript strict, Expo Router | Current stable Expo line on 2026-12-29; file-based routing, deep links, typed routes, one codebase for iOS and Android. SDK 59 is in beta and will be evaluated after stable. |
| Builds and release | EAS Build, EAS Submit, development builds; optional EAS Update after launch | Native modules (OP-SQLite, PowerSync) need development builds; EAS gives reproducible dev, preview, and production profiles. Expo Go is not supported. |
| Local database | PowerSync + `@op-engineering/op-sqlite` + Drizzle ORM (`@powersync/drizzle-driver`) | True offline-first reads and writes on SQLite, reactive local queries, typed schema with Drizzle, one client schema inferred into PowerSync. |
| Sync engine | PowerSync (Cloud or self-hosted Open Edition) with Postgres sync rules | Bucket-per-space sync, sequential upload queue, server-authoritative conflict resolution, documented Supabase integration. |
| Backend | Supabase: Postgres, Auth, private Storage, Edge Functions | Relational sharing fits family spaces and RLS. One auth model for app and Postgres/Storage. Local development via Supabase CLI. |
| Auth | Supabase Auth with native Sign in with Apple and Google ID-token exchange; email one-time code fallback | Expected mobile sign-in options; Apple sign-in required on iOS when Google is offered. Session stored in OS secure storage. |
| Server logic | SQL migrations, security-definer RPCs, two Edge Functions (`delete-space`, `delete-account`) | Keep authorization in Postgres RLS/RPCs; use service role only for Storage cleanup and auth admin deletion. |
| Reminders | `expo-notifications` local notifications, `expo-task-manager`, `expo-background-task` | Offline reminders without remote push infrastructure. Device-local rules, rolling queue capped at 60, best-effort background refill. |
| Ads (v1.0) | `react-native-google-mobile-ads` (Google Mobile Ads + UMP), Expo config plugin | Ad-funded free tier. Non-personalized ads only, lazily initialized after UMP consent and only on allowed day/dark surfaces. Two placements, strict child-data isolation, blocked unsafe categories. |
| Premium (post-launch) | StoreKit / Google Play Billing (provider decided in the premium spec) | Not installed in v1.0. Planned to remove ads and add non-core extras; one subscription per family space. |
| UI system | Custom tokens and StyleSheet primitives; Fraunces + Plus Jakarta Sans fonts; Phosphor icons via `phosphor-react-native` and `react-native-svg` | Distinct warm identity without a heavy component library; first-class night mode; accessibility control. |
| Charts | `react-native-svg` + `d3-scale` + `d3-shape` + pure TypeScript WHO LMS module | Full control of labels, line styles, accessibility, and neutral presentation; data validated against WHO references. |
| Forms and validation | React Hook Form + Zod + resolvers | Typed validation shared by forms and data layer; no typing required on quick-log paths. |
| Dates and i18n | `date-fns` v4 with `@date-fns/tz`; `i18next` + `react-i18next` + `expo-localization`; `Intl` | Calendar-safe ages, timezone/DST-aware reminder planning, Indonesian default with English. |
| Media | `expo-image-picker`, `expo-image-manipulator`, `expo-image`, `expo-file-system`, `expo-sharing` | Resize, re-encode, strip EXIF, private upload queue, signed-URL display, local export sharing. |
| Export archive | Local JSON/CSV + `fflate` zip + `expo-sharing` | Family owns their data without a server export job; no extra backend to secure. |
| State management | PowerSync reactive queries for domain data; local component state for UI; `localOnly` SQLite tables for device state | One reactive source of truth. No Redux, Zustand, MobX, or TanStack Query for domain data in v1. |
| Testing | Jest (`jest-expo`), React Native Testing Library, Maestro, pgTAP, Deno tests | Each risk gets the cheapest test that catches it: domain logic, UI states, RLS/RPCs, Edge Functions, device flows. |
| Build and verification | EAS Build/Submit + local `pnpm verify` scripts + Supabase CLI and PowerSync config validation | No hosted CI or GitHub Actions pipeline. Lint, typecheck, unit/component/contract tests, pgTAP, and Edge Function tests run locally; EAS handles builds. |
| Observability | Sync state UI, privacy-safe local diagnostics, optional opt-in Sentry with scrubbing | Reliability without analytics or behavioral tracking. AdMob/UMP is the only approved third-party SDK category in v1. |
| Tooling | Node 26 LTS (`.nvmrc`), pnpm 12, ESLint (`eslint-config-expo`), Prettier, TypeScript strict | Reproducible toolchain supported by the RN 0.88 matrix; one package manager. |

## 2. Architecture

```text
┌──────────────────────────── Expo app (iOS + Android) ────────────────────────────┐
│  Expo Router screens (src/app) -> feature modules (src/features)                   │
│  Design tokens/themes (src/design), i18n (src/i18n), content (src/content)          │
│                                                                                    │
│  Pure domain modules (src/domain): care, age, growth, milestones, reminders,      │
│  milk storage                                                                      │
│                                                                                    │
│  Drizzle schema + queries (src/db) <-> PowerSync local SQLite (OP-SQLite)          │
│       │ localOnly tables: preferences, active timers, reminders, photo queue,      │
│       │ sync failures                                                              │
│       │                                                                            │
│  Services: auth, storage/photo worker, notifications, sync uploader/lifecycle,     │
│            export, diagnostics                                                     │
└───────────────┬───────────────────────────────┬────────────────────────────────────┘
                │ HTTPS (Supabase JS)           │ HTTPS sync + upload stream
                ▼                               ▼
┌──────────── Supabase ────────────┐   ┌──────────── PowerSync ─────────────┐
│ Auth (Apple, Google, email OTP)  │   │ Sync service reads Postgres        │
│ Postgres + RLS + RPCs + triggers │◄──┤ Buckets: user_profile, space       │
│ Storage private bucket           │   └────────────────────────────────────┘
│ Edge Functions (delete flows)    │
└──────────────────────────────────┘
```

Key flows:
- **Logging**: UI calls a local mutation -> SQLite transaction + PowerSync upload queue -> UI reacts immediately via watched query. Upload drains when online.
- **Sharing**: PowerSync bucket `space` is parameterized by `space_members.user_id`; logs from one device replicate to other members. Server acceptance order resolves edits (per-field last-write-wins).
- **Authorization**: Postgres RLS guards every table; `space_members` and invites are changed only by security-definer RPCs. Storage policies mirror membership.
- **Revocation**: sync rules stop returning the space bucket; the client also calls `get_my_space_ids` and wipes lost spaces locally (rows, photos, reminders).
- **Photos**: metadata in SQLite; bytes go from the device to the private `milestone-photos` bucket; signed URLs last 10 minutes.
- **Reminders**: a pure planner produces at most 60 future local notifications; adapter schedules them; no server push.
- **Ads**: the app shows non-personalized AdMob ads only in the Today end-of-scroll banner (day/dark) and the More "Untuk Orang Tua" native card. UMP consent is gathered before SDK init; no child or family data is passed; night mode and restricted surfaces mount no ad components and make no app-initiated ad requests.
- **Premium**: later, a verified subscription entitlement for a family space removes ads. No billing code exists in v1.0.

## 3. Toolchain Minimums (Expo SDK 58 / React Native 0.88 line)

Checked against the React Native compatibility matrix refreshed 2026-12-26 and Expo documentation:

| Tool | Minimum / supported |
|---|---|
| Node | 22.13+, 24.3+, or 26+; project uses Node 26 LTS in `.nvmrc` |
| Xcode | 26 |
| iOS deployment target | 15.1 |
| Android | minSdk 24, compile/target SDK 37 |
| JDK | 17 |
| Package manager | pnpm 12 (pinned through `packageManager`) |
| New Architecture | React Native 0.88 default; OP-SQLite and PowerSync must be validated on the chosen SDK patch |

The exact Expo SDK patch, React Native patch, and third-party package versions are resolved at scaffold time (T001) and pinned in `pnpm-lock.yaml`. Do not upgrade Expo, React Native, PowerSync, or OP-SQLite inside a feature PR.

## 4. Why Not Other Choices

| Alternative | Why not for v1 |
|---|---|
| Bare React Native CLI | Loses Expo's aligned native modules, config plugins, and EAS workflow for no v1 benefit. |
| Flutter | Strong framework, but the brief asks for React Native and TypeScript domain logic fits the team and Supabase tooling better. |
| Expo Go-first | PowerSync's native adapter uses OP-SQLite and cannot run in Expo Go; native notifications need real builds anyway. |
| Custom outbox + `expo-sqlite` | Highest correctness risk in the product (conflicts, retries, ordering, revocation). PowerSync is a maintained alternative. |
| WatermelonDB / TinyBase / Zero | Viable local-first tools, but PowerSync has a direct Supabase + Drizzle path and documented sync-rule model that matches bucket-per-family access. |
| Firebase | Good mobile SDKs, but weaker relational sharing and RLS fit for family spaces; SQL sync is direct with PowerSync. |
| Custom Node API | More control, more ops; unnecessary for v1 when RLS/RPC/Edge Functions cover the server surface. |
| Supabase Realtime only | No durable offline queue or local query model. |
| Restyle / Tamagui / gluestack / NativeWind | Adds abstraction and library defaults; the app needs a distinctive, small design system and strict night mode. |
| Victory Native / Skia charts | Extra native dependency and binary size for three simple curve charts; SVG + pure LMS logic is testable and accessible. |
| Redux / Zustand / TanStack Query for domain data | Duplicates reactive SQLite state and invites stale-cache bugs. Thin RPC calls use local mutation state. |
| Remote push (FCM/APNs) | Not needed for local reminders; adds credentials, cost, and noise. Partner activity is visible in-app. Revisit after launch if user research asks for it. |
| No ads, subscription-only | Owner chose ads as the v1 revenue source to keep the free tier free; premium is planned only as a later ad-free tier. |
| Personalized or behavioral ads, mediation, extra ad networks | Child health context plus behavioral ad tech breaks user trust and raises platform and privacy risk. v1 uses non-personalized AdMob only, with no mediation. |
| Analytics or attribution SDK | Not needed in v1; crash reporting is optional, opt-in, and scrubbed. |
| Billing SDK now (RevenueCat, expo-iap, StoreKit/Play Billing) | Premium is explicitly later and needs its own spec; installing billing now adds code, store setup, and privacy disclosures without revenue in v1. |

## 5. Package List (target, resolved at T001)

App and native:
- `expo`, `expo-router`, `expo-dev-client`, `react`, `react-native`, `typescript`
- `@powersync/react-native`, `@powersync/react`, `@op-engineering/op-sqlite`, `@powersync/drizzle-driver`, `drizzle-orm`
- `@supabase/supabase-js`
- `expo-apple-authentication`, `@react-native-google-signin/google-signin`, `expo-secure-store`, `expo-crypto`, `react-native-url-polyfill`
- No `expo-tracking-transparency` / ATT prompt in v1: ads are non-personalized and no cross-app tracking is intended. Revisit only if legal or Google configuration requires it, and amend the contract first.
- `expo-notifications`, `expo-task-manager`, `expo-background-task`
- `react-native-google-mobile-ads` (AdMob + UMP; Expo config plugin in `app.config.ts`; development builds only; test IDs in dev/preview)
- `expo-font`, `phosphor-react-native`, `react-native-svg`, `d3-scale`, `d3-shape`, `expo-haptics`, `react-native-safe-area-context`, `react-native-screens`
- `react-hook-form`, `zod`, `@hookform/resolvers`, `date-fns`, `@date-fns/tz`, `i18next`, `react-i18next`, `expo-localization`
- `expo-image-picker`, `expo-image-manipulator`, `expo-image`, `expo-file-system`, `expo-sharing`, `fflate`
- Optional after privacy review: `@sentry/react-native`

Development and test:
- `eslint`, `eslint-config-expo`, `prettier`, `jest`, `jest-expo`, `@testing-library/react-native`, `@types/jest`, `eas-cli` (via pnpm dlx or dev dependency)
- Maestro CLI (system), Supabase CLI (system or dev dependency), Deno (system)

Do not add packages before checking whether `pnpm expo install` has an SDK-compatible version. `pnpm expo install --check` is part of the tooling phase. Native packages that require config plugins must be validated in a development build.

## 6. Accounts and Services to Prepare

| Service | Needed for | Notes |
|---|---|---|
| Expo / EAS | Development and production builds, submit | Free tier can start; budget for build queue/priority if needed |
| Apple Developer Program | iOS distribution, Sign in with Apple, APNs later if push added | Required for App Store and native Sign in with Apple |
| Google Play Console | Android distribution | Required for Play Store; Play App Signing |
| Supabase | Postgres, Auth, Storage, Edge Functions | Local CLI is free; hosted project for staging and production; choose nearest available region and record it in the privacy policy |
| PowerSync | Sync service (Cloud or self-hosted Open Edition) | Confirm region, pricing, data processing terms, and self-host exit plan before production data |
| Google Cloud / Firebase (optional) | Google Sign-In configuration on Android/iOS | OAuth client IDs; no Firebase database |
| Google AdMob + UMP | Ads on the free tier; consent messaging | Create Android and iOS apps, two ad units (Today banner, More native), UMP messages, blocked categories, test devices. No AdMob secret belongs in the app; app IDs and unit IDs are build config. |
| Sentry (optional) | Opt-in crash reporting | Only with scrubbing and privacy review; otherwise omit |
| Domain and email sender | Privacy policy URL, magic-link email deliverability | Configure Supabase Auth SMTP for production email OTP |

Pricing changes; no prices are assumed in this plan. Record actual costs in the owner's project tracker after selecting plans.

## 7. Public Configuration and Secrets

Public runtime config (safe in the app, via `EXPO_PUBLIC_*`):
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- `EXPO_PUBLIC_POWERSYNC_URL`
- `EXPO_PUBLIC_APP_ENV`
- `EXPO_PUBLIC_ADMOB_ANDROID_APP_ID`
- `EXPO_PUBLIC_ADMOB_IOS_APP_ID`
- `EXPO_PUBLIC_ADMOB_TODAY_BANNER_UNIT_ID`
- `EXPO_PUBLIC_ADMOB_MORE_NATIVE_UNIT_ID`

Never in the app:
- Supabase service role key
- PowerSync admin credentials or database password
- Apple/Google OAuth client secrets
- EAS tokens, GitHub secrets
- Sentry auth token (only upload token in the local release environment if Sentry is enabled)

## 8. Platform Constraints to Design Around

- **iOS local notifications**: pending queue is finite (commonly observed around 64; Apple does not expose the quota in current docs). Planner caps at 60 one-off notifications and refills on foreground/log changes.
- **Android notification delivery**: without exact-alarm permission, reminders can be delayed by Doze/battery optimization. Copy calls them "pengingat", not exact alarms.
- **Expo Go**: unsupported. Contributors must run a development build (`pnpm ios` / `pnpm android` after `expo prebuild`/EAS dev build setup).
- **Expo SDK 59**: beta on 2026-12-16, stable expected early January 2027. Build on SDK 58; evaluate the upgrade separately after PowerSync/OP-SQLite compatibility is verified.
- **PowerSync upload atomicity**: multi-table local transactions become multiple PostgREST calls. Keep multi-table writes small, verify affected rows, persist sync failures, and test milk conversion.
- **RLS zero-row updates**: PostgREST can return 200 with zero updated rows when RLS hides a row. The uploader requests returned IDs and treats zero rows as a fatal authorization failure.
- **SecureStore size limit**: session JSON can exceed the per-item limit; use a chunked storage adapter.
- **AdMob SDK and UMP**: the Expo config plugin needs valid app IDs before a development build; the SDK does not run in Expo Go. The v17 line requires React Native 0.86+, New Architecture, iOS 15.1+, and Android minSdk 24, matching Expo SDK 58. Initialize only after `AdsConsent.getConsentInfo()` reports `canRequestAds`; pass `requestNonPersonalizedAdsOnly: true` on every request.
- **Ad policy risk**: AdMob is a third-party SDK and processes device/ad data under Google's terms. Child data must never enter ad requests or custom targeting. Blocked categories (breast-milk substitutes, infant formula and follow-up formula, tobacco, alcohol, gambling, dating, weight-loss, medical claims, politics) and "Contains ads" store declarations must be configured and reviewed before release. In Indonesia the formula-ad block follows PP No. 28 Tahun 2024 Article 33; it applies to ads only, never to formula or mixed-feeding logs or neutral feeding information.
- **Ads and offline UX**: an ad slot may never block logging or timers. Offline, no-fill, or denied consent collapses the slot with no error and no layout shift.
- **Premium billing**: not in v1. When specified, use server-verified receipts, store-compliant restore/cancel, and a family-space entitlement. Do not install a billing SDK until then.
- **WHO LMS granularity**: monthly tables require an explicitly validated lookup/interpolation method before implementing growth (see `contracts/growth-calculation.md`).

## 9. Sources Checked (2026-12-29)

- Expo changelog, SDK 59 beta announcement (2026-12-16): https://expo.dev/changelog/sdk-59-beta
- Expo docs, Notifications: https://docs.expo.dev/versions/latest/sdk/notifications/
- Expo docs, Push notifications setup: https://docs.expo.dev/push-notifications/push-notifications-setup/
- Expo docs, create-expo-app / EAS build: https://docs.expo.dev/build/setup/
- React Native version compatibility matrix: https://reactnative.dev/
- PowerSync docs (React Native/Expo, Drizzle, sync rules, Supabase uploader, conflicts): https://docs.powersync.com/
- CDC, WHO growth standards usage: https://www.cdc.gov/growth-chart-training/hcp/using-growth-charts/who-using.html
- CDC, Learn the Signs. Act Early.: https://www.cdc.gov/act-early/milestones/index.html
- CDC, Breast Milk Storage and Preparation: https://www.cdc.gov/breastfeeding/breast-milk-preparation-and-storage/handling-breastmilk.html
- WHO Child Growth Standards: https://www.who.int/tools/child-growth-standards/standards
- `react-native-google-mobile-ads` documentation (Context7 library `/invertase/react-native-google-mobile-ads`, retrieved 2026-12-29): Expo config plugin app IDs, `AdsConsent.gatherConsent`, `AdsConsent.getConsentInfo().canRequestAds`, `mobileAds().setRequestConfiguration`, `mobileAds().initialize`, `TestIds`, `BannerAd` `requestOptions.requestNonPersonalizedAdsOnly`. Implementation must recheck exact v17 APIs and UMP privacy-options method names against the installed version.
- UIZZE free catalogue packs (Baby Daybook, Huckleberry, ParentLove) used for UI reference research on 2026-12-29: https://uizze.com
