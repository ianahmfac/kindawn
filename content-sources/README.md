# Content sources

This folder holds the unmodified upstream health content used to build Kindawn's bundled, offline content. Nothing here is fetched at app runtime.

## Families

| Folder | Publisher | Used for | Task |
|---|---|---|---|
| `who/` | World Health Organization | WHO Child Growth Standards LMS tables for weight-for-age, length-for-age, and head circumference-for-age, 0-36 months, by sex | T062 |
| `cdc/milestones/` | CDC "Learn the Signs. Act Early." | Developmental milestone checklists for 2, 4, 6, 9, 12, 15, 18, 24, 30, and 36 months | T071 |
| `cdc/milk-storage/` | CDC "Breast Milk Storage and Preparation" | Milk stash use-by guidance, thaw handling, leftover guidance | T097 |

Each family gets a `manifest.json` in `src/content/<family>/` that conforms to `src/content/provenance.ts`.

## Rules

- Keep upstream files byte-for-byte as downloaded. Never hand-edit a source file.
- Record the canonical URL, publisher, title, version or page date, retrieval date, license note, and SHA-256 of every source file in the manifest.
- Transform upstream files into app data only through a committed script under `scripts/content/`. Record the script path and version in the manifest.
- The manifest validator runs in `pnpm verify` via each content test. Checksums must match the kept files in this folder.
- Health text shown to Indonesian families needs a named human reviewer. Until a reviewer signs off, the manifest keeps `reviewer: null` and the app shows source-language content with a clear label or holds the content from release. Machine translation alone is never marked reviewed.
- Ads are not health content. Never place formula, supplement, or medical advertising in these files or the screens that render them.
- Updating content requires a new manifest, passing content tests, an updated "Sumber & metode" entry, and a release note.

## Current status

No upstream files have been downloaded yet. Content acquisition happens in T062 (WHO growth), T071 (CDC milestones), and T097 (CDC milk storage). As of 2026-12-30 no health-content reviewer is confirmed.
