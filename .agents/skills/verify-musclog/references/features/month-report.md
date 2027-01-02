---
id: month-report
title: Monthly report
summary: A month-by-month training recap with totals, comparison with the previous month, trained days, records and a share image, offered on Home from day 1 to 7.
area: body
platforms: [android, ios, web]
status: shipped
keywords: [monthly report, month report, monthly recap, month summary, home offer, records of the month]
gates: [workout app lock scope]
routes:
  - /app/workout/month-report
sources:
  - app/app/workout/month-report.tsx
  - components/stats/MonthReportView.tsx
  - components/stats/MonthReportSummaryCard.tsx
  - components/stats/MonthReportCalendarCard.tsx
  - components/stats/MonthReportRecordsCard.tsx
  - components/stats/MonthReportShareCard.tsx
  - components/stats/MonthReportShareSheet.tsx
  - components/stats/MonthReportHomeCard.tsx
  - components/stats/MonthReportsCard.tsx
  - components/stats/monthReportDisplay.ts
  - components/stats/useTrainingStatsData.ts
  - utils/trainingStats/monthReport.ts
  - utils/trainingStats/periods.ts
  - utils/trainingStats/totals.ts
  - utils/trainingStats/records.ts
  - utils/trainingStats/day.ts
  - database/repositories/TrainingStatsRepository.ts
  - database/repositories/TrainingProfileRepository.ts
  - hooks/useTrainingProfile.ts
  - data/rules/training.json
  - utils/rules/training.ts
tests:
  - utils/trainingStats/__tests__/monthReport.test.ts
  - utils/trainingStats/__tests__/monthReportHelpers.test.ts
  - utils/rules/__tests__/monthReportRules.test.ts
  - constants/__tests__/monthReportSetting.test.ts
  - components/stats/__tests__/monthReportDisplay.test.ts
  - components/stats/__tests__/MonthReportView.dom.test.tsx
  - components/stats/__tests__/MonthReportSummaryCard.dom.test.tsx
  - components/stats/__tests__/MonthReportRecordsCard.dom.test.tsx
  - components/stats/__tests__/MonthReportShareSheet.dom.test.tsx
  - components/stats/__tests__/MonthReportsCard.dom.test.tsx
  - components/stats/__tests__/MonthReportHomeCard.dom.test.tsx
  - components/stats/__tests__/MonthReportHomeCard.data.dom.test.tsx
  - components/stats/__tests__/monthReportHomeMount.test.ts
  - hooks/__tests__/useTrainingProfile.test.ts
  - database/repositories/__tests__/TrainingStatsRepository.integration.test.ts
  - components/home/__tests__/HomeBody.dom.test.tsx
testIds: [month-report-prev, month-report-next, month-report-share, month-report-go-current, month-report-home-card, month-report-home-open, month-report-home-dismiss, month-empty, month-calendar, month-records, month-summary, month-share-card]
settings: [month_report_dismissed_month]
tables: [workout_logs, workout_log_exercises, workout_log_sets, exercises, exercise_muscles, muscles, user_metrics, settings]
related: [statistics, home, profile, workout-history, progress-analytics, year-in-review, app-lock]
runtime: []
---

# Monthly report

## Overview

The Monthly report recaps one calendar month of training: workouts, duration, shown volume, week streak, comparison with the previous month, days trained, records set during the month, and a share image. Each report is derived from stored finished workouts, so no month is saved twice. Totals, trained days, months with workouts and streak count finished strength workouts only; cardio logs are excluded. It is reachable from the Statistics "Monthly reports" card and, from day 1 to 7, from a Home card for the month that just ended.

## Availability

- Platforms: Android, iOS and web. The screen, cards and share sheet have no platform sibling.
- App lock: the route is behind the `workout` lock (`ScreenHeader lockArea="workout"` and `AreaLockGate area="workout"`). The Home card returns nothing while the workout lock is pending or locked, and the route hides the share action while locked.
- Home offer: shown only on local days 1 to 7 (`monthReport.offerLastDay` = 7 in `data/rules/training.json`), only for the previous month, only when that month has a finished workout, and only while `month_report_dismissed_month` is not that `YYYY-MM`. Dismissing writes the setting once and hides the card for that month; there is no notification.
- The Home check uses `useTrainingWorkoutInMonth` → `TrainingProfileRepository.hasFinishedWorkoutInWindow`, a lightweight raw `workout_logs` date query (completed, not deleted, stored-offset local day inside the month window); it does not load set history.
- Loading, error-with-retry, empty-month (with "Go to this month" when not the current month) and in-progress states are shown.

## Sub-features

- `summary`: Workouts, Duration (with average duration when any workout has duration), Volume (shown volume in account units; count both dumbbells doubles only shown volume) and Streak. The week streak uses the shared goal-based `weekStreak` with the consistency goal periods loaded in `TrainingStatsRepository.loadAll` (goal changes apply from this week; past weeks keep stored goals; without a goal one strength workout per week; the current incomplete week does not break it; rest days never feed it) ending at month end, or today for the current month. The grid, streak and share card follow the saved week start (Monday/Saturday/Sunday). Workouts and Volume comparisons with the previous month show "{{value}} more than in {{month}}" in semantic green when higher, "{{value}} less than in {{month}}" and "Same as in {{month}}" neutral; comparisons are hidden while the month is in progress and an "In progress" tag shows instead.
- `calendar`: "Days you trained" month grid starting on the saved week start (Monday, Saturday or Sunday; language default when unset). Trained days are buttons with an accessible label naming the date and workout count. Tapping a trained day with one workout opens `PastWorkoutDetailModal`; with several it opens a `BottomPopUpMenu` listing each workout's name and start time, and choosing one opens its detail. Each week is a row of seven equal cells; weekday letters are capitals.
- `records`: "Records of the month" lists records whose day falls in the month newest first, with a record-type label, "Before, value" and the new value. Weights and estimated 1RM use the exercise/gym override unit (`unitsFor`), while volume and distance use account units; typed added/assisted weight signs, reps, time, distance and 1RM summaries keep their tracking-type formatting. An empty list reads "No new records this month". There is one row per exercise and record type: the best mark of the month against the mark before the month; an exercise with no earlier mark shows only the record type.
- `month-arrows`: previous-month and next-month header buttons change the `?month=` parameter; next is disabled at the current month.
- `share`: "Share image" opens `MonthReportShareSheet` previewing the fixed 320 px `MonthReportShareCard` with month title, in-progress tag when applicable, four totals and the trained-days calendar; no name or body data. Confirming captures and shares `month-report-<YYYY-MM>`.
- `home-card`: "Your {{month}} report" with "See what you trained last month.", "See report" opens `/app/workout/month-report?month=YYYY-MM`; its X ("Close") dismisses it for that month via `month_report_dismissed_month`. It is mounted in `HomeBody` after the year-in-review card.
- `statistics-card`: the "Monthly reports" card on Statistics lists every month with finished workouts newest first as chips ("Open the {{month}} report") that push `/app/workout/month-report?month=YYYY-MM`; standalone it has its own loading, empty and error/retry states, while Statistics passes its loaded workouts so no second dataset is queried.

## User navigation

- Route: `/app/workout/month-report` with optional `?month=YYYY-MM`; missing or invalid values open the current month. Header shows the localized month and year, previous/next arrows and the share icon when the month has workouts; back returns to where it was opened.
- Entry points: Home card (day 1 to 7) and Statistics → "Monthly reports" month chips.
- Visible names: "Monthly report", "In progress", "Previous month", "Next month", "Workouts", "Duration", "Volume", "Streak", "{{value}} average", "{{count}} week(s)", "Days you trained", "Records of the month", "No new records this month", "{{type}} · Before, {{value}}", "No workouts this month", "There are no finished workouts in this month.", "Go to this month", "Could not load the month report.", "Share your month", "Share image", "Your {{month}} report", "See report", "Close".

## User journeys

1. Open from Home. Between day 1 and 7, tap "See report" on "Your {{month}} report": the previous month opens with totals, calendar and records.
2. Open from Statistics. Tap a month chip in "Monthly reports": that month opens.
3. Move months. Tap the previous arrow to go back a month; tap next to return, stopping at the current month. While on the current month the compare lines are hidden and the "In progress" tag shows.
4. Open a trained day. Tap a trained day with one workout: its detail opens. With several workouts a list of names and times opens; choose one.
5. Share. Tap the header share icon, review the preview and confirm "Share image".
6. Empty month. A month with no finished workouts shows "No workouts this month"; a past month also offers "Go to this month".
7. Error and retry. A failed read shows "Could not load the month report." with retry.
8. Dismiss Home card. Tap "Close" on the Home card: it disappears and does not return that month after a reload.
9. Lock. With the workout lock on, the route shows the lock cover and the Home card is not rendered.

## Programmatic interaction

- Route: `/app/workout/month-report`; registered in the layout-audit map (`tests/layoutAudit/routes.ts`).
- Stable test ids: `month-report-prev`, `month-report-next`, `month-report-share`, `month-report-go-current`, `month-report-home-card`, `month-report-home-open`, `month-report-home-dismiss`, `month-empty`, `month-calendar`, `month-records`, `month-summary`, `month-share-card`, `month-reports-card`, `month-reports-retry`; per-item ids `month-calendar-day-<yyyy-MM-dd>`, `month-record-<exerciseId>-<type>-<date>`, `month-summary-<key>` and `month-reports-month-<yyyy-MM>`.
- Required state: finished workouts in the target month (and optionally the previous month for comparisons); the Home card needs a finished workout in the previous month and a local day from 1 to 7.
- Existing automation: layout-audit route map; component, hook, rule and model tests cover the report, Home card, Statistics card, share sheet, units and colours. No test drives the screen end to end.

## Verification

- A report month belongs to the local start day of each workout in its stored offset; finished, non-deleted strength workouts only (cardio logs are excluded by `isStrengthWorkout`); warm-ups never count in totals, sets, trained-day volume or records; drop/failure count.
- Volume is shown volume through `shownVolumeKg` (Count both dumbbells doubles only shown volume); stored `total_volume` is never rewritten. Week streak, week start and share card follow the shared `weekStreak`, consistency goals and `useWeekStart`.
- Current-month comparisons are hidden; previous-month comparisons show green only for higher workout/volume changes and stay neutral for lower/same and for average duration.
- Record units: weights/1RM and signed added/assisted values follow `unitsFor(exerciseId)`; volume and distance use account units.
- Dismissing the Home card stores `YYYY-MM` in `settings` under `month_report_dismissed_month` and keeps the card hidden for that month; changing to another month offers that month again when day 1 to 7 applies.
- Covered by tests: `monthReport.test.ts`, `monthReportHelpers.test.ts`, `monthReportRules.test.ts`, `monthReportSetting.test.ts`, `monthReportDisplay.test.ts`, `MonthReportView.dom.test.tsx`, `MonthReportSummaryCard.dom.test.tsx` (all 11 themes), `MonthReportRecordsCard.dom.test.tsx`, `MonthReportShareSheet.dom.test.tsx`, `MonthReportsCard.dom.test.tsx`, `MonthReportHomeCard.dom.test.tsx`, `MonthReportHomeCard.data.dom.test.tsx`, `monthReportHomeMount.test.ts`, `useTrainingProfile.test.ts` and `TrainingStatsRepository.integration.test.ts`. Not covered: full screen render, visual layout, share PNG and real device/notification behavior (there is no notification).

## Implementation references

- Screen and cards: `app/app/workout/month-report.tsx`, `components/stats/MonthReportView.tsx`, `MonthReportSummaryCard.tsx`, `MonthReportCalendarCard.tsx`, `MonthReportRecordsCard.tsx`, `MonthReportShareCard.tsx`, `MonthReportShareSheet.tsx`, `MonthReportHomeCard.tsx`, `MonthReportsCard.tsx`, `monthReportDisplay.ts`, `useTrainingStatsData.ts`.
- Home mount: `components/home/HomeBody.tsx` renders `<MonthReportHomeCard />` after `<YearInReviewCard />`.
- Data: `utils/trainingStats/monthReport.ts`, `periods.ts`, `totals.ts`, `records.ts`, `day.ts`; `database/repositories/TrainingStatsRepository.ts`; `database/repositories/TrainingProfileRepository.ts` (`hasFinishedWorkoutInWindow`); `hooks/useTrainingProfile.ts` (`useTrainingWorkoutInMonth`).
- Rules and settings: `data/rules/training.json` (`monthReport.offerLastDay`), `utils/rules/training.ts`, `constants/settings.ts` (`MONTH_REPORT_DISMISSED_MONTH_SETTING_TYPE`) and `constants/settingDefinitions.ts`.

## Gotchas

- Intended: totals, trained days, months with workouts, the Home offer and the streak count finished strength workouts only; cardio logs are excluded. Count both dumbbells doubles only shown volume; the month report and calendar follow the saved week start (Monday/Saturday/Sunday). The streak takes its goal periods from `TrainingStatsRepository.loadAll` (`consistencyGoals`).
- Intended: records use exercise/gym units for weights and 1RM, account units for volume and distance; this matches the rule that weights follow the exercise unit and totals the account unit.
- Intended: the current month has no comparison (it is still in progress) but still shows average duration; next-month arrow stops at the current month.
- Intended: the Home offer reads only `workout_logs` with a 56 h buffer and an exact stored-offset local-day check, not the whole set history; it is hidden while loading or if the dismissal read fails.
- Intended: soft-deleted exercises keep their name, tracking type and muscles in reports and records so months agree with history and Statistics.
- Intended: share card width is fixed (`MONTH_SHARE_CARD_WIDTH = 320`) and uses the poster palette; it includes no name or body data.
- Observed: the `MonthReportsCard` on Statistics receives the loaded workouts and adds no second query; mounted alone it loads through `useTrainingStatsData`.
- Observed: the monthly report was not seen on screen; share image rendering and skin layout were not visually verified.

## Verification status

- Source: read the screen, cards, share sheet, Home card, repository query, pure report modules, rules and settings.
- Tests: focused model, rule, component, hook and integration tests listed above exist; no test drives the screen end to end.
- Runtime: not exercised.
