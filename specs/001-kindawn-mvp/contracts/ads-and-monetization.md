# Contract: Ads and Monetization

**Feature**: `001-kindawn-mvp` | **Spec**: [spec.md](../spec.md) User Story 7 and FR-066 to FR-075 | **Plan**: [plan.md](../plan.md)

This contract defines the only permitted advertising behavior in Kindawn v1.0. Premium billing is not implemented in this feature; its constraints are recorded in section 8 and belong to a separate post-launch spec.

## 1. Business Model

- v1.0 is free to use and funded by ads.
- All core features are free: daily care logs, night mode, one family space with an owner and caregivers, reminders, growth charts, milestone checklists and firsts, milk stash when it ships, export, account and data deletion, and "Sumber & metode". None of these is paywalled.
- A premium tier ("Kindawn Plus", working name) is planned after launch. It removes ads and may add non-core extras. The free tier must remain genuinely useful after premium launches.
- No ad or purchase UI is shown before its feature is actually available. In v1.0 there is no "Remove ads" button and no fake checkout.

## 2. Approved Ad Network and SDK

- Network: Google AdMob.
- Library: `react-native-google-mobile-ads` (Google Mobile Ads SDK plus the built-in User Messaging Platform consent API). Pin the version resolved by Expo SDK 58; the v17 line requires React Native 0.86+, New Architecture, iOS 15.1+, and Android minSdk 24, which matches Expo SDK 58.
- Expo config plugin in `app.config.ts` with `androidAppId` and `iosAppId` from build environment variables. The SDK does not run in Expo Go; development builds via EAS are required.
- No mediation, no second ad network, no analytics SDK, no attribution SDK, no behavioral advertising features.
- SDK initialization is lazy and happens only when all are true:
  1. an allowed ad surface is mounted and visible (section 3),
  2. the app is in day or dark mode (never night mode),
  3. onboarding and sign-in are complete,
  4. UMP consent flow has completed and `canRequestAds` is true.
- Night mode at app launch, onboarding, sign-in, and every restricted surface must not call `mobileAds().initialize()`, create an ad request, or mount an ad component.
- No App Tracking Transparency prompt is added for non-personalized ads. If legal review or Google's configuration requires ATT for any enabled feature, stop and amend this contract before enabling it.

## 3. Allowed Placements and Restricted Surfaces

### Allowed placements (exactly two in v1.0)

1. **Today end-of-scroll banner (day and dark themes only)**
   - A single adaptive banner placed after the timeline content at the end of the scrollable Today screen. It is not fixed above the tab bar, not sticky, and not inside the quick-action dock.
   - It must never cover quick actions, active timers, the latest-summary strip, the Undo snackbar, or any interactive control.
   - Hidden and unmounted in night mode. Quick-log sheets and timer routes never render it.
   - Cleared on sign-out, membership loss, or while a modal sheet is open.
2. **More tab "Untuk Orang Tua" native card**
   - One native/medium ad card inside a clearly separated "Untuk Orang Tua" section on the More tab, below app settings groups.
   - The section carries an explanation line ("Iklan membantu Kindawn tetap gratis") and a link to "Tentang iklan & privasi".
   - One card per screen; no in-feed ads elsewhere.

### Restricted surfaces (zero ad components, zero app-initiated ad requests)

- Night mode (any screen).
- Onboarding and sign-in, including email verification and invite redemption before the user is a member.
- Quick-log sheets, edit sheets, active nursing/pumping/sleep timers, and the Undo snackbar.
- Growth entry, growth charts, measurement tables, and milestone checklists/timeline/achievement sheets.
- Reminder list and forms, notification permission explanation.
- Family settings, invite creation, member management, ownership transfer, access-ended screen.
- Export, account deletion, space deletion, data settings, legal pages, "Sumber & metode", privacy settings.
- Any error, loading, empty, or offline state overlay that would compete with the primary action.

When the user switches from day/dark to night mode while an ad is visible, the ad component unmounts in the same render and no new ad request is made. A banner already requested may finish its in-flight network call; it is discarded and never shown.

## 4. Data Isolation and Request Allowlist

The ad request builder accepts only an allowlisted context object:

```ts
type AdRequestContext = {
  placement: 'today_end_banner' | 'more_parents_native';
  unitId: string;                 // configured unit ID or TestIds in dev/preview
  nonPersonalizedOnly: true;      // always true
  language: 'id' | 'en';
  appVersion: string;
  platform: 'ios' | 'android';
};
```

Forbidden in any ad request, ad SDK custom targeting, ad unit name, deep link, or callback payload:

- child ID, child name, birth date, due date, age, sex, growth measurements, milestones, notes;
- feeding, pumping, sleep, diaper, or milk stash data;
- space ID, member ID, account ID, email, display name, user ID, invite codes, tokens;
- photo URLs, storage paths, Supabase URLs, or signed URLs;
- free-text notes or contact information.

The request uses `requestNonPersonalizedAdsOnly: true` on every ad request. No custom targeting based on user or child activity is passed. The app does not build advertising audiences, lookalikes, or remarketing lists from app data.

This is an architectural guard, not a claim that the AdMob SDK collects no data at all. Google may process IP address, device information, and ad interaction data under its own terms; the privacy policy and store data disclosures must state that plainly. Children's records never go to the ad partner.

## 5. Consent and User Controls

- Use the User Messaging Platform (UMP) SDK bundled with `react-native-google-mobile-ads`.
- Trigger consent gathering only when the first allowed ad surface is opened in day or dark mode, never during onboarding or sign-in and never while night mode is active.
- Recommended flow from the library documentation: `AdsConsent.gatherConsent()` (request info update + show form if required), then read `AdsConsent.getConsentInfo()` and initialize `mobileAds()` only when `canRequestAds` is true.
- Before the first UMP form in a session, show a short in-app explanation sheet ("Kenapa ada iklan", "Data anak tidak dipakai untuk iklan", link to privacy policy) with a continue action. Record acknowledgement in `local_preferences.ads_explanation_acknowledged_version`.
- If consent is denied or `canRequestAds` is false, no ad SDK initialization and no ad requests occur. The app remains fully usable.
- "Tentang iklan & privasi" in settings (`src/app/settings/ads.tsx`) explains why ads exist, what is not shared, links to the privacy policy, and opens the UMP privacy options form when available (use the SDK's current privacy-options API; verify the exact method name at implementation).
- UMP consent state is stored by the SDK in platform storage. It is not synced to Postgres and is not part of child data.
- Debug and preview builds use UMP debug geography/test device IDs where needed to test EEA and Indonesia flows. Release builds remove debug geography and test device overrides.

## 6. Ad Content and Format Standards

Blocked categories (configure in AdMob console and verify in review notes):

- Breast-milk substitutes, infant formula, follow-up formula, bottles/teats, and any promotion that could undermine breastfeeding. In Indonesia this block reflects PP No. 28 Tahun 2024 Article 33 (implementing Health Law No. 17 of 2023), which restricts promotion and advertising of infant formula and breast-milk substitutes, including in mass and social media, and the WHO International Code of Marketing of Breast-milk Substitutes. This is an ad-content block only: logging formula and mixed feeding, and showing neutral feeding information, remain fully supported and are never restricted or shamed. Legal counsel must review any proposal to allow sponsored formula content before it is considered.
- Tobacco, nicotine, vaping, alcohol, gambling, dating, politics, weight-loss or body-image products, supplements making health claims, and medical claims or devices.
- Other baby trackers or apps competing for the same job (optional brand-safety block, recommended).
- Any creative that is sexual, violent, shocking, or uses flashing imagery.

Format rules:
- Label "Iklan" is always visible, rendered by the app, not only by the network.
- No autoplay video with sound, no interstitials, no app-open ads, no rewarded video, no expanding overlays, no pop-ups, no ads that mimic app controls.
- Ad containers use design tokens (`surface`, `border`, muted label text). Network creatives are contained; no full-bleed bright backgrounds in dark mode.
- Maximum ad content rating configured to General/PG equivalent in the AdMob console; confirm the exact current enum at implementation.
- If no fill, consent denied, or offline: render nothing for the slot, collapse height, show no error to the user, and do not retry in a tight loop. The Today timeline and quick actions keep their layout and performance.

## 7. Build Configuration and Verification

Environment variables (public build-time config):

```bash
EXPO_PUBLIC_ADMOB_ANDROID_APP_ID=
EXPO_PUBLIC_ADMOB_IOS_APP_ID=
EXPO_PUBLIC_ADMOB_TODAY_BANNER_UNIT_ID=
EXPO_PUBLIC_ADMOB_MORE_NATIVE_UNIT_ID=
```

- Development and preview builds use `TestIds.BANNER` (and the native test ID) unless a registered test device is configured. Production builds require production IDs and fail the EAS build check if missing.
- The config plugin app IDs are native build inputs; they are not secret but must match the platform app.
- Required tests:
  - Unit: request context allowlist, no forbidden fields, non-personalized flag always true, consent gate, config chooses test IDs in dev/preview and production IDs in production.
  - Component: allowed slots render labeled containers; restricted screens import no ad component; night mode unmounts the slot and triggers no request; no-fill/offline collapses; no layout shift in the Today scroll content.
  - Privacy: static scan verifies ad request builder inputs never include child/space/user fields; dependency audit allows only `react-native-google-mobile-ads` as an ad SDK and rejects mediation/analytics/attribution SDKs.
  - Device: AdMob test ads on iOS and Android physical devices and simulators; first-run consent flow, deny/allow, restricted-surface network capture, night-mode toggle while banner visible, offline behavior, debug vs release ID checks. Record results in `docs/verification/us7-ads.md`.
  - Store: "Contains ads" declaration, privacy labels/data safety draft, privacy policy section naming Google AdMob and UMP.

## 8. Premium Tier Constraints (Future, Not Implemented in 001)

- A separate spec (`specs/002-...`) is required before adding StoreKit/Google Play Billing or any purchase SDK. Do not install a billing library or add purchase UI in v1.0.
- Working name: "Kindawn Plus". One subscription covers the family space; a caregiver never pays separately to access a space they were invited to.
- Premium removes all ads for the space and adds only non-core extras, for example: more children or family spaces, extra caregiver slots, printable keepsake or visit summary exports, extra themes and app icons, widgets, advanced reminder scheduling, or data import. Final feature list is decided in the premium spec.
- Free forever: logging, night mode, one family space, core reminders, growth charts, milestones, milk stash, export, account and data deletion, source and method pages.
- Premium billing must verify receipts server-side before granting entitlements. Entitlements are per family space, not per device.
- No selling data, no advertising inside the purchase flow, no dark-pattern cancellation, no fake scarcity timers. Store-compliant restore purchases and manage-subscription links are required.
- When premium is active, no ad SDK request occurs for that space or device; the ad slot components unmount.

## 9. Required Files and Ownership

```text
src/services/ads/config.ts        # env config, test vs production unit IDs
src/services/ads/consent.ts       # UMP flow, canRequestAds, privacy options
src/services/ads/lifecycle.ts     # lazy init, allowed-surface guard, night-mode guard
src/services/ads/request-context.ts # allowlisted request context builder
src/features/ads/                 # hooks, placement policy, explanation sheet
src/components/ads/AdBannerSlot.tsx, NativeAdCard.tsx, AdLabel.tsx
src/app/settings/ads.tsx          # "Tentang iklan & privasi"
src/features/ads/__tests__/       # guard, consent, placement tests
tests/privacy/ads-policy.test.ts  # payload, dependency, static scans
docs/ads/admob-setup.md           # account, units, UMP messages, blocked categories
docs/verification/us7-ads.md      # device and network verification evidence
```

Adding any placement, ad format, network, or SDK change requires updating this contract, the spec, the data request allowlist, and the privacy disclosures together.
