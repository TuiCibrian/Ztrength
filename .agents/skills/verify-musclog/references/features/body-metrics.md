---
id: body-metrics
title: Body metrics and measurements
summary: The Measurements screen for weight, body fat and tape measurements with progress photos, plus weigh-ins, mood and steps.
area: body
platforms: [android, ios, web]
status: shipped
keywords: [weight, body fat, measurements, progress photos, weigh-in, history, mood, compare]
gates: [show_daily_mood_prompt]
routes:
  - /app/measurements
sources:
  - app/app/measurements.tsx
  - components/measurements/*.ts*
  - components/modals/AddMeasurementModal.tsx
  - components/modals/ProgressPhotosModal.tsx
  - hooks/useMeasurementForm.ts
  - hooks/useMeasurementHistory.ts
  - hooks/useProgressPhotos.ts
  - utils/measurementForm.ts
  - utils/measurementSeries.ts
  - database/services/ProgressPhotoService.ts
  - database/models/ProgressPhoto.ts
  - utils/personalPhotoFiles.ts
  - components/modals/AddUserMetricEntryModal.tsx
  - components/modals/BodyMetricsHistoryModal.tsx
  - components/modals/DataLogModal.tsx
  - components/modals/dataLogModals.tsx
  - components/cards/HomeMoodPrompt.tsx
  - database/models/UserMetric.ts
  - database/services/UserMetricService.ts
  - hooks/useDailySteps.ts
  - utils/userMetricEntry.ts
  - utils/bodyLimits.ts
  - utils/unitConversion.ts
tests:
  - components/modals/__tests__/AddMeasurementModal.dom.test.tsx
  - utils/__tests__/measurementForm.test.ts
  - utils/__tests__/measurementSeries.test.ts
  - database/services/__tests__/personalPhotos.integration.test.ts
  - database/services/__tests__/UserMetricService.integration.test.ts
  - database/services/__tests__/UserMetricServiceScale.integration.test.ts
  - components/modals/__tests__/AddUserMetricEntryModal.dom.test.tsx
  - components/modals/__tests__/BodyMetricsHistoryModal.skin.dom.test.tsx
  - utils/__tests__/userMetricEntry.test.ts
  - hooks/__tests__/useDailySteps.test.ts
testIds: [measurements-add, measurements-add-photo, measurements-see-all-photos, measurements-range, measurements-load-more, measurement-save, measurement-date, measurement-photo-add, progress-photos-compare, photo-compare]
tables: [user_metrics, user_metrics_notes, progress_photos]
settings: [show_daily_mood_prompt, show_home_steps]
related: [profile, progress-analytics, devices-bluetooth, health-integrations, home, data-management, app-lock]
runtime: []
---

# Body metrics and measurements

## Overview

Where a person records how their body changes: weight, body fat and tape measurements, with optional progress photos, a chart and a day-by-day history. Mood and daily steps are metric rows too. Weight and body fat are encrypted at rest; type, date and timezone are plaintext.

## Availability

- Platforms: Android, iOS and web. Health sync is native only.
- Units are stored in metric and shown in the account's units.
- The Measurements screen and its modals sit behind the `progress` lock.
- The mood prompt follows `show_daily_mood_prompt`; the Home steps stat follows `show_home_steps`.

## Sub-features

- `measurements`: weight, body fat, chest, waist, hips, arms, thighs, calves, neck and shoulders, one chip each.
- `chart`: the chosen type over 3 months, 1 year (default) or All.
- `history`: one row per day, "Edit" or "Delete"; a camera icon opens that day's photos.
- `progress-photos`: the three latest on the screen, "See all" by month, "Compare" two, full-screen viewer with date and delete (no share).
- `add-weigh-in`: the older add sheet (Weight, Body fat, Height), used by the Weekly Review.
- `mood` and `daily-steps`: Home mood prompt; steps from the health sync.

## User navigation

- Profile → the body figures, or Profile → Dashboard → "Measurements". Route `/app/measurements`; `?add=1` opens "New measurement".
- The header + (`measurements-add`) adds; the photo tile (`measurements-add-photo`) opens the same form.
- Weekly Review → "Log weight for {{date}}". Home → mood prompt; Home steps stat → history of `daily_steps`.

## User journeys

1. Add measurements. + → pick the date (today or earlier) → fill only what you want → optional "Progress photo" (Camera or Gallery) → "Save". An existing entry of that type on that day is updated.
2. Edit a day. History row → "Edit"; its photo can be replaced or removed.
3. Delete a day. History row → "Delete" → confirm "Delete measurement": every value of that day for that row goes.
4. Compare. "See all" → "Compare" → choose two photos.
5. Delete a photo. Viewer → delete → "This photo will be deleted. This cannot be undone."
6. Empty. "No data for this measurement yet." with an add button; one value shows "Log a second value to see the trend."; an empty range shows "No data in this period.".
7. Mood and steps. Answer "How do you feel today?"; tap the Home steps stat for its history.

## Programmatic interaction

- Route `/app/measurements`. `testID`s in the frontmatter, plus `measurement-pill-<type>`, `measurement-field-<type>`, `measurement-row-<id>`, `measurement-photos-<id>`, `progress-photo-<id>`.
- Weight and body fat are ciphertext in `user_metrics.value`; read them through the app.

## Verification

- Saving adds or updates one live `user_metrics` row per filled field; a photo adds a `progress_photos` row and a file.
- Deleting sets `deleted_at`; deleting a photo also erases its file at once.
- Profile's body figures follow the latest values after a reload.
- With a `progress` lock the screen shows the locked state.
- Imperial mode stores kilograms and centimetres.

## Implementation references

- Screen: `app/app/measurements.tsx`, `components/measurements/`.
- Form and photos: `components/modals/AddMeasurementModal.tsx`, `ProgressPhotosModal.tsx`, `hooks/useMeasurementForm.ts`, `utils/measurementForm.ts` (limits from `data/rules/nutrition.json` `bodyLimits`).
- Data: `database/services/UserMetricService.ts`, `database/services/ProgressPhotoService.ts`, `utils/personalPhotoFiles.ts`.
- Older sheets: `components/modals/AddUserMetricEntryModal.tsx`, `DataLogModal.tsx`, `dataLogModals.tsx`.

## Gotchas

- Intended: body photos stay in the app's private storage, are never sent to AI and only the manual export includes them.
- Intended: `user_metrics.date` is a calendar day; only health and scale entries show a time.
- Intended: height is not a measurement here; change it in Edit profile.
- Observed: `BodyMetricsHistoryModal` (with its BMI and FFMI chart) is now imported only by the test fixture.

## Verification status

- Source: read for the screen, form, photos, service and Home mood and steps.
- Tests: dom test for the measurement form, unit tests for form and series, integration tests for metrics and photos.
- Runtime: not exercised.
