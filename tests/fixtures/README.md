# Test fixtures and harness

Shared test helpers live in this folder. They are Jest-only and never imported by app code.

| File | Purpose |
|---|---|
| `clock.ts` | Deterministic clock (`createTestClock`, `FIXED_NOW`, `testNow`) built on `src/lib/clock.ts`. |
| `factories.ts` | Fixed valid UUIDv7-shaped IDs and row factories for user, profile, space, membership, child, feeding, pump, diaper, sleep, growth measurement, milestone, and milk item. Every factory accepts overrides. |
| `local-db.ts` | Real in-memory SQLite (`node:sqlite`) matching the local-only tables, wrapped as a `LocalSqlExecutor` compatible with PowerSync's `execute`/`getAll` shape. |
| `mock-supabase.ts` | Chainable Supabase write mock for `createSupabaseUploadBackend` tests. Queue responses via `upsertResponses`/`updateResponses` and inspect `state.calls`. |

## Conventions

- UUIDs in tests use version 7 layout so Zod UUID checks and query ordering behave like production rows.
- Timestamps are ISO-8601 UTC strings, for example `2026-12-30T01:00:00.000Z`.
- Tests never use real child or family data. Emails and names are clearly synthetic (`@example.test`).
- For component tests wrap screens in `ThemeProvider`, `SafeAreaProvider`, `ToastProvider`, and the needed feature provider. i18n is initialized to Indonesian in `jest.setup.ts`.
- Local database tests run with `node:sqlite` and need no simulator or native module. PowerSync itself is mocked in unit tests; real initialization is verified on a development build.
