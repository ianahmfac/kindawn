# Contract: CDC Milestones and Health Content Provenance

**Feature**: `001-kindawn-mvp` | **Canonical fields**: [data-model.md](../data-model.md) sections 2.6, 2.12, 2.13, and 7

All health content is bundled with provenance. No component hardcodes milestone text, age checklists, milk storage windows, growth descriptions, or source URLs.

## 1. Milestone Catalogue Schema

```ts
type MilestoneCategory = 'social_emotional' | 'language_communication' | 'cognitive' | 'movement_physical';

type MilestoneItem = {
  key: string;                 // stable snake_case ID, e.g. "m2_smiles_back"
  checklistAgeMonths: 2 | 4 | 6 | 9 | 12 | 15 | 18 | 24 | 30 | 36;
  category: MilestoneCategory;
  sourceText: string;          // CDC source wording retained for traceability
  text: { id: string; en: string }; // displayed copy; id requires reviewer sign-off
};

type MilestoneChecklist = {
  ageMonths: 2 | 4 | 6 | 9 | 12 | 15 | 18 | 24 | 30 | 36;
  label: { id: string; en: string };  // e.g. "2 bulan"
  items: MilestoneItem[];
};

type MilestoneCatalogue = {
  source: 'CDC Learn the Signs. Act Early.';
  sourceUrl: string;
  publisher: 'Centers for Disease Control and Prevention';
  pageReviewedAt: string;      // "2026-12-15" in the copy retrieved 2026-12-29
  pageUpdatedAt: string;       // "2026-02-16" in the copy retrieved 2026-12-29
  retrievedAt: string;
  checksum: string;            // sha256 of source artifacts in content-sources/cdc/milestones
  translationReview: { id: { reviewer: string; reviewedAt: string } | null };
  checklists: MilestoneChecklist[];
};
```

Rules:
- Checklist ages in v1 are exactly 2, 4, 6, 9, 12, 15, 18, 24, 30, and 36 months. The CDC index also has 4-year and 5-year checklists; they are out of scope for the 0-36 month product and must not be bundled as active checklists.
- Every checklist includes all four CDC categories, even if a category had zero items in a source update (currently each has items); an empty category is not rendered.
- `key` is immutable once released. Renaming a key requires a data migration mapping old achievements to the new key; never silently reuse a key for different wording.
- Each `text.id` must be reviewed by a named Indonesian reviewer. Until reviewed, the build may ship `sourceText` as `en` only and must flag the checklist as source-language-only in the UI; it must never display unreviewed machine translation as final Indonesian copy.
- The catalogue is validated by a test against `content-sources/cdc/milestones` counts and keys, so adding or removing an item requires an intentional content update.

## 2. Recommended Checklist Selection

Pure function: `recommendChecklist({ birthDate, dueDate, today, mode }) -> ChecklistRecommendation`.

Definitions:
- **Prematurity**: `earlyDays = max(0, calendarDays(dueDate) - calendarDays(birthDate))`.
- **Preterm correction applies** when `dueDate` is present and `earlyDays > 21` (more than 3 weeks, matching CDC's instruction).
- **Anchor date**:
  - chronological mode: `birthDate`.
  - corrected mode (default when preterm correction applies): `dueDate`.
  - If no due date or `earlyDays <= 21`, corrected and chronological modes are identical; the correction label is not shown.
- **Completed months**: `completedMonths(anchorDate, today)` using calendar months, where the result is the largest integer `n >= 0` such that adding `n` calendar months to `anchorDate` is on or before `today`. For an anchor in the future (a preterm baby before the due date), the result is negative.
- **Selected checklist**:
  - If `completedMonths < 2`: show the 2-month checklist as a preview (`isPreview = true`), even when negative; copy explains it is a preview and that the corrected age has not reached 2 months yet.
  - If `2 <= completedMonths < 36`: select the largest checklist age `<= completedMonths`. Examples: 3 months -> 2; 7 months -> 6; 11 months -> 9; 18 months -> 18; 23 months -> 18; 35 months -> 30.
  - If `completedMonths >= 36`: select the 36-month checklist with `isPastScope = true` and a neutral note that the app's checklists end at 36 months and that concerns belong with a healthcare provider.
- **Mode switch**: When preterm correction applies, the screen shows a "Usia terkoreksi" chip by default; a control lets the parent view chronological selection instead, labeled "Usia lahir". The basis (anchor date, completed months) is shown in the explanation sheet.
- The parent can browse all checklists at any time. Browsing does not change the recommended highlight or the child's data.

Examples (checked by unit tests):

| Birth date | Due date | Today | Default basis | Completed months | Checklist |
|---|---|---|---|---|---|
| 2026-05-20 | null | 2026-12-29 | chronological | 7 | 6 months |
| 2026-05-20 | null | 2026-12-20 | chronological | 7 | 6 months |
| 2026-05-20 | null | 2027-05-20 | chronological | 12 | 12 months |
| 2026-03-01 | 2026-05-10 | 2026-12-29 | corrected (70 days early) | 7 (from due date) | 6 months |
| 2026-03-01 | 2026-05-10 | 2026-07-10 | corrected | 2 | 2 months |
| 2026-03-01 | 2026-05-01 | 2026-07-10 | corrected (61 days early) | 2 | 2 months |
| 2026-03-01 | 2026-03-15 | 2026-12-29 | chronological (14 days early, no correction) | 9 | 9 months |
| 2026-01-10 | null | 2029-01-10 | chronological | 36 | 36 months (past scope note) |

The implementation uses one date utility library (date-fns v4 with timezone-aware helpers) and tests month-end dates such as January 31 plus one month.

## 3. Milestone Screen Copy Rules

Required, visible without opening a disclaimer:
- Header framing: milestones are things most children (75% or more) do by a certain age, adapted from CDC "Learn the Signs. Act Early."; the wording is localized and reviewer-approved.
- Not-a-screening statement: this checklist is not a developmental screening tool and does not replace evaluation by a healthcare provider.
- Action statement: if the parent is concerned about a milestone or notices lost skills, they can talk with their child's healthcare provider and ask about developmental screening. Do not add emergency instructions specific to a country in v1; link to the CDC source page and keep the copy general.
- Corrected-age explanation when applied: "CDC menyarankan usia terkoreksi untuk anak yang lahir lebih dari 3 minggu sebelum perkiraan tanggal lahir."
- Source line with CDC page title, reviewed/updated dates, and "Sumber & metode" link.

Forbidden in milestone UI, notification, and marketing copy:
- Labels: "terlambat", "delayed", "gagal", "tidak normal", "berisiko", "autis", "ADHD", or any diagnostic category.
- Traffic lights, red/amber/green status for unchecked milestones, progress scores, percentages of milestones met, or "should have" wording.
- Comparisons between children.
- Automatic alerts that tell a parent to seek emergency care based on unchecked items.

Allowed neutral phrases:
- "Sebagian besar anak (75% atau lebih) melakukan hal ini pada usia sekitar {usia}."
- "Belum dicentang" or "Belum terlihat" (if the parent marks not yet seen as a private note? v1 only supports checked milestones; do not add a "not yet" status unless later specified).
- "Bukan alat skrining. Bicarakan kekhawatiran Anda dengan tenaga kesehatan."

## 4. Milestone Data Flow

- Reading: join `milestone_achievements` (child, not deleted) with the bundled catalogue by `milestone_key`. Unknown keys from a newer catalogue version are shown in the timeline with a neutral placeholder "Tonggak dari versi daftar yang lebih baru" rather than dropped, and the app does not crash.
- Checking: create an achievement with UUIDv7, `achieved_on` default today's local date, optional note, and audit fields. If another device already created one for the same child and key while offline, the partial unique index rejects the duplicate on sync. The uploader persists a `sync_failures` row (`23505` unique violation); the app resolves it by keeping the earliest `achieved_on`/`created_at` achievement through a reconciliation query and surfacing a neutral notice if they differed. This case must be tested and documented in the sync-failure resolution flow.
- Undo: soft delete within the undo window restores the previous state; after sync, soft deletion propagates and allows re-checking later.
- Photo: fields `photo_storage_path` and `photo_uploaded_at` follow [storage-and-photos.md](./storage-and-photos.md). The UI never renders a remote photo until both fields are non-null.
- Timeline ordering: `achieved_on DESC, created_at DESC, id DESC`; filters apply category equality; age at achievement uses the same calendar-day age utility as growth (without corrected-age rewrite of the timeline label; show both "usia saat itu" and, if preterm, a corrected-age note only on the detail sheet).

## 5. CDC Milk Storage Guidance Content (US8)

The milk stash guidance lives in `src/content/milk-storage/` as structured rules with source metadata:

```ts
type MilkGuidance = {
  source: 'CDC Breast Milk Storage and Preparation';
  pageUrl: string;
  pageUpdatedAt: string;       // "2026-08-14" in the copy retrieved 2026-12-29
  pdfDate: string;             // "2024-05"
  retrievedAt: string;
  checksum: string;
  rules: {
    freshRoomTempHours: 4;          // 77F / 25C or colder
    freshFridgeDays: 4;             // 40F / 4C
    freshFreezerBestMonths: 6;      // 0F / -18C or colder
    freshFreezerAcceptableMonths: 12;
    thawedRoomTempHoursMin: 1;
    thawedRoomTempHoursMax: 2;
    thawedFridgeHours: 24;          // from completely thawed, not from removal from freezer
    leftoverAfterFeedHours: 2;
    neverRefreeze: true;
  };
  text: { id: string; en: string }; // reviewed copy for labels and detail sheet
};
```

Derived guidance for an item:

| Item state | Displayed guidance | Basis |
|---|---|---|
| `stored`, `fridge` | Use within 4 days of `expressed_at` (display date/time) | CDC freshly expressed refrigerator rule |
| `stored`, `freezer` | Best within 6 months, acceptable up to 12 months from `expressed_at`; show both with wording from source | CDC freezer rule |
| `thawing`, `fridge` | Thawing in fridge. After it is completely thawed, use within 24 hours. | CDC thawed rule; countdown begins at `thawed_at` |
| `thawed` | Use within 24 hours of `thawed_at` | CDC thawed-in-fridge rule; show 2-hour room-temperature/warmed guidance as secondary text |
| `used`, `discarded` | No countdown; show timestamp | Terminal |

Rules:
- Use-by guidance is derived, never stored as a duplicate column.
- Passing a guidance window shows a neutral "Melewati panduan CDC" label with "Tinjau, gunakan, atau buang" actions. Never auto-delete, never print "aman" or "tidak aman" as a verdict, and never hide the raw time.
- "Use first" sorts non-deleted items with `status IN ('stored','thawing','thawed')` by:
  1. `thawed` items first (they have the shortest window, 24 hours from `thawed_at`), then `thawing`, then frozen/fridge `stored`;
  2. within a group, oldest `expressed_at` first, matching CDC "thaw oldest milk first";
  3. ties by `created_at`, then `id`.
  The UI labels the reason and lets the parent choose another item. The sort rule is product logic derived from CDC thaw-oldest-first guidance; it must be approved with US8 content review.
- Thaw reminder: see [reminder-scheduling.md](./reminder-scheduling.md) section 3.
- No microwave instructions beyond CDC's "do not thaw or heat in a microwave"; no bottle warmer temperature advice; no power-outage guidance in v1.

## 6. Content Provenance Manifest

Every content family (WHO growth, CDC milestones, CDC milk storage, UI copy for health labels) has a `manifest.json` with:

```ts
type ContentManifest = {
  id: 'who-growth' | 'cdc-milestones' | 'cdc-milk-storage';
  publisher: string;
  title: string;
  versionLabel: string;        // e.g. "WHO Child Growth Standards (2006)" or page dates
  sourceUrl: string;
  retrievedAt: string;         // ISO date
  sourceFiles: Array<{ path: string; sha256: string; bytes: number }>;
  transformation: { script: string; version: string };
  reviewer: { name: string; role: string; reviewedAt: string } | null;
  licenseNote: string;
};
```

- Files live in `content-sources/<family>/` (upstream) and `src/content/<family>/` (validated app data). `manifest.json` is bundled so "Sumber & metode" can render exact versions and retrieval dates offline.
- Content tests verify checksums, counts, key uniqueness, allowed age values, and required text fields.
- Updating content requires a new manifest, passing tests, reviewer sign-off for displayed translations, and an entry in the release notes. Never edit bundled health content ad hoc inside a UI change.

## 7. Required Tests

- Catalogue schema: 10 checklists, allowed ages only, four categories per checklist, unique keys, source metadata present, Indonesian review metadata present before `id` text is exposed as reviewed.
- Recommendation matrix from section 2 plus month-end, leap day, before due date, exactly 3 weeks early (no correction), 3 weeks + 1 day early (correction applies), 36 months, 37 months, and year boundaries.
- Mode switch uses chronological age when selected and labels the basis correctly.
- Copy scan: milestone and milk guidance visible strings and locale files contain none of the forbidden diagnostic words as app conclusions.
- Milk guidance derivation for each state at boundary timestamps (expressed_at + 4 days, + 6 months, + 12 months, thawed_at + 24 hours, exactly at boundary vs one second past), overdue label, no "safe/unsafe" verdict, no auto-delete.
- Use-first sort with mixed statuses and equal timestamps.
- Checking duplicate milestone on two offline devices is resolved by the documented conflict flow without duplicate active achievements.
