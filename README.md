# Kindawn

**A quiet companion for the early years.**

Kindawn is a local-first React Native companion for parents raising a child from birth through 36 months. It keeps daily care, pumped milk schedules, growth, developmental firsts, and a milk stash in one shared family space. It works offline, informs without diagnosing, cites WHO and CDC sources, and is free with a small number of clearly labeled, non-personalized ads. A premium ad-free tier is planned for later.

"Kindawn" is a coined English-style name from "kin" and "dawn": a new morning for the family. It is the selected name, pending trademark, domain, and store-name clearance.

## Current Status

Planning is complete for the baseline feature, `specs/001-kindawn-mvp/`. **Phase 1 (Setup, T001-T009) and Phase 2 (Foundational, T010-T028) are implemented**: the Expo SDK 58 app includes Supabase auth/onboarding routes, the tab shell with honest empty states, shared design primitives, Postgres migrations with RLS/RPC/Storage policies, PowerSync sync rules, Drizzle synced and local-only schemas, the sequential uploader, sync lifecycle, and test fixtures. `pnpm verify` passes (32 suites, 161 tests plus sync-config validation) and an iOS bundle export succeeds; see `docs/verification/phase1-setup.md` and `docs/verification/phase2-foundational.md`. Implementation continues at T035 (US1 nursing and pumping timer screens).

The pgTAP files for RLS and `create_space` are written but not executed yet because Docker/Postgres is unavailable on the current machine (`pnpm test:db` will run them once local Supabase can start). No native simulator/device run or EAS build has been performed yet. Notifications, AdMob, photo processing, and billing are not installed yet; they arrive in the phases that need them.

Owner decisions recorded on 2026-12-29:

- **Name**: Kindawn.
- **Platforms**: Android and iOS.
- **Health content reviewer**: none confirmed yet. Unreviewed health copy stays in source language with a clear label or is held from release; finding a reviewer is a launch risk.
- **Monetization**: non-personalized ads fund v1.0; premium ("Kindawn Plus") comes later through a separate spec. Child records are never shared with advertisers.
- **Long-term direction**: parent-controlled social-style sharing (selected moments, circles, reactions) after v1.0 through a separate spec, not a public feed in v1.0.

## Document Map

| Document | What it covers |
|---|---|
| [AGENTS.md](./AGENTS.md) | Operational rules for coding agents: stack, structure, SDD workflow, data/sync/ads/UI/security rules, quality gates |
| [DESIGN.md](./DESIGN.md) | Visual direction, palette, typography, layout, motion, UI references checked on 2026-12-29, ad surface design, anti-slop avoids |
| [docs/TECH_STACK.md](./docs/TECH_STACK.md) | Chosen stack, versions, architecture, alternatives, accounts, constraints |
| [docs/FEATURES_AND_FLOWS.md](./docs/FEATURES_AND_FLOWS.md) | Ringkasan semua fitur yang direncanakan, flow tiap fitur, tahapan rilis, dan urutan pengerjaan |
| [docs/MONETIZATION.md](./docs/MONETIZATION.md) | Ad-funded free tier, approved placements, free vs premium, social-sharing direction, compliance notes |
| [docs/PRODUCT_IDEAS.md](./docs/PRODUCT_IDEAS.md) | Added ideas, gaps in the original brief, owner decisions, post-launch backlog, open questions |
| [.specify/memory/constitution.md](./.specify/memory/constitution.md) | Project principles (v2.0.0, amended for ads, premium direction, and family-controlled sharing) |
| [specs/001-kindawn-mvp/spec.md](./specs/001-kindawn-mvp/spec.md) | Product specification: 8 user stories, 75 requirements, 14 success criteria |
| [specs/001-kindawn-mvp/plan.md](./specs/001-kindawn-mvp/plan.md) | Technical plan, constitution check, structure, delivery phases, risks |
| [specs/001-kindawn-mvp/research.md](./specs/001-kindawn-mvp/research.md) | Decisions, rationale, alternatives, sources checked 2026-12-29 (including D16 ads and D17 premium/social direction) |
| [specs/001-kindawn-mvp/data-model.md](./specs/001-kindawn-mvp/data-model.md) | Canonical tables, fields, constraints, RLS summary, sync rules, local-only tables, ads data boundaries |
| [specs/001-kindawn-mvp/contracts/](./specs/001-kindawn-mvp/contracts/) | Access/sync, growth, reminders, photos, milestones/content, and ads/monetization contracts |
| [specs/001-kindawn-mvp/tasks.md](./specs/001-kindawn-mvp/tasks.md) | 112 dependency-ordered tasks across 11 phases, grouped by user story |
| [specs/001-kindawn-mvp/quickstart.md](./specs/001-kindawn-mvp/quickstart.md) | Target commands, validation scenarios A-H, device and accessibility matrix |
| [specs/001-kindawn-mvp/checklists/requirements.md](./specs/001-kindawn-mvp/checklists/requirements.md) | Spec quality validation result |

## Stack in One Paragraph

Expo SDK 58 (React Native 0.88, React 19.3) with TypeScript strict and Expo Router; PowerSync with OP-SQLite and Drizzle ORM for local-first SQLite and sync; Supabase for Postgres, Auth, private Storage, and Edge Functions; local notifications with `expo-notifications`; non-personalized ads through `react-native-google-mobile-ads` (AdMob + UMP) in two placements only; a small custom token-based design system with bundled Fraunces and Plus Jakarta Sans; WHO and CDC content bundled and versioned. pnpm 12 and Node 26. Full details in [docs/TECH_STACK.md](./docs/TECH_STACK.md).

## Scope at a Glance

| Stage | User stories | Outcome |
|---|---|---|
| First usable increment (MVP) | US1 + US2 (P1) | Offline two-tap daily care with night mode; shared family space with secure invites; still ad-free |
| v1.0 launch scope | US1-US6 + US7 (P1 + P2) | Adds adaptive local reminders, WHO growth charts, CDC milestone firsts with private photos, export/delete, source transparency, and approved non-personalized ads with consent and placement guards |
| Post-launch | US8 (P3), Premium, social-style sharing | Milk stash with CDC guidance and thaw reminders; Kindawn Plus billing and ad-free tier; opt-in parent-controlled sharing, each through a separate spec |

## UI Reference Research

The first `DESIGN.md` draft was written from the brief and design principles without external UI references. On 2026-12-29, three packs from the UIZZE free catalogue were reviewed: Baby Daybook, Huckleberry, and ParentLove. They confirmed the warm-oat, one-accent, editorial direction and sharpened the avoids (no stock baby hero photos, no multicolor shortcut rows, no expert or social-proof claims). Details, links, visible facts, and what not to copy are recorded in `DESIGN.md`. UIZZE's free captures show pack landing pages rather than every in-app flow, so quick-log and night-mode flows still need real user/device testing.

## Monetization at a Glance

- Free tier funded by **non-personalized Google AdMob ads** through `react-native-google-mobile-ads` + UMP. No behavioral targeting, mediation, analytics, or attribution SDKs.
- Two placements only: an end-of-scroll banner on Today in day/dark mode, and a labeled native card in More under "Untuk Orang Tua". Night mode, logging, timers, growth, milestones, reminders, family/invite, onboarding, export/delete, and source pages stay ad-free.
- Ad requests never include child or family data. Unsafe categories (infant formula/breast-milk substitutes, tobacco, alcohol, gambling, dating, weight-loss, medical claims) are blocked.
- **Kindawn Plus** (premium, post-launch) removes ads and adds non-core extras; logging, night mode, export, deletion, sources, and core health data remain free. No billing code or purchase UI in v1.0.

## How This Project Uses SDD (GitHub Spec Kit)

Spec Kit 1.5.1 is initialized for OpenCode. Commands live in `.opencode/commands/`.

```text
/speckit.constitution  -> principles (done: v2.0.0, amended for ads and family-controlled sharing)
/speckit.specify       -> specs/001-kindawn-mvp/spec.md (done, draft for owner review)
/speckit.clarify       -> optional; use when owner answers change scope
/speckit.plan          -> plan.md, research.md, data-model.md, contracts/, quickstart.md (done)
/speckit.tasks         -> tasks.md (done, T001-T112)
/speckit.analyze       -> recommended before implementation
/speckit.implement     -> execute tasks phase by phase
/speckit.converge      -> close gaps after implementation
```

Working rules:
- One feature at a time under `specs/NNN-name/`; `.specify/feature.json` points to the active feature.
- Story checkpoints stop for independent verification before the next priority starts.
- Health content, RLS, sync semantics, ad guards, accessibility, and privacy are release gates, not cleanup tasks.
- Premium billing and social-style sharing are separate specs after v1.0; do not add their code or UI to this feature.

## Next Steps

1. Review `specs/001-kindawn-mvp/spec.md`, `DESIGN.md`, `docs/MONETIZATION.md`, and the remaining open questions in `docs/PRODUCT_IDEAS.md`.
2. Run trademark, domain, and store-name clearance for Kindawn; start recruiting a qualified Indonesian health-content reviewer.
3. Run `/speckit.analyze` to check cross-artifact consistency.
4. Continue `/speckit.implement` at T029: US1 daily care domain tests and offline logging UI.
