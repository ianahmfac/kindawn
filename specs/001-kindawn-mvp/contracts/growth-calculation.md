# Contract: WHO Growth Calculation and Chart Presentation

**Feature**: `001-kindawn-mvp` | **Canonical fields**: [data-model.md](../data-model.md) sections 2.6 and 2.11

## 1. Purpose and Sources

This contract defines how the app turns `growth_measurements` rows into WHO curve positions. It is health content: changes require source verification, updated provenance, reference tests, and content review.

- Publisher: World Health Organization.
- Standard: WHO Child Growth Standards, children from birth through 60 months; the app uses ages 0 through 36 months only.
- Indicators: weight-for-age, length-for-age, head circumference-for-age.
- Sex-specific datasets: boys and girls selected by `children.sex_for_growth` (`male` or `female`). The field label in the UI is "Jenis kelamin untuk kurva pertumbuhan WHO" with a short explanation that WHO publishes separate charts for boys and girls.
- Source entry point: https://www.who.int/tools/child-growth-standards/standards
- Supporting CDC guidance checked 2026-12-29: WHO standards are recommended from birth to under 24 months; CDC 2000 charts from 2 years in the US. Kindawn uses WHO 0-36 months as a single curve family and explains this in "Sumber & metode".

## 2. Bundled Data Files

No runtime network requests for growth data.

```text
content-sources/who/                  # downloaded official files, checksums, provenance
src/content/who/
  wfa_boys.json                       # weight-for-age, 0-36 months
  wfa_girls.json
  lfa_boys.json                       # length-for-age, 0-36 months
  lfa_girls.json
  hcfa_boys.json                      # head circumference-for-age, 0-36 months
  hcfa_girls.json
  manifest.json                       # provenance, version, checksums, ages, units
```

Each dataset file:

```ts
type WhoLmsRow = {
  ageMonths: number;   // numeric month value as published or derived by the validated method
  l: number;
  m: number;
  s: number;
};

type WhoDataset = {
  indicator: 'wfa' | 'lfa' | 'hcfa';
  sex: 'male' | 'female';
  unit: 'kg' | 'cm';
  minAgeDays: number;
  maxAgeDays: number;
  rows: WhoLmsRow[];
};
```

`manifest.json` records for each source file: publisher, title, edition or publication year, URL, retrievedAt, sha256 of the downloaded source, original age granularity, transformation script version, and reviewer sign-off for the bundled translation of labels. `content-sources/` keeps the unmodified upstream files and a README describing how `src/content/who/` was generated.

## 3. Mandatory Method Validation Before Implementation

WHO publishes monthly LMS tables and separate z-score and percentile outputs. The team MUST NOT assume that a particular interpolation automatically matches WHO's official calculation.

Before merging the growth calculator:

1. Acquire the official WHO tables and any WHO guidance on calculating z-scores for ages in days (including the WHO Child Growth Standards methods report and official software or calculators).
2. Decide and document one of:
   - adopt a published WHO day-level source or method directly, or
   - use the official monthly LMS rows with a documented interpolation, if and only if reference tests meet the tolerance below.
3. Record the chosen method in `src/domain/growth/README.md` and in tests. No undocumented interpolation.
4. Validate against a table of official WHO reference points covering both sexes, all three indicators, early infancy, 12 months, 24 months, and 36 months. Include ages that fall between months if the chosen method supports them.

Default rules:
- Age is computed in whole days between `children.birth_date` and `growth_measurements.measured_on` using UTC calendar dates (no time-of-day component).
- The age-to-row mapping and any interpolation follow the validated method above.
- Do not extrapolate below 0 days or above 36 months.

## 4. Calculation

For a measurement value `X` in the dataset's canonical unit (kg for weight, cm for length and head circumference) and LMS row `(L, M, S)`:

```text
if L != 0: z = ((X / M) ^ L - 1) / (L * S)
if L == 0: z = ln(X / M) / S
percentile = 100 * Phi(z)        # Phi is the standard normal CDF
```

- Convert stored integers to dataset units before calculation: `weight_g / 1000`, `length_mm / 10`, `head_mm / 10`.
- Use double precision for intermediate values. Tests compare against official WHO reference outputs, not against other app code.
- Tolerance: z-score within 0.01 and percentile within 0.1 percentage points of the official WHO reference value at every validation point. If the official source publishes fewer decimals, compare at its precision and document the tolerance. A tighter tolerance is allowed.
- The LMS tables are age-specific. Never interpolate across sexes or indicators.

## 5. Validated Range and Out-of-Range Behavior

A measurement is **in range** only when:

- the measurement date is on or after birth and on or before 36 months of age,
- age maps inside the validated dataset,
- the dataset rows needed for the calculation exist and the chosen method defines the lookup,
- `|z| <= 3` (within the range covered by the WHO tables and this contract).

Otherwise:

- Do not display a percentile number or curve position.
- Display "Di luar rentang grafik" in neutral text, plus the raw measurement and date.
- Do not extrapolate, do not color the value as a warning, and do not recommend a feeding or medical action.
- Keep the measurement editable and visible in the list and table.

## 6. Display Rules

**Curves**: 3rd, 15th, 50th, 85th, and 97th percentile curves for the selected indicator and sex. Curves are computed from the validated LMS method at a smooth sampling interval (for example every 7 days; exact sampling is an implementation detail documented in the README). Use one accent color for the child's point and line; curve labels use text, position, and line style, not color alone.

**Child points**: one point per non-deleted measurement with that indicator, positioned by age on `measured_on` and display value. Measurements on the same date remain separate rows; the chart may connect points in date order and the table lists each entry.

**Position summary** (choose the first matching neutral template; exact Indonesian/English copy lives in locale files and must be reviewed):

| Condition | Neutral summary |
|---|---|
| `percentile < 3` and `|z| <= 3` | "Di bawah garis ke-3" |
| `3 <= percentile <= 97` | "Sekitar persentil {rounded}" plus the two neighboring curve labels when not on a curve |
| `percentile > 97` and `|z| <= 3` | "Di atas garis ke-97" |
| Out of range or `|z| > 3` | "Di luar rentang grafik" |

Round percentile to the nearest whole number for display. Do not show a z-score to families. Do not use words such as "normal", "ideal", "healthy range", "abnormal", "stunting", "underweight", "overweight", "obese", "delayed", "warning", or "risk". Do not color points or bands red, amber, or green.

**Per-screen citation**: every chart and the measurement list show a compact source line, for example "Sumber: WHO Child Growth Standards, Berat badan menurut usia, laki-laki, data 0-36 bulan" with a link to "Sumber & metode". The detail sheet shows the publisher, title, indicator, sex, version, retrieval date, and the statement: "Grafik ini untuk bahan diskusi dengan tenaga kesehatan, bukan diagnosis."

**Corrected age**: not applied to charts in v1. The method page notes that families of preterm infants should discuss which age and chart their provider uses. `children.due_date` is used for milestones only.

**Age 36 months and older**: show the measurement list and a neutral note that the WHO chart in this app covers 0-36 months. Do not draw points beyond 36 months.

## 7. Accessibility

- Provide a text summary of the position for the latest measurement and a table view listing date, age in months and days, raw values in localized units, and neutral position for each point.
- The chart has an accessible label and is not the sole source of any value.
- Screen-reader order: chart title, source, latest position summary, table.
- Curves are identified by labels at the right edge and line style differences (solid, dashed, dotted); no essential information is color-only.
- Support large text by letting labels move to a legend/list instead of overlapping the plot.

## 8. Required Tests

Unit tests (`src/domain/growth/*.test.ts`):

- LMS formula for `L != 0`, `L == 0`, and values above/below median.
- Age calculation across month boundaries, leap day, 0 days, 36 months, and beyond 36 months.
- Reference points from official WHO outputs for both sexes and all indicators; tolerance per section 4.
- Out-of-range ages, future dates, dates before birth, and `|z| > 3` produce the neutral out-of-range result.
- Curve generator produces five monotonic curves and never invents values beyond the dataset.

Content tests:

- Each dataset has provenance, matching checksum, expected row count and age coverage, and allowed sex/indicator labels.
- Copy scan on growth screens and locale files finds none of the forbidden judgment terms as app conclusions.

Component tests:

- Chart renders points, labels, text alternative, and citation.
- Empty, one-point, multiple-point, out-of-range, and >36 months states.
- Position summary never displays a percentile number outside the validated range.

## 9. Change Control

Any update to WHO tables, calculation method, percentile set, or display wording requires:

1. Updated `content-sources/` files and `manifest.json` with retrievedAt and checksum.
2. Passing reference tests against the new official values.
3. Reviewer sign-off recorded in `manifest.json` or the content review log.
4. An entry in the release notes and a data version bump shown in "Sumber & metode".
