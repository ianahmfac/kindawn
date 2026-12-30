# Maestro E2E flows

Critical user journeys are added here as their story is implemented:

- `us1_offline_daily_care.yaml` (T039)
- `us2_family_flow.yaml` (T050)
- `us8_milk_stash.yaml` (T103)

Run flows with `pnpm test:e2e` against a development or preview build on an iOS simulator and an Android emulator. Push notifications, camera/photo metadata, and ad consent flows need physical-device checks recorded in `docs/verification/`.
