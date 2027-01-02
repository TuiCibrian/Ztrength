---
id: health
title: Health readings
summary: Record and review blood pressure, glucose and resting pulse, manually or from Health Connect, without interpreting them.
area: body
platforms: [android, ios, web]
status: shipped
keywords: [health, blood pressure, glucose, resting pulse, health connect readings, glucose units]
routes:
  - /app/health
sources:
  - app/app/health.tsx
  - components/health/
  - services/healthReadings*.ts
  - services/healthReadingPermissions.ts
  - utils/healthReadings.ts
  - utils/rules/health.ts
  - data/rules/health.json
  - database/models/HealthReading.ts
  - database/services/HealthReadingService.ts
  - database/healthReadingCrypto.ts
tests:
  - components/health/__tests__/
  - services/__tests__/healthReadings.test.ts
  - services/__tests__/healthReadingPermissions.test.ts
  - services/__tests__/healthReadingPlatformStubs.test.ts
  - database/__tests__/healthReadingsSyncV13.test.ts
  - utils/__tests__/healthReadings.test.ts
  - utils/__tests__/healthReadingIsolation.test.ts
  - utils/rules/__tests__/health.test.ts
testIds: [health-add, health-settings-open, health-pressure-latest, health-pressure-average, health-glucose-latest, health-resting_pulse-latest, health-disclaimer, health-save, health-history-chart, health-history-list, health-header, health-scroll, health-screen, health-settings, health-card-blood_pressure, health-input-systolic, health-input-diastolic, health-input-value, health-date-row, health-time-row, health-history-edit, health-history-delete, health-pressure-chart]
settings: [glucose_unit, read_health_blood_pressure, read_health_glucose, read_health_resting_pulse]
tables: [health_readings]
related: [profile, health-integrations, body-metrics, data-management, app-lock]
runtime: []
---

# Health readings

## Overview

The Health screen, opened from Profile, keeps three kinds of reading in one place: blood pressure, glucose and resting pulse. A person records a reading by hand or after opting in to read it from Health Connect, sees the latest value and a small chart, and can open a kind's history to edit or delete readings. The app stores numbers and shows them without interpreting them: there are no status colours, ranges, trend arrows, warnings or advice.

## Availability

- Platforms: Android, iOS and web for manual readings. Health Connect reading is Android only: `isHealthReadingSupported()` is true in `services/healthReadings.ts` and false in its `.ios.ts` and `.web.ts` siblings, where the permission request returns false and reads return no records; `HealthSettingsModal` hides the whole Health Connect section there.
- App lock: the screen sits behind the `progress` lock (`ScreenHeader lockArea="progress"` and `AreaLockGate area="progress"`).
- Settings: `glucose_unit` (`mgdl` default or `mmoll`) is in Health → settings, and the three per-kind read switches (`read_health_blood_pressure`, `read_health_glucose`, `read_health_resting_pulse`) are off by default. Turning a kind on asks only that kind's permission. No subscription and no AI provider are involved.

## Sub-features

- `pressure-card`: Blood pressure card with the latest systolic/diastolic (`health-pressure-latest`), the rounded average of the latest 7 readings beside the title (`health-pressure-average`), the local time and unit, and a chart of the latest 7 (`cardChartPoints` in `data/rules/health.json`). Tapping a card with a reading opens its history.
- `glucose-card`: Glucose value in the chosen unit (`health-glucose-latest`), its moment (Fasting, Before eating, After eating, Other) and time. Values are stored in mg/dl; mmol/l uses `glucoseMgdlPerMmol` (18.0156) and is display/input only.
- `pulse-card`: Resting pulse in bpm (`health-resting_pulse-latest`); a Health Connect reading shows "From the watch, today" (or the recorded day), a manual one shows its time.
- `reading-editor`: "Add reading" opens a full-screen form with "What did you measure?", the fields for the chosen kind (Systolic/Diastolic, Glucose with moment, or Resting pulse), Date, Time and an optional Note capped at `noteMaxLength` (300). Missing or non-numeric values show "Enter a number."; values outside the plausible limits in `data/rules/health.json` only open "Check the numbers" ("Review" / "Save anyway") and still save. Closing after a change asks to discard.
- `history`: Tapping a card with a reading opens a full-screen history with a chart of the latest 30 readings (`historyChartPoints`) and the rows newest first; each row opens a menu with "Edit reading" and "Delete reading". Delete removes the row at once with Undo ("Reading deleted"); a failed action shows its error. Empty, loading and error-with-retry states exist.
- `settings`: "Health settings" holds the glucose unit control and, where supported, the Health Connect switches and their hint ("Off until you turn each kind on. Permission is asked only then.").
- `timezone`: cards, history rows, chart labels, the editor and Settings → Data display, edit and group readings by the reading's stored `timezone` wall-clock day and time. Changing date or time in the editor interprets it in that stored timezone.

## User navigation

- Profile → Dashboard → "Health" opens `/app/health`.
- Header: title "Health", the settings icon ("Health settings") and the plus icon ("Add reading"). The fixed footer always shows the disclaimer: "Ztrength stores the numbers and does not interpret them. Ask your doctor."
- Reading card → history; row menu → "Edit reading" / "Delete reading". Back or close leaves the history or the form.
- Visible names come from `healthConnect.json` under `health.*`: "Health", "Add reading", "Edit reading", "Blood pressure", "Glucose", "Resting pulse", "Fasting", "Before eating", "After eating", "Other", "No readings yet", "Could not load your readings", "Health settings", "Glucose units", "Health Connect".

## User journeys

1. Add a manual reading. Health → "Add reading" → pick the kind → enter the numbers → optionally change Date/Time or add a Note → "Save". The card shows the new latest value and the history chart gains the point.
2. Check a suspicious number. Enter a value outside the plausible range → "Save" shows "Check the numbers" → "Save anyway" saves it; missing or non-numeric input only shows "Enter a number." under the field.
3. Edit without touching numbers. History → row menu → "Edit reading" → change only the note or moment → "Save": the stored systolic/diastolic/value keeps its exact stored number (glucose in mmol/l is not re-rounded) and the stored instant and timezone stay when date and time were untouched.
4. Delete a reading. History → row menu → "Delete reading": the row disappears with a "Reading deleted" snackbar; Undo restores the same reading.
5. Change glucose units. Health settings → "Glucose units" → mg/dl or mmol/l: the card, history, chart ticks and editor show the new unit while canonical storage stays mg/dl.
6. Read from Health Connect (Android). Health settings → turn on a kind under "Health Connect" → grant that kind's permission only → readings import on save/focus; turning it off stops reading that kind. On iOS and web the section is absent.
7. Empty or failed. With no readings every card says "No readings yet" and the footer is still visible; a failed load shows "Could not load your readings" with a retry action.

## Programmatic interaction

- Route: `/app/health`, registered in the layout-audit map (`tests/layoutAudit/routes.ts`).
- Stable test ids: `health-header`, `health-scroll`, `health-screen`, `health-add`, `health-settings-open`, `health-settings`, `health-disclaimer`, `health-card-blood_pressure`, `health-card-glucose`, `health-card-resting_pulse`, `health-pressure-latest`, `health-pressure-average`, `health-pressure-chart`, `health-glucose-latest`, `health-resting_pulse-latest`, `health-history-chart`, `health-history-list`, `health-history-edit`, `health-history-delete`, `health-save`, `health-input-systolic`, `health-input-diastolic`, `health-input-value`, `health-date-row`, `health-time-row`; per-row ids `health-history-<kind>` and `health-history-row-<id>`. Settings switches have no test ids; locate them by visible text from `lang/locales/en-us/healthConnect.json`.
- Required state: live rows in `health_readings`, or an empty database for the empty state. No dedicated fixture exists.

## Verification

- Saving writes one live `health_readings` row with `kind` (`blood_pressure`, `glucose`, `resting_pulse`), `measured_at`, `timezone`, `source` (`manual` or `health`), optional indexed `source_record_id`, encrypted `systolic`/`diastolic`/`value`/`context`/`note`, and timestamps; `HealthReading.getDecrypted()` decrypts. Export decrypts them (`_decrypted: true`), import re-encrypts, and older backups restore with empty tables.
- Reading a card, history and chart shows only the stored values; the disclaimer is a fixed footer outside the loading/error/data switch and is also shown in history.
- Values never leave through the coach, AI prompts, year in review, shares or logs: `utils/__tests__/healthReadingIsolation.test.ts` scans the source tree and presentation colours for this.
- Health Connect: each kind reads only after its own switch is on and its permission requested on enable; repeated source ids are skipped, including soft-deleted rows, so deleted records never return; undo restores the same row. The sync is single-flight and reads the 30-day lookback (`healthConnectLookbackDays`) in pages of up to 100.
- Time: an untouched date/time keeps the stored instant and timezone; an edited one is interpreted in the stored timezone; chart weekday labels use capital initials and label each local day once even with several readings.
- Automated coverage: `HealthScreen.dom.test.tsx`, `HealthReadingModal.dom.test.tsx`, `HealthHistoryModal.dom.test.tsx`, `HealthLineChart.dom.test.tsx`, `utils/__tests__/healthReadings.test.ts`, `healthReadingIsolation.test.ts`, `utils/rules/__tests__/health.test.ts`, `services/__tests__/healthReadings.test.ts`, `healthReadingPermissions.test.ts`, `healthReadingPlatformStubs.test.ts`, `database/__tests__/healthReadingsSyncV13.test.ts`. Not covered: real Health Connect reads on a device, visual layout and skin themes.

## Implementation references

- Screen and cards: `app/app/health.tsx`, `components/health/HealthScreen.tsx`, `HealthKindCard.tsx`, `HealthLineChart.tsx`.
- Forms and history: `components/health/HealthReadingModal.tsx`, `HealthHistoryModal.tsx`, `HealthSettingsModal.tsx`.
- Data and rules: `database/models/HealthReading.ts`, `database/services/HealthReadingService.ts`, `database/healthReadingCrypto.ts`, `utils/healthReadings.ts`, `utils/rules/health.ts`, `data/rules/health.json`.
- Health Connect: `services/healthReadings.ts` (Android), `services/healthReadings.ios.ts`, `services/healthReadings.web.ts`, `services/healthReadingsSync.ts`, `services/healthReadingPermissions.ts`.
- Profile entry: `components/profile/ProfilePanel.tsx` and `app/app/(tabs)/profile.tsx` (`/app/health`).

## Gotchas

- Intended: no interpretation anywhere: cards and charts use only primary/secondary text and border tokens, with no status colours, ranges, trend arrows or warnings; the disclaimer asks a doctor and is always visible.
- Intended: plausible-limit outliers ask "Check the numbers" / "Save anyway" and still save; missing or non-numeric input is a field error; notes are capped at 300 characters.
- Intended: canonical storage is mmHg, mg/dl and bpm; mmol/l is display/input only. Editing only the note or moment keeps the exact stored value, and editing without changing date/time keeps the stored instant and timezone.
- Intended: Health Connect reading is per-kind opt-in, off by default; enabling asks only that kind's permission, sync never asks, repeated or deleted source records never return, and iOS/web report unsupported and hide the section.
- Intended: values, context and note are encrypted at rest and never sent to AI, the coach, year in review, shares or logs. Settings → Data still edits generic health readings with raw mg/dl fields.
- Intended: the card chart plots the last 7 readings (blood pressure plots systolic) and history the last 30; x labels follow point order, not time spacing; the pressure average is the rounded mean of the latest 7. Chart weekday labels use capital initials and label each local day once; the chart SVG spreads `DECORATIVE_SVG_PROPS`.
- Observed: the history lists newer readings first; `health-history-row-<id>` opens the row menu rather than the editor directly.

## Verification status

- Source: read the Health screen, cards, chart, reading, history and settings modals, the health readings service, stubs, sync, permissions, rules and crypto/model files.
- Tests: unit, integration and DOM tests listed above exist for units, typing-mistake limits, stored-value/timezone preservation, history edit/delete/undo, Health Connect sync and stubs, isolation and chart labels.
- Runtime: not exercised.
