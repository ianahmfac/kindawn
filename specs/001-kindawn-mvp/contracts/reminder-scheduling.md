# Contract: Local Reminder Scheduling

**Feature**: `001-kindawn-mvp` | **Canonical fields**: [data-model.md](../data-model.md) sections 2.7-2.10 and 3.3

Reminders are device-local. The planner is a pure TypeScript module (`src/domain/reminders/`) with no React Native or Expo imports, so every rule can be tested with fake clocks and time zones. The notification adapter (`src/services/notifications/`) applies its output.

## 1. Inputs

```ts
type ReminderInput = {
  reminder: LocalReminder;                 // local_reminders row
  createdAt: string;                       // reminder.created_at, ISO UTC
  snoozedUntil: string | null;             // local_reminders.snoozed_until
  latestPumpEnd: string | null;            // latest non-deleted pump session for the child
  latestMilkFeedEnd: string | null;        // latest non-deleted feeding (nursing or bottle) for the child
  now: Date;
  timeZone: string;                        // current IANA zone of the device
  thaw: {                                  // US8 only; null when feature is absent or unavailable
    leadMinutes: number | null;            // local_preferences.thaw_lead_minutes (60-1440)
    hasFrozenItems: boolean;               // at least one non-deleted milk_items row with location='freezer', status='stored'
  } | null;
};
```

Definitions:

- **Anchor for pump interval**: `max` of the qualifying log time and `createdAt` only when no qualifying log exists. Qualifying log time is `pump_sessions.ended_at ?? pump_sessions.started_at` of the latest non-deleted pumping session for the child. If that time is in the future (clock skew), treat it as `now`.
- **Anchor for milk gap**: `feedings.ended_at ?? feedings.started_at` of the latest non-deleted feeding with method `nursing`, `bottle_breast`, or `bottle_formula` for the child. If none exists, use `createdAt`.
- Only the active child's logs are used. Reminders for children who no longer exist or are soft-deleted are ignored and cleaned up.
- Reminders with `enabled = 0` produce no occurrences except an explicit snooze that is still in the future.

## 2. Kind Rules

| Kind | Fields required | First possible occurrence | Next occurrences |
|---|---|---|---|
| `pump_interval` | `interval_minutes` 30-720 | `anchorPump + interval_minutes` | Add `interval_minutes` repeatedly; skip any occurrence `<= now`; if the anchor is far in the past, jump directly to the smallest `anchor + n * interval > now` (n >= 1) |
| `milk_gap` | `gap_minutes` 15-720 | `anchorMilkFeed + gap_minutes` | Same arithmetic progression as pump interval |
| `milk_fixed_times` | `times_local_json` 1-8 `HH:mm` | Next local wall-clock time in the list after `now` | Continue through local times for each following day |
| `medicine` | `times_local_json` 1-8 `HH:mm`, optional `days_of_week_json` | Next allowed weekday and local time after `now` | Following days; if `days_of_week_json` is null, every day; 0 = Sunday through 6 = Saturday in the device timezone |

Fixed-time reminders:
- Interpret `HH:mm` in the device's current IANA time zone, not in UTC.
- On a daylight-saving spring-forward gap (a local time that does not exist), fire at the first valid instant after the gap.
- On a daylight-saving fall-back overlap (a local time that occurs twice), fire once at the first occurrence.
- When the device timezone changes, rebuild and keep the same wall-clock times.
- A fixed-time reminder may have up to 8 times per day. If a time is duplicated in the array, treat it as one occurrence.

Interval and gap reminders:
- Elapsed time is arithmetic on absolute timestamps, so DST changes do not alter the interval.
- Logging a qualifying session with a timestamp later than the current anchor moves the anchor forward; editing or soft-deleting the latest log recomputes from the new latest log or `createdAt`.
- An occurrence exactly equal to `now` is treated as already due and skipped; the next future occurrence is scheduled.

## 3. Thaw Reminder Rule (US8)

When `thaw` is present, `leadMinutes` is not null, and `hasFrozenItems` is true:

1. Compute milk-feeding occurrences from active `milk_fixed_times` and `milk_gap` reminders (ignore `pump_interval` and `medicine`).
2. For each milk-feeding occurrence `T` where `T - leadMinutes > now`, create one thaw candidate at `T - leadMinutes` for that child, deduplicated by fire time.
3. If two milk reminders produce the same fire time, keep one thaw notification.
4. If there are no milk-feeding reminders, no thaw candidate is generated; the UI explains that thaw reminders follow the milk schedule.
5. Thaw candidate copy: "Siapkan ASI untuk sesi berikutnya. Pindahkan satu botol dari freezer ke kulkas." No child name or volume is required in the notification body; deep link opens the stash.

## 4. Queue Algorithm

```text
planReminders(inputs, cap = 60, horizonDays = 60) -> ReminderPlan
```

1. For each enabled reminder (and any future snooze), generate up to `cap` candidate occurrences with fire time in `(now, now + horizonDays]`.
2. Merge all candidates, add thaw candidates from section 3, and sort ascending by `(fireAt, kind priority, reminderId, occurrenceKey)`.
3. Remove duplicates with the same `(reminderId, kind, fireAt)` and thaw duplicates with the same `(childId, fireAt)`.
4. Take the first `cap` candidates (60).
5. Deduplicate against an already scheduled snooze: if a snooze exists for a reminder at `now + 10 minutes`, suppress a regular occurrence at the exact same fire time.
6. Return `occurrences`, `droppedCount`, `lastScheduledAt`, and `coverageShort = occurrences.length === cap && lastScheduledAt < now + 7 days`. A snooze is generated by setting `snoozed_until = now + 10 minutes`; the next plan includes it as a single candidate at that time, and it is cleared after it fires or is replaced by a new snooze.

Properties:
- The returned list is deterministic for the same inputs and clock.
- Never more than 60 notifications. This keeps a safety margin under the observed iOS pending-notification limit of about 64. Recheck at implementation time; if the platform reports a lower limit, lower the cap.
- All notifications are one-off date triggers, never repeating triggers, so changes to anchors or time zones take effect at the next rebuild.
- Horizon: 60 days is enough to find the nearest 60 occurrences for realistic schedules; tests cover 1-minute-like maximum frequency (bounded by minimum interval 15 minutes) and ensure the 60 nearest are still selected.

## 5. Rebuild Triggers and Lifecycle

Rebuild is serialized and debounced (about 250 ms) in the notification adapter:

| Trigger | Required |
|---|---|
| App cold start after local database is ready | Yes |
| App returns to foreground | Yes |
| Local reminder created, edited, paused, resumed, deleted | Yes |
| Synced feeding or pumping row inserted, updated, or soft-deleted for a child with active reminders | Yes (PowerSync query subscription) |
| `milk_items` change when US8 thaw reminders are active | Yes |
| Notification permission becomes granted | Yes |
| Device local day changes while app is open, or timezone changes | Yes |
| Background refresh (`expo-background-task`, periodic, best effort) | Optional refill; when it runs, rebuild |
| Sign-out, membership removal, space wipe | Yes: cancel all scheduled notifications and clear local reminders |

Rebuild procedure:
1. Cancel all scheduled notifications owned by the app (all local notifications in v1 belong to reminders).
2. Schedule the returned occurrences as one-off local notifications with `data: { reminderId, childId, kind, fireAt, deepLink }`.
3. Persist `coverageShort` and `lastScheduledAt` in memory or local preferences for the reminder screen.
4. If scheduling fails partway, log a scrubbed diagnostic, keep the reminder definitions, and show "Pengingat belum terjadwal ulang" with a retry action; never show a false "aktif" status.

Correctness must not depend on the background task: the scheduled window must cover at least one week whenever enough future occurrences exist, so a parent who does not open the app for a week still receives reminders if they were scheduled.

## 6. Notification Content and Actions

- Android channel: one channel `reminders` with default importance, no custom sound. Do not request exact-alarm permission; delivery may be slightly delayed by OS battery management, and the UI copy uses "pengingat" rather than "alarm tepat waktu".
- Notification title/body (localized):
  - `pump_interval`: "Waktunya memompa" / "Sudah {interval} sejak sesi terakhir."
  - `milk_gap` and `milk_fixed_times`: "Waktunya memberi susu" / "Jadwal susu berikutnya."
  - `medicine`: title from `title` / "Pengingat obat atau vitamin." No dose text is generated.
  - `thaw`: section 3 copy.
- Actions: "Tunda 10 menit" on all kinds; "Catat" on pump and milk kinds (opens the matching quick-log sheet); "Tandai selesai" on medicine (dismisses this occurrence; no dose is recorded).
- Deep links: `kindawn://child/{childId}/log/{pump|bottle|...}?reminderId=...`; tapping opens the relevant child and sheet. If the child is no longer accessible, open the Today screen with a neutral message.
- Actions are handled by a background notification response task registered with `expo-notifications` and `expo-task-manager`. They must be verified on physical iOS and Android devices. If an OS cannot run the task before the next rebuild, the action is applied at the next app open and a note is recorded in the verification log.
- Notifications must not contain child names, volumes, medicine doses, or notes. Generic copy keeps lock-screen data minimal.

## 7. Permission Flow

1. Do not request notification permission on first launch, during onboarding, or on app open.
2. When the user saves their first enabled reminder, show an in-app explanation screen before the system prompt: what will be sent, that it is stored on this device, and that permission is needed.
3. Call `requestPermissionsAsync` only after the user confirms the explanation.
4. If denied or provisional/restricted, save the reminder, show its state as "Izin notifikasi belum aktif", and offer a button that opens system settings. Re-check permission on every foreground.
5. On Android 13+, create the `reminders` notification channel before requesting permission.

## 8. Required Tests

Unit tests (fake clock, no device):

- Pump interval with no log uses `createdAt`; with log uses end time; with log lacking end uses start time; skips missed occurrences and computes the exact next occurrence; logging a new pump shifts it.
- Milk gap uses the latest feeding across methods and caregivers' synced logs; soft-delete or editing the latest feed recomputes; no feeds uses `createdAt`.
- Fixed times across midnight, sorted unordered times, duplicate times, `days_of_week`, DST spring-forward and fall-back in a DST zone (for example `Europe/Berlin`), and timezone change (`Asia/Jakarta` to `Asia/Tokyo`).
- Snooze at `now + 10 minutes` suppresses a regular occurrence at the same moment; snooze clears after firing.
- Global sort across mixed kinds; 60-cap keeps nearest; coverageShort true when fewer than 7 days fit; more than 60 per day is truncated deterministically.
- Thaw candidates computed from fixed and gap milk reminders, deduplicated, disabled when no frozen items or lead time null.
- Determinism: same inputs and clock give identical plan.

Adapter and device tests:

- Permission not requested until the explanation is confirmed.
- Denied permission stores the reminder and shows guidance.
- Notification fires with network disabled after app kill on physical iOS and Android.
- Snooze action fires 10 minutes later; deep link opens the right child and sheet; "Tandai selesai" dismisses only the current medicine occurrence.
- Rebuild after log change, app foreground, timezone change, membership removal.
- `getAllScheduledNotificationsAsync()` never returns more than 60 requests after a rebuild.

## 9. Explicit Non-Goals

- Remote push notifications.
- Server-side reminder storage or cross-device reminder sync.
- Medicine dose calculation, interaction checks, or refill reminders.
- Exact-time alarm guarantees across OS battery savers.
