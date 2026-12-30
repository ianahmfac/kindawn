# DESIGN.md: Kindawn

Status: draft for owner approval (visual direction settled for planning; no UI built yet)
Updated: 2026-12-29
Owner: Product owner (Kindawn)

## Design Read

Reading this as: a mobile care companion for tired parents and caregivers of children aged 0-36 months, in a warm editorial notebook style with a calm night mode, dial `ENERGY 1 / RHYTHM 2 / MOTION 1`.

One-sentence idea: a quiet baby book that fits in one hand at 3 AM and grows into a family keepsake.

## Concept & Identity

- **Concept name**: "Buku catatan yang tenang" (a calm notebook).
- **Audience / primary job**: Parents and caregivers, often holding a baby with one free hand, logging care quickly in low light, and later looking back at growth and firsts. The job is to record without thinking and to read without worry.
- **Personality**: warm, steady, plain-spoken, careful, quietly joyful.
- **What it must NOT look like**:
  - Pastel baby clichés: nursery blue/pink, clouds, balloons, footprints, teddy bears, confetti.
  - A clinical dashboard: pure white cards, hospital blue, medical charts with red/amber/green zones, dense tables on the main screen.
  - A gamified tracker: streaks, badges, points, leaderboards, "you missed a feed" guilt copy.
  - Generic AI app styling: purple gradients, glassmorphism, pill-shaped everything, soft drop shadows on every card, giant emoji headings, Lucide icon clones.
  - A clone of popular note or finance apps.
- **Brand honesty**: **Kindawn** is the selected brand name, pending trademark and domain clearance. It is a coined English-style name from "kin" and "dawn": a new morning for the family, and the family gathered around it. Tagline: "A quiet companion for the early years." The wordmark is a text placeholder in Fraunces. No final logo, app icon, or custom illustration is assumed here; those need owner approval (antislop R-23).

## Reference Research (UIZZE Free Catalogue, checked 2026-12-29)

The first version of this file was written from the brief and design principles without external UI references. On 2026-12-29, after the owner asked whether references had been checked, three packs from the UIZZE free catalogue were reviewed. UIZZE captures landing pages and app packs rather than every in-app screen; the visible evidence below is from the pack cover captures. These references are used to sharpen differentiation, not as templates to copy. Source: [UIZZE](https://uizze.com).

| Reference | Visible fact in the capture | Decision it informs | Do not copy |
|---|---|---|---|
| [Baby Daybook pack](https://uizze.com/apps/67164c26-0f9c-4a65-9602-72773c8298d5) | A pale warm-yellow page with orange line-doodle baby objects around a colorful, dense tracker screen with many colored circular buttons | Warm neutrals fit the category, but we keep one accent only and replace the dense multicolor control row with four labeled care actions and a quiet summary strip | Orange doodle wallpaper, blue-orange app icon, multicolor shortcut row, sleep-prediction marketing claims |
| [Huckleberry pack](https://uizze.com/apps/8dfd7ea2-3e53-4f28-8c4f-9ca6b0f5107c) | Cool white and pale-blue hero with a large flat family illustration, bright red and yellow accents, and a bold "sleep experts" promise | Confirms that the blue/white clinical-pastel look is the category default; Kindawn takes the opposite route with oat, forest ink, and an editorial notebook voice | Mascot family illustration, bright multicolor accent set, expert-service claims, medical-adjacent promises |
| [ParentLove pack](https://uizze.com/apps/59aeeee9-3bfd-4f95-a9bc-6960461b7edd) | Cream band with dark navy text, one orange underlined emphasis, and a full-width warm photo of a sleeping baby in a bedroom | Validates warm cream plus one accent for trust; we keep the warm canvas but use no stock baby photography and keep photos only as the family's own milestone content | Stock baby hero photo, underline emphasis on every headline, star-rating/download-count social proof |

What changed in the direction: none of the three references moved us toward a more decorative or colorful style. They confirmed the warm-oat + one-accent + calm editorial choice and strengthened three rules: no stock baby imagery as decoration, no multicolor control rows, and no "expert promise" or social-proof claims. A deeper in-app screen comparison was not available in the free captures, so flows like quick-log and night mode are specified from our own usability requirements and still need device testing in US1.

## Palette

Only two neutral families (warm oat and forest ink) plus one accent (forest green) and semantic colors used for real states. No decorative secondary accent color. All pairs below were checked with the WCAG contrast formula on 2026-12-29; T005 repeats them in an automated test.

### Day theme

| Role | Hex | Usage | Contrast check |
|---|---|---|---|
| Background | `#FBF6EE` | App canvas, warm oat | Ink on background 13.79:1 |
| Surface | `#FFFDF9` | Sheets, inputs, list rows | Ink 14.61:1, muted 6.02:1 |
| Surface muted | `#F3EADC` | Summary strip, quiet sections, empty states | Muted text 5.13:1 |
| Ink / text | `#1F2A24` | Primary text, key numbers | On background 13.79:1 |
| Muted text | `#58655D` | Secondary labels, timestamps | On background 5.68:1, on surface 6.02:1 |
| Accent | `#2E6B57` | Primary actions, active tab, child line on charts, focus | White text 6.26:1; accent on background 5.81:1 |
| On accent | `#FFFFFF` | Text and icons on accent fills | 6.26:1 |
| Border / divider | `#E4D8C6` | Tonal boundaries, input borders | Non-text boundary; pair with shape/label |
| Success | `#2F6B4F` | Saved/synced confirmation icon and label | On surface 6.19:1 |
| Warning | `#8A5A12` | Sync issue, permission needed (never growth judgment) | On surface 5.82:1 |
| Error | `#A63A2E` | Form errors, destructive confirmations | On surface 6.33:1 |
| Info | `#355F7A` | Source and method links, neutral info | On surface 6.73:1 |

### Dark theme (follows system dark)

| Role | Hex | Usage |
|---|---|---|
| Background | `#111512` | App canvas |
| Surface | `#1A211C` | Sheets, inputs, list rows |
| Surface raised | `#232C25` | Nested controls, steppers |
| Ink / text | `#F2EADF` | Primary text, 13.78:1 on surface |
| Muted text | `#A9B3AB` | Secondary labels, 7.61:1 on surface |
| Accent | `#8FC7AD` | Primary actions, active states, chart child line |
| On accent | `#0F1A15` | Text and icons on accent fills, 9.28:1 |
| Border / divider | `#334039` | Boundaries |
| Semantic | success `#7FC8A0`, warning `#E0B36A`, error `#F0A197`, info `#9BC4DD` | Icons and text on surface, each at or above 7:1 with dark surfaces |

### Night mode (3 AM, explicit toggle)

Night mode is darker and lower-glare than dark mode, with larger controls. It is not a tinted filter; it has its own spacing and control sizes.

| Role | Hex | Usage |
|---|---|---|
| Background | `#0C0E0C` | Low-glare near-black canvas |
| Surface | `#141814` | Sheets and rows; avoid pure black and pure white |
| Surface raised | `#1C221D` | Timer controls, steppers |
| Ink / text | `#E9E2D8` | Warm off-white text, 13.96:1 on surface |
| Muted text | `#9BA59D` | Secondary labels, 7.06:1 on surface |
| Accent | `#8ABFA6` | Primary action fill and active timer accents |
| On accent | `#0B130F` | Text and icons on accent fills, 9.05:1 |
| Border / divider | `#2A342D` | Boundaries |
| Semantic | danger `#E08A7E`, warning `#D9B175`, success `#86C2A0` | 6.9:1 or better on surface |

Night-mode rules:
- Primary log buttons are at least 64 pt tall, full-width in a two-column grid or a bottom dock, with at least 16 pt gap and 20 pt horizontal margin.
- Show the latest summary, active timers, and all log actions. Hide secondary cards, charts, milestone prompts, and promotional/empty-state illustrations.
- No bright photos on the Today screen in night mode; milestone photos are only shown after an explicit tap in the Momen tab.
- No blue-heavy hues; no pure white surfaces; glow is forbidden.

## Typography

- **Display / headlines**: Fraunces (variable, soft serif, optical size). Chosen for an editorial baby-book warmth that separates Kindawn from clinical tracker apps. Use Semibold (600) for screen titles and milestone celebration headings, Medium (500) for card titles. Bundle weight files under `assets/fonts/` with OFL license. Do not use it for body text or dense controls.
- **Body / UI**: Plus Jakarta Sans. Chosen for friendly, open letterforms and strong legibility at small sizes, with the added relevance of being designed in Indonesia. Weights: 400 body, 500 labels, 600 buttons and emphasis, 700 for key numbers if needed. Body text minimum 16 pt; secondary labels 13-14 pt; never below 12 pt.
- **Numeric / data**: Plus Jakarta Sans with tabular numerals (`fontVariant: ['tabular-nums']`) for timers, volumes, weights, percentiles, and dates. No monospace display font; clinical monospace clashes with the warm identity.
- **Type scale**: 34/40 (display), 28/34 (screen title), 22/28 (section), 17/24 (card title), 16/24 (body), 14/20 (label), 13/18 (caption), 12/16 (micro, only for unit suffixes and chart ticks). Allow system dynamic type scaling up to 200%; line heights and containers must not clip. Chart labels move to a legend when text is enlarged.
- **Remote fonts**: banned. Fonts are bundled and loaded once at app start; splash screen waits for them.

## Layout & Rhythm

- **Spacing scale**: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Base unit 4 pt. Use 20 pt horizontal page margin on phones (16 pt at 320 pt width), 24 pt on tablets.
- **Container / grid**:
  - Compact (<600 dp): single column; bottom tab bar with 4 destinations (Hari Ini, Tumbuh, Momen, Lainnya). Quick log actions sit in the thumb zone near the bottom, not in the top-right corner.
  - Medium (600-1023 dp): single column capped at 720 pt centered, or two-pane for timeline + detail when both panes have real content.
  - Expanded (>=1024 dp): navigation rail on the left and split view (Today summary or list on the left, detail/quick log on the right). Never stretch phone cards across 1000 pt.
- **Section rhythm**: RHYTHM 2. Screens alternate one anchor block (summary, chart, or checklist header) with quieter list sections. Use whitespace and tonal surface changes rather than stacked cards. One container level per item: avoid card inside card inside card.
- **Radius**: cards and list groups 20 pt; sheets 28 pt top corners; primary buttons 16 pt; inputs 14 pt; small chips 12 pt. Not every element is a pill; status chips are pills only when they represent a state (for example "Offline" or "Usia terkoreksi").
- **Shadow / material**: flat tonal layering in both themes. Shadows only on modal sheets and the floating undo snackbar to signal elevation. One-pixel borders in day mode, tonal surface steps in dark and night modes. No glassmorphism, no glow, no blurred navigation bars.
- **Tap targets**: minimum 44x44 pt iOS / 48x48 dp Android; primary actions 56 pt tall in day/dark, 64 pt in night mode. Destructive actions are never adjacent to primary actions without spacing and distinct labels.
- **Density**: Today shows at most 6 rows before scrolling; summaries are one line per category with an icon and a time ("Susu terakhir 2 jam lalu"). Timelines group by day with a quiet date label.
- **Safe areas and one-handed use**: primary actions and sheets are reachable in the bottom 60% of the screen; top bar holds only child switcher and night-mode toggle. Respect notch, home indicator, and Android gesture areas.

## Identity Motifs

- **Primary motif: "Garis Tumbuh"** (growth line). A single continuous hand-drawn stroke that rises in gentle steps and ends in two small leaves. It is used in:
  - the empty-state illustration on Today and Firsts, drawing upward with a soft rounded stroke;
  - the timeline connector between milestones and the child's line on growth charts (accent color);
  - the milestone check moment: the line grows by one small segment with a leaf, no confetti;
  - a compact mark next to the "Sumber & metode" header.
- **Where it is not used**: not as a background pattern across every card, not behind body text, not as a loading spinner, not as a substitute for chart axes or data labels.
- **Icons**: Phosphor icons (regular weight for default, bold for active) chosen for rounded terminals and a friendly weight range. Each care action always pairs icon + visible label; icons never stand alone without an accessible name. A custom icon family for nursing, bottle, pumping, and diaper is an open decision; until approved, Phosphor icons with labels are the honest placeholder.
- **No stock baby photos, no AI-generated illustrations of children, no invented avatars.** User photos appear only as the family's own content in milestones, never as decoration.
- **Wordmark**: "Kindawn" set in Fraunces Semibold as the placeholder wordmark; not an approved logo.

## Motion

- **MOTION dial**: 1 (minimal). Motion explains what just changed; it never decorates.
- **Press feedback**: 120 ms scale to 0.98 or tonal darken on Pressable; haptic light impact on successful log or milestone check (respect system haptics setting).
- **Sheet present / dismiss**: 220 ms ease-out slide + backdrop fade; 180 ms dismiss. No spring bounce.
- **Undo snackbar**: 180 ms slide-up, stays at least 5 seconds, pauses auto-dismiss while focused or hovered and for screen-reader announcements.
- **Milestone check**: one 260 ms growth-line segment draw, then a static filled leaf. No confetti, no bouncing.
- **Timers**: the elapsed time updates every second; a subtle breathing dot on active timers loops at 2.4 s and stops under reduced motion.
- **Chart**: data points and line fade in over 200 ms on first render only; no animated path drawing that delays reading.
- **Reduced motion**: `AccessibilityInfo.isReduceMotionEnabled` (and the equivalent React Native hook) replaces slides/scales with a 100 ms crossfade or instant state change and stops looping indicators.
- **Forbidden**: parallax, floating blobs, shimmering gradients, looping decorative motion, confetti, elastic bouncing, animated numbers that delay the final value.

## Dial Settings

Dial: `ENERGY 1 / RHYTHM 2 / MOTION 1`

- `ENERGY 1`: calm, quiet hierarchy. One clear focal point per screen (latest summary on Today, the chart on Tumbuh, the recommended checklist on Momen, the big log actions in night mode).
- `RHYTHM 2`: mostly predictable sections with a few content-driven breaks (a large timer, a chart, a milestone line) rather than uniform cards everywhere.
- `MOTION 1`: press feedback and short state transitions only.

## Explicit Avoids (anti-slop notes)

- No em dash character in UI copy, notification copy, or store copy. Use commas, periods, colons, or parentheses.
- No generic AI buzzwords ("seamless", "powerful", "effortless", "revolutionary", "next-generation", "unlock", "elevate") in product or store copy. Say what the app does.
- No fabricated testimonials, user counts, ratings, certifications, security claims, or medical endorsements. No "trusted by" logos.
- No fake data in empty states, no skeleton-only marketing screenshots, no ghost links in navigation.
- No gradient buttons, neon accents, purple/blue glows, bento grids, or decorative arrow icons on every button.
- No diagnostic wording or color coding on any growth, milestone, or milk guidance surface. Growth curves use one accent line for the child and neutral labeled curves for reference; no red/amber/green zones.
- No gamification: no streaks, badges for logging frequency, rankings, or comparisons between children.
- No shaming copy ("Anda lupa memberi susu", "Bayi Anda kurang"). Use factual summaries and neutral next actions ("Belum ada catatan menyusui hari ini").
- No cluttered top bars, settings icons on primary screens, or actions only reachable in the top-right corner.
- No pill shape for every button, input, and card; no shadow on every card; no nested boxes.
- No pure white on pure black in night mode; no low-contrast warm grey on warm cream.
- No final assets presented as final without owner approval. Placeholder wordmark and system icons are labeled as such in design work.

## Ad Surface Design (v1.0)

Kindawn is ad-funded from v1.0. Ads are a guest in a small, clearly marked container; they never become part of the app's visual voice. Binding placement rules are in `specs/001-kindawn-mvp/contracts/ads-and-monetization.md`.

- **Today banner**: placed at the very end of the scrollable Today content, after the timeline, in day and dark themes only. It sits in a surface container with a 1 pt border, 16 pt inner padding, 20 pt radius, and a small muted "Iklan" label above the creative. It is not sticky, not above the tab bar, and never in the quick-action dock. It never appears in night mode.
- **More native card**: one card inside a separated "Untuk Orang Tua" section on the More tab, with the label "Iklan", a short line ("Iklan membantu Kindawn tetap gratis"), and a link "Tentang iklan & privasi". The card uses the same surface/border/radius as app list groups, so it reads as a clearly labeled sponsored block, not app content.
- **Label**: the app renders "Iklan" in muted text at the top-left of the ad container; it is never overlaid on the creative and is never replaced by a tiny network badge.
- **No-fill / offline / consent denied**: the container and label disappear, height collapses, and no placeholder or error is shown. No layout shift for controls above or below.
- **Formats**: no interstitials, app-open ads, rewarded video, pop-ups, expanding overlays, autoplay sound/video, or flashing creatives. The native card is a single static unit; the banner never scrolls with sticky behavior.
- **Night mode**: zero ad components. Switching from day to night unmounts the ad in the same render. No reserved ad space remains on screen.
- **Copy**: "Iklan" (not "Sponsor" or "Rekomendasi"), and the explanation uses plain language: ads keep the core app free, child data is not used for ads, premium ad-free is planned later. Do not promise "no tracking" because Google AdMob processes device and ad data under its own policy; say what Kindawn itself does and link to the privacy policy.
- **No fake premium**: until Kindawn Plus exists, there is no "Hapus iklan" button, price, or waitlist inside the ad slot. The settings page only explains ads and opens privacy choices.

## Content Honesty Rules

- Health copy cites WHO or CDC with version dates on the surface where the number appears.
- Growth copy never says "normal", "abnormal", "ideal", "delayed", "stunting", "underweight", "obese", or "risk".
- Milestone copy says most children (75% or more) do these things by an age and that the checklist is not a developmental screening tool.
- Milk guidance shows the CDC source date and never labels milk "safe" or "unsafe" automatically.
- Every screen has honest empty, loading, error, offline, and sync-failure states. If something is unavailable, say so plainly.
- Store screenshots show the real app built from this repository, using clearly labeled sample data, not invented UI.

## Screen Direction (planning level)

| Screen | Focal point | Notes |
|---|---|---|
| Today (day) | Latest child summary + quick actions | Warm oat canvas, one summary strip, quiet timeline, quick-action row near thumb zone; end-of-scroll labeled ad banner below the timeline |
| Today (night) | Four large log actions + active timer | Near-black canvas, no secondary cards, no ads, 64 pt controls, latest summary in one line each |
| More | Grouped settings | Data, appearance, ads & privacy, sources, legal; "Untuk Orang Tua" native ad card in its own labeled section |
| Quick-log sheets | Preset buttons and large Save | Bottom sheet, preset chips, stepper, no keyboard path; time chip defaults to "Sekarang"; never contains ads |
| Growth | Child line on WHO curves | Full-width chart on surface, indicator segmented control, neutral position sentence, source line, table below |
| Firsts | Recommended checklist | Corrected-age chip, checklist grouped by domain, not-a-screening footer; timeline via segment toggle |
| Reminders | Next reminder + basis | Plain list; next occurrence and reason line; coverage-short notice; permission state |
| Family | Members + invite action | Honest role labels, invite code shown once in a surface block, revoked state clear |
| More | Grouped settings | Data, appearance, sources, legal; no dead links |

## Open Decisions / Approved Exceptions

1. Brand name "Kindawn" is chosen by the owner as the working brand; trademark, domain, and store-name clearance must complete before public launch. Logo, app icon, and custom care icon family still need owner approval. Until approved, use the "Kindawn" text wordmark and Phosphor icons with labels.
2. Fraunces and Plus Jakarta Sans must have their OFL license files added in T005; if bundle size is a problem, subset the fonts at build time rather than dropping to system defaults silently.
3. Night-mode density and exact control heights must be validated on a 320 pt phone and with 200% text in T038/T096. Values here are the starting target.
4. No illustrations beyond the "Garis Tumbuh" line motif in v1. Extra decorative illustrations are out unless the owner approves them.
5. Dark theme and night mode are separate themes: dark follows system appearance with standard spacing; night mode is explicitly toggled for 3 AM use with enlarged controls.
6. Ad container visuals (label placement, spacing, native card layout) must be tested with real AdMob test creatives on iOS and Android in T095; adjust only container spacing and label treatment, never placement rules, without updating the contract.
7. Premium naming ("Kindawn Plus") and any premium visual markers are pending the premium spec. No premium upsell UI is designed or built in v1.0.
8. Future social-style sharing (parent-managed profiles, selected moments, circles) will extend this design language but is not part of v1.0; it needs its own design direction and moderation UX before implementation.
