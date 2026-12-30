# Feature Specification: Kindawn MVP - Pendamping Harian, Tumbuh Kembang, dan Momen Anak 0-36 Bulan

**Feature Branch**: `001-kindawn-mvp`

**Created**: 2026-12-29

**Status**: Draft for owner review

**Input**: User description: "A warm, simple companion app for parents raising a child from birth through toddlerhood (0-36 months): log feedings, pumping, diapers, and sleep in one or two taps with no typing; reminders for pumping, milk feeding, medicine and vitamins; growth records on WHO curves; age-appropriate milestone checklists with photos and a firsts timeline; a shared space for both parents and a caregiver joined by invite code; milk stash tracking with use-first guidance and thaw reminders; night mode with a dark screen and huge buttons. It informs, never diagnoses, and cites WHO or CDC sources for every health number. Owner update 2026-12-29: the free tier is funded by non-personalized ads in a few safe placements, a premium ad-free tier is planned later, and social-style sharing is a post-v1 direction. Child records are never sold or shared with advertisers."

## Product Scope

- **Product name**: Kindawn, a coined English-style name from "kin" and "dawn" (a new morning for the family). Pending trademark and domain clearance before public launch.
- **Audience**: Parents and caregivers of children from birth through 36 months, starting with Indonesian-speaking families (Bahasa Indonesia default, English available).
- **First usable increment (MVP)**: User Stories 1 and 2. A parent can log daily care offline, use night mode, and share one child space with another parent or caregiver.
- **v1.0 public launch scope**: User Stories 1 through 6 plus User Story 7 (approved ads). Privacy controls, export, account deletion, source transparency, and ad-placement guards are launch blockers.
- **After launch**: User Story 8 (milk stash), premium billing and ad-free entitlement (separate spec), optional parent-controlled social-style sharing (separate spec), and the later ideas listed in `docs/PRODUCT_IDEAS.md`.
- **Out of scope for v1**: medical diagnosis or risk scoring, medicine dose recommendations, sleep training advice, AI chat or AI health summaries, public profiles or social feed, premium checkout or billing, web app, remote push notifications, insurance or telehealth integration, and vaccine schedules.

**Owner decisions recorded 2026-12-29**: product name Kindawn; platforms Android and iOS; no health-content reviewer confirmed yet; v1.0 is free with approved non-personalized ads; a premium ad-free tier is planned later; social-style sharing is a later direction; the earlier "no ads" and "no third-party SDK at all" wording is superseded by the ad rules in this spec and `contracts/ads-and-monetization.md`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Catat perawatan harian dalam satu atau dua ketukan (Priority: P1)

Sebagai orang tua yang bangun jam 3 pagi, saya ingin mencatat menyusui, botol, pompa, popok, dan tidur tanpa mengetik dan tanpa menunggu sinyal, supaya catatan tetap lengkap walau saya setengah tidur dan sedang menggendong bayi.

**Why this priority**: Logging is the daily habit the whole product depends on. Without a fast, trustworthy, offline logging loop, sharing, reminders, and charts have nothing to work with.

**Independent Test**: With the device in airplane mode, a parent with an existing child profile logs one nursing session, one bottle feed, one pumping session, one diaper change, and one sleep session from the Today screen. Each uses at most two taps on the common path, no keyboard, and appears immediately. Night mode enlarges the primary controls. Killing and reopening the app during an active timer restores the timer. Undo reverses an accidental log.

**Acceptance Scenarios**:

1. **Given** the Today screen is open, **When** the parent taps a bottle quick action showing the last-used volume, **Then** a feeding is saved at the current time, a confirmation with Undo appears, and no keyboard or extra confirmation is required.
2. **Given** the parent wants a different bottle volume, **When** they open the bottle sheet and choose a preset or adjust a stepper, **Then** they can save without typing and the chosen type (breast milk or formula) and volume are stored.
3. **Given** the parent starts a nursing timer, **When** the baby switches sides and the parent taps the side switch, **Then** time continues on the other side and both side durations are stored when the session ends.
4. **Given** a sleeping child, **When** either caregiver taps "Mulai tidur", **Then** the active sleep shows for every member of the space and stops for everyone when either caregiver ends it.
5. **Given** night mode is enabled, **When** the parent opens the Today screen and any quick-log sheet, **Then** the screen uses the low-glare dark palette, primary buttons are at least 64 pt tall, and secondary content is reduced without hiding the latest summary or the log actions.
6. **Given** the parent taps a diaper action by mistake, **When** they tap Undo within the undo window, **Then** the entry disappears from the timeline and any unsynced write is cancelled or reversed.
7. **Given** the app is killed while a nursing or pumping timer is running, **When** the app reopens, **Then** the timer resumes from the original start time and can be finished or discarded.
8. **Given** there is no network, **When** the app is relaunched, **Then** all previously synced data is readable and new logs save locally without an error screen.

---

### User Story 2 - Ruang keluarga bersama untuk kedua orang tua dan pengasuh (Priority: P1)

Sebagai orang tua, saya ingin pasangan atau pengasuh bergabung ke satu ruang keluarga dengan kode undangan, supaya apa pun yang saya catat langsung terlihat oleh mereka dan begitu juga sebaliknya.

**Why this priority**: Shared care is the difference between a personal notebook and a coordination tool. It is the second half of the MVP because it depends on reliable local logs.

**Independent Test**: Two accounts on two devices join one family space. A log created on device A appears on device B while both are online. Device B logs offline, then reconnects and the entry appears on device A. The owner removes the caregiver; the caregiver loses access and the local copy is wiped at the next online check.

**Acceptance Scenarios**:

1. **Given** a signed-in owner with a family space, **When** they create an invite, **Then** a single-use code is shown once, expires within 24 hours, and can be shared through the system share sheet.
2. **Given** a valid unused invite code, **When** another signed-in account redeems it, **Then** that account joins the space as a caregiver and sees the space's children and records.
3. **Given** both caregivers have the app open and online, **When** one logs a feed, **Then** the entry appears on the other device within 5 seconds and shows who logged it.
4. **Given** the caregiver's device is offline, **When** they log a diaper change and later reconnect, **Then** the entry syncs without creating a duplicate and the caregiver sees a pending-then-synced state.
5. **Given** two caregivers edit different fields of the same entry while offline, **When** both changes sync, **Then** both field changes survive; if they edit the same field, the later server-accepted change wins and both devices converge to it.
6. **Given** the owner removes a caregiver, **When** the removed device next checks in online, **Then** server access is denied, the space's local data and cached photos are removed from that device, and the caregiver sees a clear message.
7. **Given** a caregiver opens space settings, **When** they look for member management or space deletion, **Then** those controls are not available; an owner sees them.
8. **Given** the owner tries to leave or delete their account while other members remain, **When** they have not transferred ownership or deleted the space, **Then** the action is blocked with instructions.

---

### User Story 3 - Pengingat yang menyesuaikan (Priority: P2)

Sebagai orang tua yang memompa, memberi susu terjadwal, atau memberi obat dan vitamin, saya ingin pengingat di ponsel saya yang bergeser mengikuti sesi yang sudah dicatat, supaya saya tidak perlu menghitung ulang di kepala.

**Why this priority**: Reminders turn the log into timely help. They are P2 because logging and sharing must work before reminders have reliable data to follow.

**Independent Test**: A parent creates a pumping reminder every 3 hours, a milk-feeding reminder by gap and another by fixed times, and a vitamin reminder. Logging a pump or feed shifts the next occurrence. Reminders fire offline on a physical device, survive an app restart, and reschedule after a timezone change.

**Acceptance Scenarios**:

1. **Given** a pumping reminder every 3 hours, **When** the parent finishes a pumping session at 10:15, **Then** the next reminder moves to 13:15 and the reminder list shows that basis.
2. **Given** a milk reminder with a 3-hour gap, **When** a bottle feed is logged at 14:00, **Then** the next reminder is 17:00; when a nursing session ending at 15:10 is logged, it moves to 18:10.
3. **Given** a milk reminder at 06:00, 09:00, 12:00 and 15:00, **When** the device timezone changes, **Then** the reminders keep those local wall-clock times in the new timezone.
4. **Given** notification permission has not been requested, **When** the parent opens the app for the first time, **Then** no permission prompt appears; the prompt appears only after the parent chooses to enable their first reminder, with an explanation first.
5. **Given** notification permission is denied, **When** the parent saves a reminder, **Then** the reminder is stored and the app explains how to enable notifications in system settings.
6. **Given** many reminders exist, **When** the notification queue is rebuilt, **Then** no more than 60 future notifications are scheduled, the earliest occurrences are kept, and reminders continue to fire if the app is not opened for a week when the scheduled window covers it.
7. **Given** a running reminder notification, **When** the parent uses the "Tunda 10 menit" action, **Then** that occurrence fires again 10 minutes later and the original is not duplicated.

---

### User Story 4 - Pertumbuhan di kurva WHO tanpa penilaian (Priority: P2)

Sebagai orang tua, saya ingin mencatat berat, panjang, dan lingkar kepala lalu melihat posisi anak di kurva WHO, supaya saya bisa mengikuti pertumbuhannya dan membicarakannya dengan tenaga kesehatan tanpa aplikasi memberi label.

**Why this priority**: Growth tracking is a core reason parents keep a baby book. It is P2 because it needs reliable child profiles, offline content, and careful calculation before sharing.

**Independent Test**: A parent adds measurements for a child at several dates. The chart plots the points against WHO percentile curves for the child's sex and age, shows a neutral position, cites the WHO source, and never shows judgment words. Values beyond the chart range show a neutral out-of-range state. Validation against WHO published reference values passes.

**Acceptance Scenarios**:

1. **Given** a child profile with birth date and sex for growth curves, **When** the parent records weight 6.4 kg, length 62 cm, and head circumference 40 cm on a date, **Then** all three values are saved and appear in the measurement list with the date.
2. **Given** weight and length entries, **When** the parent switches between weight, length, and head circumference charts, **Then** the chart shows the matching curves, the child's points, and a neutral position summary.
3. **Given** a measurement at an age between 0 and 36 months, **When** the position is computed, **Then** it matches the WHO LMS calculation and is shown as a position on the curve without words such as "normal", "abnormal", "delayed", "stunting", "underweight", or colored warning zones.
4. **Given** a measurement beyond the chart's age range or outside the curve range, **When** the parent views the chart, **Then** the app shows a neutral "di luar rentang grafik" state, keeps the raw measurement visible, and does not extrapolate or label the child.
5. **Given** the chart is open, **When** a screen reader reads it, **Then** a textual summary and a table of measurements are available and the chart is not the only way to understand the data.
6. **Given** the parent wants to know the source, **When** they tap the citation, **Then** the app shows the WHO publication, the indicator, the data version, and a plain-language note that the chart is not a diagnosis.
7. **Given** a measurement date in the future, **When** the parent tries to save it, **Then** the save is blocked with a clear explanation; a date before birth is also blocked.

---

### User Story 5 - Daftar momen perkembangan dan linimasa pertama (Priority: P2)

Sebagai orang tua, saya ingin melihat daftar tonggak perkembangan yang sesuai usia anak, mencentangnya saat terjadi, dan melampirkan foto, supaya momen pertama tersimpan rapi sebagai cerita yang bisa dilihat lagi dan dibicarakan dengan tenaga kesehatan.

**Why this priority**: Milestones are the emotional heart of the product. They are P2 because they depend on children, sharing, private photo storage, and reviewed translations.

**Independent Test**: A parent opens the checklist recommended for the child's age, checks a milestone with a photo and note, and sees it in the firsts timeline. A second device in the space sees the milestone and photo after upload. A child with a due date more than 3 weeks after birth gets the corrected-age checklist with a visible label.

**Acceptance Scenarios**:

1. **Given** a 7-month-old born at term, **When** the parent opens the milestone screen, **Then** the 6-month checklist is recommended because the child is between checklist ages and the younger age is used, and the 2, 4, 6, 9, 12, 15, 18, 24, 30, and 36-month checklists can be browsed.
2. **Given** a child born 8 weeks before the due date, **When** the parent opens the milestone screen, **Then** the recommended checklist uses corrected age, a "Usia terkoreksi" label explains why, and the parent can switch to chronological age view.
3. **Given** a milestone is not yet checked, **When** the parent checks it and sets the date it happened, **Then** the achievement is saved for the space, appears in the timeline, and shows who recorded it.
4. **Given** a parent attaches a photo to an achievement while offline, **When** they save, **Then** the achievement appears immediately with a pending photo indicator, the photo uploads when online, and other members see the photo after upload.
5. **Given** the checklist is open, **When** the parent reads the header and footer, **Then** the copy says these are things most children do by an age, that this is not a developmental screening result, and that concerns should be discussed with a healthcare provider.
6. **Given** the firsts timeline has several achievements, **When** the parent filters by motor, language, social, or cognitive, **Then** only matching achievements are listed in chronological order.
7. **Given** a photo is selected, **When** it is processed, **Then** location metadata is removed, the image is resized for mobile viewing, and access requires membership in the space.

---

### User Story 6 - Kendali data keluarga dan transparansi sumber (Priority: P2)

Sebagai orang tua, saya ingin bisa mengekspor data anak, menghapus akun, membaca kebijakan privasi, dan melihat sumber setiap angka kesehatan, supaya saya tahu data ini milik keluarga dan aplikasi ini tidak menyembunyikan apa pun.

**Why this priority**: These controls are needed for app store approval, Indonesian personal data protection expectations, and the product's promise. They are launch blockers for v1.0.

**Independent Test**: A signed-in user exports their space data and opens the archive. A caregiver deletes their account without affecting the child's data; an owner must transfer ownership or delete the space first. Source and method pages list WHO and CDC citations and versions.

**Acceptance Scenarios**:

1. **Given** a member of a family space, **When** they request an export, **Then** the app produces a machine-readable archive of that space's records they can access, including care logs, growth, milestones, and milk stash if present, plus downloadable photos, and shares it through the system share sheet.
2. **Given** a caregiver with no owned spaces, **When** they confirm account deletion, **Then** their account is removed, their membership ends, and shared records remain with the family space with attribution shown as a removed member.
3. **Given** an owner with another member in the space, **When** they start account deletion without transferring ownership or deleting the space, **Then** deletion is blocked and the two valid paths are explained.
4. **Given** an owner deletes the space, **When** they confirm with a clear warning, **Then** the space, children, records, and photos are scheduled for deletion and all members lose access.
5. **Given** the sign-in screen or settings, **When** the user opens legal links, **Then** the privacy policy, terms, source and method page, and open-source licenses are reachable without a paid feature.
6. **Given** the app is running, **When** its network traffic and dependencies are reviewed, **Then** only the approved non-personalized ad SDK is present (no analytics or behavioral-tracking SDK), and no child names, notes, measurements, birth dates, photos, or invite codes are sent in ad requests, analytics, or crash breadcrumbs.

---

### User Story 7 - Iklan yang aman untuk keluarga dan dasar Kindawn Plus (Priority: P2)

Sebagai pemilik produk dan orang tua pengguna, saya ingin aplikasi gratis yang didanai iklan yang jelas dan tidak mengganggu, supaya Kindawn tetap gratis untuk keluarga tanpa menaruh iklan di momen sensitif atau mengirim data anak ke pengiklan. Fitur premium tanpa iklan direncanakan setelah rilis.

**Why this priority**: Ads are the owner's chosen revenue source for v1.0. They are P2 launch scope because the app can ship its core loop without them first, but public launch must include the approved ad integration, consent, and privacy guards. Premium billing is explicitly later and not part of this feature.

**Independent Test**: In a development build on iOS and Android with test ads, a fresh user reaches an allowed ad surface, sees the in-app explanation and UMP consent form before any ad request, and then sees at most one clearly labeled ad in that placement. Switching to night mode or opening any restricted surface shows zero ad slots and makes zero app-initiated ad requests. Network and payload inspection finds no child or family data. Blocked ad categories, debug versus release IDs, and offline/no-fill collapse behavior are verified and recorded.

**Acceptance Scenarios**:

1. **Given** a signed-in user in day mode has not yet completed the ad explanation or UMP consent, **When** they first open an allowed ad surface, **Then** an in-app explanation appears before the consent form, no ad request happens before `canRequestAds` is true, and if consent is denied the app remains fully usable with no ads and no ad SDK initialization.
2. **Given** consent allows ads, **When** the user views the end of the Today scroll in day or dark mode and the "Untuk Orang Tua" section in More, **Then** at most one banner and one native card appear, each labeled "Iklan" by the app, visually separated from app controls, with non-personalized requests only.
3. **Given** the user opens night mode, a quick-log sheet, an active timer, growth, milestones, reminders, onboarding/sign-in, family invite/member management, export/delete, or source pages, **When** the screen renders, **Then** no ad component is mounted and no app-initiated ad request or SDK initialization is triggered.
4. **Given** an ad is visible in day mode, **When** the user switches to night mode, **Then** the ad component unmounts in the same render, no new ad request is made, and no blank ad space remains.
5. **Given** any ad request is built, **When** the request context is inspected, **Then** it contains only placement, unit ID, `nonPersonalizedOnly: true`, language, app version, and platform; it contains no child, space, user, measurement, photo, invite, or note data.
6. **Given** an ad network tries to serve a blocked category or a format not allowed (interstitial, app-open, rewarded video, autoplay sound/video, expanding overlay), **When** the app initializes or loads ads, **Then** that content or format is not shown; only the two allowed placements are used.
7. **Given** the device is offline, consent is denied, or an ad fails to fill, **When** an allowed ad surface renders, **Then** the slot collapses with no error, no layout shift for controls, and no effect on logging latency or timers.
8. **Given** the user opens "Tentang iklan & privasi" in settings, **When** they read it, **Then** they see why ads exist, what is never shared, a link to the privacy policy, and a way to change consent choices where available; no "remove ads" purchase button appears until Premium exists.
9. **Given** development, preview, and release builds, **When** ad configuration is inspected, **Then** development and preview use Google test ad units and test devices, release uses production unit IDs from build configuration, and a missing production ID fails the build check.

---

### User Story 8 - Stok ASI dengan panduan dan pengingat (Priority: P3)

Sebagai ibu yang memompa, saya ingin mencatat stok ASI di kulkas dan freezer, melihat botol mana yang sebaiknya dipakai lebih dulu, dan diingatkan untuk memindahkan stok beku ke kulkas sebelum waktu minum, supaya stok tidak terbuang dan saya tidak perlu menghitung tanggal.

**Why this priority**: It is valuable for pumping parents but depends on pumping logs, reminders, and nutrition guidance that needs its own careful content review. It ships after the v1.0 launch scope.

**Independent Test**: A parent adds three milk items with different dates and locations. The stash shows which to use first with a CDC citation, moves an item through thawing to used or discarded, blocks refreezing, and schedules a thaw reminder before the next milk feed.

**Acceptance Scenarios**:

1. **Given** a pumping session is saved, **When** the parent chooses "Simpan ke stok", **Then** they can add volume, expressed time, and fridge or freezer location, optionally linking it to the pump session.
2. **Given** three stored items, **When** the parent opens the stash, **Then** items are ordered with a "Pakai dulu" suggestion based on the oldest expressed milk and a short reason citing CDC "thaw oldest first" guidance.
3. **Given** a frozen item, **When** the parent marks it moved to the fridge, **Then** it becomes "sedang dilelehkan" with the thaw start time, and after the parent confirms it is fully thawed the app shows the 24-hour thawed-in-fridge guidance with its source.
4. **Given** an item is thawed, **When** the parent tries to move it back to the freezer, **Then** the action is blocked and the app explains that thawed human milk should never be refrozen, citing CDC.
5. **Given** an item has passed the displayed CDC guidance window, **When** the parent views it, **Then** the app shows a neutral overdue label and asks the parent to review, use, or discard it; it never deletes the item automatically and never prints "aman" or "tidak aman".
6. **Given** frozen items exist and a milk-feeding reminder is scheduled, **When** a thaw reminder lead time is set, **Then** a local reminder before the next milk feed suggests moving the next item to the fridge.
7. **Given** a thawed item is used for a bottle feed, **When** the parent confirms "Gunakan untuk minum", **Then** a breast-milk bottle feeding is prefilled with the item volume and the item is marked used.

---

### Edge Cases

- **No network at 3 AM**: opening the app, logging, editing, undoing, and using timers must work from local data. Sign-in session refresh waits until connectivity returns; local writes still save.
- **App killed or phone restarted mid-timer**: active nursing and pumping timers live in local storage and recover; active sleep is a shared record with no end time yet.
- **Double tap on a quick action**: one action creates one entry; repeated taps while saving are ignored and the entry has a client-generated unique identity.
- **Accidental log or delete**: Undo restores the entry or cancels the pending write; undo window is at least 5 seconds.
- **Logging near midnight or across timezones**: entries store the real moment in time; Today groups by the device's local calendar day; travel does not move an entry to another day's total.
- **Both caregivers edit the same entry offline**: different fields merge; the same field resolves to the later server-accepted change; neither device keeps stale data after sync.
- **Removed caregiver with local data**: server access ends immediately; the removed device wipes synced rows and cached photos at the next online reconciliation. Data already copied off the device by a person cannot be wiped by the app, and the privacy policy says so.
- **Expired or already-used invite code**: redemption fails with a clear message and does not reveal whether the code exists; repeated attempts are throttled.
- **Owner wants to leave**: the owner must transfer ownership to another member or delete the space first.
- **Child turns 36 months**: history stays readable and exportable; growth charts stop at 36 months and show a neutral note instead of extrapolating. Logging is not silently destroyed.
- **Measurement looks unusual**: broad sanity limits only (for example, negative or impossible values are rejected); values outside the curve show a neutral out-of-range state, never a warning or diagnosis.
- **Premature birth and milestones**: a due date more than 3 weeks after birth switches the recommended checklist to corrected age, with a visible explanation and an option to view chronological age.
- **Photo upload pending or failed**: the achievement is saved locally with a pending indicator; failed uploads retry and show a clear action; no duplicate photo is created.
- **Large photo or image with GPS metadata**: the image is resized and location metadata is removed before upload.
- **Notification permission denied or battery restrictions**: reminders remain saved, the app explains the system limitation, and no reminder is silently assumed to have fired.
- **Time zone change or daylight saving**: fixed-time reminders keep local wall-clock times; gap and interval reminders keep their elapsed-time logic; queue is rebuilt.
- **More reminders than the platform will schedule**: the planner schedules at most 60 nearest occurrences; if coverage would be shorter than 7 days it tells the user and refills on app open or background refresh.
- **Milk stash concurrent updates**: two devices marking the same item differently converge to the later server-accepted state; both show the final state and allow correction.
- **Account deletion of a user who created shared records**: shared records stay with the child's space and attribution becomes "Anggota yang keluar".
- **Accessibility settings**: large system text, screen reader, reduced motion, and color blindness must not block logging, reading summaries, or checking milestones.
- **Ad consent denied or unavailable**: the app stays fully usable with no ads and no ad SDK initialization; allowed surfaces simply render without an ad slot.
- **Night mode while an ad is visible**: the ad slot unmounts immediately; an in-flight request may finish but its result is discarded and never shown.
- **Offline ad slot or no fill**: the slot collapses without an error, layout shift, or impact on logging, timers, or the Undo snackbar.
- **Debug versus release ad IDs**: development and preview builds use test ads and test devices; release builds refuse to start ad requests with test IDs or missing production IDs.
- **Child data accidentally passed to ads**: treated as a release-blocking defect; the request builder rejects any field outside the allowlist.
- **Health content reviewer still unavailable**: no Indonesian health text is labeled as reviewed or shown as final translation; affected content stays in source language with a clear label or is held from release.
- **Future social-style sharing**: not present in v1; any later public profile, feed, or sharing feature requires a new spec, opt-in controls, moderation, and legal review before implementation.

## Requirements *(mandatory)*

### Functional Requirements

#### Family Space and Access

- **FR-001**: The system MUST authenticate adult users (18 years or older, acknowledged during onboarding) with Sign in with Apple, Google, or a one-time email code. Creating an account and a child profile is required during onboarding; after setup, all daily-care, growth, and milestone features MUST work offline with an expired network session. Children do not have accounts, and the app is not directed to children.
- **FR-002**: The system MUST let an authenticated user create one or more family spaces. Each space has exactly one owner and zero or more caregivers.
- **FR-003**: The owner MUST be able to create a caregiver invite code that is single-use, expires within 24 hours, is cryptographically unguessable, can be revoked before use, and is rate-limited on redemption. Raw codes MUST NOT be stored in readable form.
- **FR-004**: Owners MUST be able to rename the space, manage children, invite and remove members, and delete the space. Caregivers MUST be able to view the space, create and edit care logs, growth measurements, milestones and photos, and milk stash items, and leave the space. Caregivers MUST NOT manage members or delete the space.
- **FR-005**: A space MUST support more than one child. The active child MUST be switchable from the main screens, and every log, measurement, achievement, reminder, and milk item MUST belong to exactly one child.
- **FR-006**: Every shared record MUST show who created it and, after an edit, who last edited it. Departed or deleted members MUST be shown as "Anggota yang keluar" without exposing their account details.
- **FR-007**: Removing a member or leaving a space MUST revoke server access immediately. At the next online reconciliation, the removed device MUST detect the loss, wipe that space's local rows, cached photos, and local reminders, and tell the user why.
- **FR-008**: The owner MUST NOT leave the space or delete their account while other members remain unless ownership is transferred to another member or the space is deleted.
- **FR-009**: When two devices are online, a saved change MUST appear on the other device within 5 seconds. Changes made offline MUST sync automatically after reconnection. The UI MUST show offline, syncing, synced, and failed states, and a failed upload MUST be persisted and surfaced, not discarded silently.
- **FR-010**: Concurrent changes MUST NOT lose newly created entries. For edits to the same entry, changes to different fields MUST both survive; changes to the same field MUST converge to the later server-accepted value and become identical on all devices. Deletions MUST propagate as recoverable soft deletes.
- **FR-011**: Shared records MUST remain part of the child's space when a member leaves or deletes their account; the departing member's attribution becomes "Anggota yang keluar".
- **FR-012**: The product MUST NOT sell data, use behavioral advertising or cross-app tracking, embed third-party analytics SDKs, or use dark-pattern consent. The free tier MAY show ads only through the approved non-personalized integration defined in FR-066 to FR-075 and `contracts/ads-and-monetization.md`.

#### Daily Care and Night Mode

- **FR-013**: Users MUST be able to log feedings of three types: nursing (left, right, or both sides with durations), expressed breast milk in a bottle (millilitres), and formula in a bottle (millilitres). Formula and mixed feeding are first-class options: the app MUST NOT shame, warn, or treat them as failure, and MUST support them with the same speed, history, reminders, and export as other feeding types. The default time MUST be now and adjustable without typing.
- **FR-014**: Nursing logging MUST support a running timer with a one-tap side switch, elapsed time per side, finish, discard, and manual entry of start time or durations.
- **FR-015**: Bottle logging MUST offer volume presets and steppers, remember the last-used type and volume, and require no keyboard on the common path. A custom numeric keypad MAY be offered for unusual volumes.
- **FR-016**: Pumping logs MUST capture volume per side in millilitres and optionally duration. Pumping MUST support a running timer and an optional "Simpan ke stok" action when milk stash is available.
- **FR-017**: Diaper logging MUST capture wet, dirty, or mixed in one tap, with an optional note and adjustable time.
- **FR-018**: Sleep logging MUST support a running start/stop timer and manual start and end times. One active sleep per child MUST be shared across the space so either member can end it.
- **FR-019**: The common path for a bottle with last-used values, a diaper type, finishing or starting a timer, and starting or stopping sleep MUST take at most two taps and no keyboard. Every save MUST show a confirmation with an Undo action available for at least 5 seconds; routine logging MUST NOT use confirmation dialogs.
- **FR-020**: Saving a log MUST NOT wait on the network. Local writes MUST survive app kill, restart, and offline launch. Active nursing and pumping timers MUST persist locally; active sleep MUST persist and sync.
- **FR-021**: The Today screen MUST show the latest feeding, pumping, diaper, and sleep summary for the active child, plus a chronological timeline for the day. Grouping MUST use the device's local calendar day and correct timezone boundaries.
- **FR-022**: Users MUST be able to edit and delete logs. Deletions MUST be soft deletes that sync to other devices and remain restorable during the undo window.
- **FR-023**: Night mode MUST be a persistent, low-glare dark theme with larger primary actions (at least 64 pt tall on phones), reduced secondary content, and the same ability to read the latest summary and perform every log action with one hand. Day mode, dark mode following the system, and night mode MUST all be selectable.
- **FR-024**: Log inputs MUST reject negative values, empty required values, and clearly impossible values (for example, a future time beyond a small clock-skew allowance, a zero-minute completed nursing session, or a bottle volume of zero). Rejections MUST be explained calmly and MUST NOT introduce medical thresholds or warnings.

#### Reminders

- **FR-025**: Users MUST be able to create, edit, pause, and delete device-local reminders of these kinds: pumping interval, milk feeding at fixed local times, milk feeding after a gap from the latest milk feed, and medicine or vitamins at fixed local times with an optional user-entered label. Reminder definitions MUST NOT sync between devices.
- **FR-026**: A pumping-interval reminder MUST schedule its next occurrence from the end time (or start time if no end time) of the latest non-deleted pumping log for the active child plus the chosen interval. Logging a pumping session MUST shift the next occurrence.
- **FR-027**: A gap-based milk reminder MUST schedule from the latest non-deleted milk feeding (nursing or bottle) for the active child: end time when present, otherwise the event time. A fixed-time reminder MUST keep local wall-clock times across timezone changes and daylight saving.
- **FR-028**: Medicine and vitamin reminders MUST use only a user-entered label (for example, "Vitamin D") and a schedule. The app MUST NOT suggest doses, frequencies, or brands.
- **FR-029**: Notification permission MUST be requested only after the user chooses to enable their first reminder, preceded by an explanation. If permission is denied or restricted, the reminder MUST remain saved and the app MUST show how to enable notifications in system settings. Reminders MUST fire from the device without network access.
- **FR-030**: The notification planner MUST schedule at most 60 future local notifications, keep the nearest occurrences across all active reminders, avoid duplicate occurrences for the same reminder and time, support "Tunda 10 menit" and "Tandai selesai" actions, and deep-link a tapped notification to the relevant child and action. If the planned window covers less than 7 days, the reminder screen MUST say so. Rebuilding MUST happen on app start, foreground, reminder change, relevant log change, permission grant, and timezone or day change; a background refresh MAY refill the window but correctness MUST NOT depend on it.
- **FR-031**: After a caregiver is removed, all local reminders for that space MUST be cancelled and deleted on that device.

#### Growth

- **FR-032**: Users MUST be able to record weight in kilograms (stored as grams), length in centimetres (stored as millimetres), and head circumference in centimetres (stored as millimetres), each with a measured-on date and optional note. Any one or more of the three measurements MAY be saved in one entry; dates may be backdated but not future-dated or before birth. Entries MUST be editable and deletable with soft delete.
- **FR-033**: Weight MUST be displayable with 0.01 kg precision and length and head circumference with 0.1 cm precision, using Indonesian decimal formatting. The canonical stored values MUST be whole grams and millimetres.
- **FR-034**: Growth charts MUST use the WHO Child Growth Standards for children from birth through 36 months, separately for boys and girls, for weight-for-age, length-for-age, and head circumference-for-age. The chart MUST plot percentile curves and the child's measurements at their age on the measurement date.
- **FR-035**: The app MUST show where a measurement sits on the curve through a neutral computed position (percentile and curve position). It MUST NOT print diagnosis labels, traffic-light zones, risk categories, or recommendations to change feeding. If a value is outside the supported age or data range, it MUST show a neutral "di luar rentang grafik" state and keep the raw value visible.
- **FR-036**: Every growth screen MUST cite the WHO publication, indicator, sex-specific chart, and data version, and state that the chart is for discussion with a healthcare provider and is not a diagnosis.
- **FR-037**: Growth charts MUST provide a non-visual, text-based summary and a table of measurements so screen-reader users and color-blind users receive the same information. Curves MUST NOT be distinguished by color alone.
- **FR-038**: Chart age MUST be computed from the child's birth date and the measurement date. Corrected age for preterm infants is not applied to growth charts in v1; the source note MUST tell families of preterm infants to discuss interpretation with their provider.
- **FR-039**: WHO tables and metadata MUST be bundled and versioned with source URL, retrieval date, and checksum, and calculations MUST pass reference tests against official WHO published values before release.

#### Milestones and Firsts

- **FR-040**: The app MUST include the CDC "Learn the Signs. Act Early." milestone checklists for 2, 4, 6, 9, 12, 15, 18, 24, 30, and 36 months, grouped into social/emotional, language/communication, cognitive, and movement/physical categories, with source version and reviewed Indonesian text.
- **FR-041**: The app MUST recommend a checklist from the child's age: if a due date is present and birth occurred more than 3 weeks before the due date, use corrected age by default with a visible "Usia terkoreksi" label and an option to use chronological age; for an age between two checklist ages, use the younger checklist; for an age under 2 months, show the 2-month checklist as a preview; for an age of 36 months or more, show the 36-month checklist with a neutral note. The parent MUST be able to browse and check milestones from any checklist.
- **FR-042**: Users MUST be able to check off a milestone with the date it happened (default today, backdated allowed, not future or before birth), optionally add a note, and undo. Each milestone MUST have at most one active achievement per child, shared by the space.
- **FR-043**: An achievement MUST support one optional photo that can be added, replaced, or removed. Photos MUST be resized, stripped of location metadata, stored privately, accessible only to space members through short-lived access, uploadable while offline through a retry queue, and reflected on other devices after upload.
- **FR-044**: The firsts timeline MUST list achievements in chronological order (newest first by default), show the milestone text, date, age at achievement, optional photo and note, and who recorded it, and support filtering by category.
- **FR-045**: Milestone copy MUST say that milestones are things most children (75% or more) do by a certain age, that the checklist is not a developmental screening tool, and that concerns or lost skills should be discussed with a healthcare provider. The app MUST NOT label a child as delayed, behind, or failing, and MUST NOT compute a risk score or diagnosis.
- **FR-046**: Each checklist and the firsts timeline MUST link to the CDC source and the app's "Sumber & metode" page.

#### Data Controls and Transparency

- **FR-047**: A signed-in member MUST be able to export the data of each space they belong to in a machine-readable archive containing children, care logs, growth measurements, milestone achievements (including photos via download), and milk stash items if present. The export MUST NOT include other users' credentials, invite codes, or private data from spaces the user does not belong to.
- **FR-048**: Users MUST be able to delete their account in the app. A caregiver's deletion removes membership and credentials while leaving shared records in the space. An owner MUST transfer ownership or delete the space first. Active data MUST be removed or anonymized within 30 days, with backup retention described in the privacy policy. Signing out MUST clear local data and cached photos from the device.
- **FR-049**: The privacy policy, terms, "Sumber & metode" page, and open-source licenses MUST be reachable from the sign-in screen and from settings.
- **FR-050**: The app MUST NOT include analytics, attribution, or behavioral-advertising SDKs. The only approved third-party monetization SDK in v1 is `react-native-google-mobile-ads` (Google Mobile Ads and UMP) configured per FR-066 to FR-075. If crash reporting is enabled, it MUST be opt-in, scrub child data, and exclude free-text notes, measurements, photos, names, birth dates, invite codes, and tokens from logs and breadcrumbs. No analytics SDK is included in v1.
- **FR-051**: Data MUST be protected in transit and at rest by the chosen infrastructure, access tokens MUST be kept in OS secure storage, photos MUST live in a private store with short-lived access, and the data storage region MUST be stated in the privacy policy.

#### Milk Stash (P3)

- **FR-052**: Users MUST be able to add a milk item with volume in millilitres, expressed time (not future-dated), storage location (fridge or freezer), optional link to a pumping session, and optional note. Items MUST be editable and removable before they are used or discarded.
- **FR-053**: For each stored item, the app MUST show a use-by guidance derived from the cited CDC storage table, with the source version shown. The app MUST NOT print "aman" or "tidak aman" as a verdict, MUST NOT delete expired items automatically, and when guidance time has passed MUST show a neutral "melewati panduan" label and ask the user to review, use, or discard.
- **FR-054**: The stash MUST suggest which item to use first, based on the oldest expressed milk and the CDC "thaw oldest first" guidance, and identify the next frozen item to move to the fridge. Users MAY override the suggestion.
- **FR-055**: Milk items MUST follow these states: stored in fridge or freezer, thawing in fridge with a thaw start time, thawed with a full-thaw confirmation time, used, or discarded. Moving a thawed item back to the freezer MUST be blocked with a CDC citation. Thawed milk in the fridge MUST show the 24-hour-from-complete-thaw guidance; bringing to room temperature or warming MUST show the 2-hour guidance. The app MUST NOT give microwave or storage advice beyond the cited source.
- **FR-056**: A thawed or fridge-stored item MUST be usable for a bottle feeding in one action: a breast-milk bottle feeding is prefilled with the item's volume, the item becomes used, and the CDC leftover guidance is shown.
- **FR-057**: The reminder planner MUST support an optional thaw reminder before the next scheduled milk feed when frozen items exist. The user chooses the lead time, and the reminder MUST follow the same local-notification, queue, and permission rules as other reminders.
- **FR-058**: Milk items MUST be shared within the space. When two devices change the same item offline, the later server-accepted state wins and all devices converge; the app MUST show the final state and allow correction.

#### Cross-Cutting Requirements

- **FR-059**: Every interactive control MUST have an accessible name, a minimum target of 44x44 pt on iOS and 48x48 dp on Android, and a visible pressed or disabled state. Text and meaningful boundaries MUST meet WCAG 2.2 AA contrast (4.5:1 normal text, 3:1 large text). Status MUST NOT rely on color alone. Layouts MUST support dynamic type up to 200%, reduced motion, and screen-reader traversal.
- **FR-060**: Layouts MUST work on phones from 320 pt wide, modern phones, tablets at 600 dp and wider in portrait and landscape, and one-handed use. Tablets MUST use the extra space (for example, list and detail side by side) rather than stretching phone cards. No horizontal scrolling for primary content.
- **FR-061**: Day mode, dark mode following the system, and night mode MUST all be complete. Night mode preference MUST persist per device. Switching themes MUST NOT lose form state, timers, or unsynced data.
- **FR-062**: All user-facing text MUST be localized in Bahasa Indonesia (default) and English, with no hardcoded strings in components. Dates, times, numbers, and units MUST use locale-aware formatting. Health content translations MUST carry reviewer sign-off.
- **FR-063**: On the reference mid-range Android device, a tap on a log action MUST paint its result in the UI within 100 ms, the Today screen MUST become interactive within 2 seconds on warm start and 3 seconds on cold start with no network, and online sync propagation MUST be within 5 seconds at p95 in the test environment.
- **FR-064**: Every major screen MUST define empty, loading, error, offline, and sync-pending states with calm, specific copy and a next action. Errors MUST NEVER shame the parent or present medical judgment.
- **FR-065**: The app MUST NOT provide AI-generated diagnoses, risk scores, feeding or sleep advice, or medicine dosing. It MUST NOT claim to be a medical device or a substitute for professional care.

#### Monetization, Ads, and Future Premium

- **FR-066**: Kindawn v1.0 MUST be free to use and funded by ads under the rules in this section. Core features (logging, night mode, one family space, reminders, growth, milestones, milk stash when available, export, account and data deletion, and "Sumber & metode") MUST remain free. A premium ad-free tier ("Kindawn Plus", working name) is planned for later and MUST NOT be implemented, sold, or advertised with a purchase button in v1.0; it requires a separate spec.
- **FR-067**: Ads MUST appear only in two placements: (a) one adaptive banner at the end of the Today scroll content, only in day or dark mode, not sticky and never covering quick actions, summaries, timers, or the Undo snackbar; and (b) one native ad card in the "Untuk Orang Tua" section of the More tab. All other surfaces are restricted and MUST NOT mount ad components or initiate app-level ad requests: night mode, onboarding/sign-in, quick-log and edit sheets, active timers, growth, milestones, reminders, family/invite/member management, export/delete, legal and source pages.
- **FR-068**: Ads MUST be non-personalized and contextual only. No behavioral targeting, remarketing, lookalike audiences, cross-app tracking, or ATT prompt for non-personalized ads. Ad requests MUST contain only an allowlist (placement, unit ID, `nonPersonalizedOnly: true`, language, app version, platform) and MUST NOT contain child or family records, identifiers, notes, measurements, birth dates, photos, invite codes, or health context. Children's data is never shared with the ad partner.
- **FR-069**: Ads MUST be labeled "Iklan" by the app. Ad formats are limited to the two placements: no interstitials, app-open ads, rewarded video, autoplay sound or video, expanding overlays, pop-ups, flashing creatives, or ads that mimic app controls. Ad content categories MUST block breast-milk substitutes, infant formula, follow-up formula, tobacco/nicotine, alcohol, gambling, dating, weight-loss/body-image products, medical or supplement claims, politics, and content unsuitable for a parenting audience. In Indonesia this ad block follows PP No. 28 Tahun 2024 Article 33 and the WHO International Code of Marketing of Breast-milk Substitutes. It restricts advertising only, never the logging of formula or mixed feeding, and never neutral cited feeding information; families who cannot or choose not to breastfeed must still find a supportive, judgment-free product.
- **FR-070**: Consumer consent MUST be gathered through the approved UMP flow before the ad SDK is initialized or any ad request is made. Consent gathering MUST NOT run during onboarding, sign-in, or active night mode. If consent is denied or unavailable, the app remains fully usable with no ads. Settings MUST include "Tentang iklan & privasi" explaining why ads exist, what is never shared, a privacy policy link, and a way to change consent choices where available.
- **FR-071**: Development and preview builds MUST use Google test ad units and registered test devices; release builds MUST use production IDs from build configuration and fail a prebuild check when they are missing. Debug consent geography and test overrides MUST be removed from release builds.
- **FR-072**: The ad SDK MUST initialize lazily and ONLY when an allowed ad surface is mounted in day or dark mode, onboarding and sign-in are complete, and consent allows requests. Switching to night mode MUST unmount the slot in the same render and prevent new requests. An in-flight result is discarded and never shown in night mode.
- **FR-073**: Offline use, consent denial, or ad load failure MUST collapse the ad slot with no error message, no layout shift for controls, and no effect on logging latency, timer accuracy, or Undo. Ad loading MUST NOT block app startup, navigation, or any save action.
- **FR-074**: A future premium tier MUST remove all ads for the family space, use one subscription per space, and never paywall logging, night mode, export, account or data deletion, source pages, or core health data. Billing requires server-side receipt verification and store-compliant restore and cancellation. These constraints bind the future premium spec and are not implemented in v1.0.
- **FR-075**: Future social-style sharing (parent-managed child profiles, selected moments, circles, reactions, comments) MUST be introduced only through a separate spec with explicit per-item opt-in, private-by-default visibility, adult account holders, reporting and blocking, moderation, and legal review. Child data from those features MUST NOT be used for ad targeting or behavioral profiling, and no public child discovery is allowed in v1.0.

### Key Entities *(include if feature involves data)*

- **Account and Profile**: A signed-in person with a display name and authentication identity. An account can belong to one or more family spaces.
- **Family Space**: The shared container for one family's children, records, and members. Has exactly one owner and any number of caregivers. Created by an owner; deleted only by an owner after confirmation.
- **Membership**: Links an account to a space with a role (owner or caregiver) and join date. Managed only through privileged operations, never by direct record edits.
- **Invite**: A single-use, time-limited code created by an owner for a caregiver to join one space. Stores only a hash of the code, creator, expiry, revocation, and redemption details.
- **Child**: A member of a space with a name, birth date, sex used for growth curves, optional due date, and time zone. All logs, measurements, milestones, reminders, and milk items belong to one child.
- **Feeding**: A nursing or bottle event for a child, with method, start and optional end time, side durations, bottle volume, optional linked milk item, note, and audit fields.
- **Pumping Session**: A pumping event with start and optional end time, left and right volumes, optional duration, note, and audit fields.
- **Diaper Change**: A wet, dirty, or mixed event with time, optional note, and audit fields.
- **Sleep Session**: A sleep interval with start time, optional end time (empty while active), note, and audit fields. At most one active sleep per child.
- **Local Reminder**: A device-only rule (pumping interval, fixed milk times, milk gap, medicine or vitamin) with label, schedule parameters, enabled state, and snooze state. A separate device preference stores the optional thaw lead time. Not shared between devices.
- **Growth Measurement**: A dated entry for a child with optional weight, length, and head circumference, note, and audit fields. At least one measurement is present.
- **Milestone Catalogue**: The versioned CDC checklist content (age checklist, category, stable key, source text, reviewed translation, source citation).
- **Milestone Achievement**: A checked milestone for a child with achieved date, optional note, optional private photo reference, confirmation state, and audit fields. At most one active achievement per child per milestone key.
- **Firsts Timeline**: A derived chronological view of a child's milestone achievements with category filter and author.
- **Milk Item**: A shared container of expressed milk for a child with expressed time, volume, location, status (stored, thawing, thawed, used, discarded), thaw timestamps, optional link to a pumping session, note, and audit fields.
- **Photo Upload**: A device-only queue entry tracking a local image until it is resized, stripped of location metadata, uploaded to private storage, and linked to its achievement.
- **Content Source**: A bundled record of publisher, title, indicator or checklist, version or page date, URL, retrieval date, checksum, review status, and translation reviewer for each health dataset.
- **Audit Fields**: Creator, last editor, creation time, last update time, and soft-deletion time carried by every shared record.
- **Ad Privacy State**: Device-side ad explanation acknowledgement plus the UMP consent state managed by the ad SDK. Not synced to Postgres and never part of child records.
- **Premium Entitlement (future)**: The subscription status of a family space after the premium spec ships. Not present in v1.0 data or UI.
- **Shared Moment (future)**: An opt-in parent-selected photo, milestone, or note shared to a chosen circle in a later spec. Not present in v1.0.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In moderated usability sessions with at least 5 parents, at least 90% of common logging tasks (bottle with last-used volume, diaper, nursing start and stop, sleep start and stop) are completed in two taps or fewer, with no keyboard and no help, and the median time from screen ready to saved is 5 seconds or less.
- **SC-002**: 100% of daily-care logs and active timers succeed with the network disabled and survive an app kill and relaunch in automated and manual tests; no log path shows a blocking network error.
- **SC-003**: With both devices online, p95 propagation time between devices is 5 seconds or less; offline entries appear on the other device within 10 seconds of reconnection in the test environment; zero duplicate entries are created by retries.
- **SC-004**: A new parent can sign in, create a child profile, and save the first log in under 2 minutes without assistance in moderated testing, and can create and redeem an invite across two devices in under 3 minutes.
- **SC-005**: Growth calculations match official WHO reference values for all validation points within the tolerance defined in the growth contract; a copy audit finds zero judgmental labels ("normal", "abnormal", "delayed", "stunting", "underweight", "obese") used as app conclusions, and zero app-generated diagnostic categories.
- **SC-006**: Milestone checklist selection matches CDC rules in 100% of test cases for ages 0-36 months, term and preterm (more than 3 weeks early), including ages between checklist ages and 36 months or older; every checklist shows the CDC "most children" framing and not-a-screening statement.
- **SC-007**: Permission tests show that no cross-space read or write succeeds for any role, invite codes are single-use and expire within 24 hours, and a removed member loses server access on the next request; the removed device wipes the space's local rows, reminders, and photos at its next online reconciliation.
- **SC-008**: Reminder next-occurrence calculations pass 100% of cases in the scheduling matrix (pump interval shift, milk gap, fixed times, snooze, timezone change, daylight saving, maximum queue size), and local notifications are verified on physical iOS and Android devices; no queue exceeds 60 pending notifications.
- **SC-009**: 100% of audited text and meaningful UI boundaries meet WCAG 2.2 AA contrast in automated token checks and manual review; all primary journeys pass screen-reader traversal, 200% text scaling, reduced-motion, and one-handed reach checks on phone and tablet layouts, with night-mode primary controls at least 64 pt tall.
- **SC-010**: Export contains 100% of the expected records and accessible photos for a test space, with zero secrets or foreign-space data; account deletion tests cover owner, caregiver, and sole-member cases and confirm active data removal or anonymization within 30 days.
- **SC-011**: On the reference mid-range Android device, tap-to-result paint is 100 ms or less, Today is interactive within 2 seconds warm and 3 seconds cold with no network, and 60 fps is maintained while scrolling the timeline with 200 entries.
- **SC-012**: Dependency audit lists no analytics, attribution, or behavioral-advertising SDK; only the approved ad SDK is present. No child names, notes, measurements, photos, birth dates, or invite codes appear in crash, diagnostic, or ad-request output in the privacy test suite.
- **SC-013**: Ad placement tests show zero ad components and zero app-initiated ad requests on every restricted surface and in night mode; ads appear only in the two allowed placements, carry the "Iklan" label, never load before consent allows requests, and use test IDs in development/preview and production IDs in release. Physical-device checks on iOS and Android pass.
- **SC-014**: No Indonesian health content is marked as reviewed or displayed as final translation without a named reviewer. While no reviewer is confirmed, unreviewed health content is shown in its source language with a clear label or is unavailable, and the status is recorded in `docs/verification/content-review.md`.

## Assumptions

- The product name "Kindawn" (from "kin" and "dawn") is used for files and identifiers until trademark and domain clearance completes. The tagline is "A quiet companion for the early years."
- Platforms are confirmed as Android and iOS, on phones and tablets. A web app is not part of the release.
- The initial language pair is Bahasa Indonesia (default) and English. Additional languages follow the same content review process.
- All measurements use metric units (millilitres, kilograms, centimetres). Unit input to imperial units is out of scope for v1.
- An account is required during onboarding. There is no guest mode in v1; local-only logging before sign-in is reconsidered after launch. After onboarding, daily features work offline, including when the network session needs refresh.
- A family space supports multiple children and up to a small household of caregivers. One owner per space; ownership transfer is the only ownership change.
- Caregivers are editors for care, growth, milestone, and stash data. They cannot manage members or delete the space.
- Shared records belong to the child's space. When a member leaves or deletes their account, records stay for continuity and attribution becomes "Anggota yang keluar".
- Reminders are device-local and scheduled as local notifications. Remote push notifications (for example, "partner just logged a feed") are out of scope for v1 and listed as a later idea.
- Growth charts use WHO Child Growth Standards from birth through 36 months for all children regardless of feeding type. CDC's US-specific transition from WHO to CDC charts at 24 months is not applied; the "Sumber & metode" page explains that providers may use different charts.
- Corrected age is applied to milestone checklist selection as instructed by CDC when a due date is more than 3 weeks after birth. It is not applied to growth charts in v1.
- Milk stash guidance comes from CDC's "Breast Milk Storage and Preparation" page, whose storage table is dated August 14, 2026 in the retrieved copy. The app shows the source date and never replaces clinical advice.
- No health-content reviewer is confirmed yet as of 2026-12-29. A qualified human reviewer remains required before any health text is labeled as reviewed Indonesian copy. Until one is found, affected content stays in English source language with a clear label, or the affected content is held from public launch; machine translation is never presented as final. Recruiting a reviewer is tracked as a launch risk and task.
- The free tier is funded by approved non-personalized ads under User Story 7. Google AdMob with UMP is the approved ad integration. Ads are limited to two placements, never appear in night mode or sensitive flows, and never receive child data. Google may process device and ad-interaction data under its own terms, which must be disclosed in the privacy policy and store labels.
- A premium ad-free tier ("Kindawn Plus", working name) is planned after v1.0 and requires a separate spec. Billing code and purchase UI are not part of v1.0. Core safety, privacy, and data-rights features stay free after premium launches.
- Social-style sharing (parent-managed profiles, selected moments, circles, reactions, comments) is a post-v1.0 direction from the owner. It is not part of v1.0. Any such feature requires its own spec, opt-in controls, moderation, and legal review; child data is never used for ad targeting.
- Ads and social features require Indonesian personal data protection law (UU PDP), Google AdMob policy, App Store, and Google Play data safety review before public launch. This specification is not legal advice.
- The initial target is a single cloud region close to Indonesia. Final region and vendor terms are recorded in the privacy policy.
- Data design targets a small household per space (up to 6 members, up to 4 active children, roughly 200 care entries per child per day) and an initial scale of 10,000 monthly active families. These are design assumptions to validate, not measured usage.
