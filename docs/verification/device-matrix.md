# Device, Theme, and Accessibility Verification Matrix

Used for every story checkpoint and release regression. Record date, build number, OS version, device model, tester, and evidence path for each row. Never claim a device, visual, accessibility, or performance result without a matching entry here or in the story verification note.

## 1. Reference Devices

| Role | Device | Status |
|---|---|---|
| Reference mid-range Android | Define exact model before T104 (suggested: a 2022-2023 mid-range Samsung or Xiaomi phone with 6 GB RAM) | To select |
| Current iPhone | Physical iPhone on the latest supported iOS | Required before release |
| Older supported iPhone | iPhone or simulator on iOS 15.1+ floor | Required before release |
| Lowest Android | Emulator or device at API 24 | Required before release |
| Current Android | Physical Android device | Required before release |
| Tablet | One iPad and one 600 dp+ Android tablet | Required before release |

## 2. Story Checklists

| Area | Phone portrait | Phone landscape / 320 pt | Tablet 600 dp+ | Day | Dark | Night |
|---|---|---|---|---|---|---|
| Onboarding and sign-in form | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |
| Today summary, timeline, quick actions | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |
| Quick-log sheets and undo | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |
| Active nursing, pumping, and sleep timers | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |
| Reminder list, form, permission states | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |
| Growth chart, table, and measurement sheet | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |
| Milestone checklist, achievement sheet, timeline | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |
| Family, invite, member management, access-ended | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |
| Data controls, export, deletion, legal, sources | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |
| Ad placements and consent surfaces (US7) | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |
| Milk stash and thaw flow (US8, post-launch) | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |

## 3. Accessibility Checks

- [ ] VoiceOver (iOS) and TalkBack (Android) traverse Today, quick-log sheets, timers, reminders, growth chart (text summary + table), milestones, family, and data controls in a logical order.
- [ ] Every interactive control has an accessible name; icon-only controls use labels; state (selected, disabled, checked) is announced.
- [ ] System text size at 200% does not clip or hide primary actions.
- [ ] Text and meaningful boundaries meet WCAG 2.2 AA contrast (token test plus manual check on real screens).
- [ ] Touch targets at least 44x44 pt iOS and 48x48 dp Android; night-mode primary controls at least 64 pt tall.
- [ ] Status is never communicated by color alone.
- [ ] Reduced motion setting removes slides, scales, and looping indicators.
- [ ] One-handed reach check on the largest phone: primary actions sit in the bottom reach zone.
- [ ] Chart has a non-visual alternative and line styles/labels, not color alone.
- [ ] No horizontal overflow or clipped text at 320 pt, large phone, and tablet widths.

## 4. Native Feature Matrix

| Check | iOS physical | Android physical | Evidence |
|---|---|---|---|
| Local notifications: allow, deny, provisional/restricted | [ ] | [ ] | |
| Offline notification delivery after app kill | [ ] | [ ] | |
| Snooze 10 minutes and deep link from notification | [ ] | [ ] | |
| Timezone change and daylight-saving reschedule | [ ] | [ ] | |
| Pending notification count <= 60 | [ ] | [ ] | |
| Photo picker, resize, EXIF/GPS removal, upload offline queue | [ ] | [ ] | |
| Ad consent UMP, test ads, no ads in night mode and restricted surfaces | [ ] | [ ] | |
| Two-device sync, conflict, and revocation drill | [ ] | [ ] | |
| Export share sheet and file archive | [ ] | [ ] | |
| Local wipe after sign-out and membership removal | [ ] | [ ] | |

## 5. Verification Notes Template

```md
# USx verification

Date:
Build:
Tester:
Devices:
Scenario: quickstart.md Scenario X
Result: PASS / FAIL with notes
Automated checks: pnpm verify, pnpm test:db, ...
Not verified: ...
Fixes applied:
Follow-ups:
```
