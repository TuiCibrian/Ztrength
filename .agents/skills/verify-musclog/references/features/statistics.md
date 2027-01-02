---
id: statistics
title: Statistics
summary: Review workouts, duration, shown volume and sets over a chosen period, with muscle split, main exercises, monthly reports and a share image.
area: body
platforms: [android, ios, web]
status: shipped
keywords: [statistics, stats, totals, muscle split, radar, main exercises, monthly reports, share image]
gates: [workout app lock scope]
routes:
  - /app/workout/statistics
sources:
  - app/app/workout/statistics.tsx
  - app/app/(tabs)/profile.tsx
  - components/stats/StatsTotalsCard.tsx
  - components/stats/MuscleSplitCard.tsx
  - components/stats/MuscleRadar.tsx
  - components/stats/MainExercisesCard.tsx
  - components/stats/MonthReportsCard.tsx
  - components/stats/StatsShareCard.tsx
  - components/stats/StatsShareSheet.tsx
  - components/stats/useTrainingStats.ts
  - components/stats/statsCopy.ts
  - utils/trainingStats/day.ts
  - utils/trainingStats/periods.ts
  - utils/trainingStats/totals.ts
  - utils/trainingStats/mainExercises.ts
  - utils/trainingStats/records.ts
  - utils/trainingStats/types.ts
  - utils/trainingStats/volume.ts
  - database/repositories/TrainingStatsRepository.ts
tests:
  - components/stats/__tests__/WorkoutStatistics.dom.test.tsx
  - components/stats/__tests__/useTrainingStats.dom.test.tsx
  - components/stats/__tests__/MuscleRadar.dom.test.tsx
  - components/stats/__tests__/StatsTotalsCard.dom.test.tsx
  - components/stats/__tests__/StatsShareSheet.dom.test.tsx
  - utils/trainingStats/__tests__/periodsAndTotals.test.ts
  - utils/trainingStats/__tests__/musclesAndMainExercises.test.ts
  - utils/trainingStats/__tests__/volume.test.ts
  - database/repositories/__tests__/TrainingStatsRepository.integration.test.ts
  - components/profile/__tests__/ProfileScreen.dom.test.tsx
testIds: [stats-loading, stats-error, stats-empty, stats-empty-period, stats-share, stats-share-confirm, stats-share-card, stats-share-radar, stats-muscle-split, stats-radar-empty, stats-main-exercises, stats-exercises-empty, stats-open-progress, month-reports-card, month-reports-retry]
settings: []
tables: [workout_logs, workout_log_exercises, workout_log_sets, exercises, exercise_muscles, muscles, user_metrics]
related: [profile, progress-analytics, muscle-sets, month-report, exercise-library, workout-history, year-in-review, app-lock]
runtime: []
---

# Statistics

## Overview

Statistics is the Profile dashboard's "Statistics" screen: it answers how much a person trained in a chosen period and how that compares with the period before. It shows four totals, a muscle split radar, the main exercises of the period, a card linking every month with finished workouts, and a share image. Every number is derived from stored finished workouts through the pure module in `utils/trainingStats/`; the screen never counts sets or volume by itself. Only finished strength workouts count; cardio logs (type cardio / activity) are excluded by `isStrengthWorkout`.

## Availability

- Platforms: Android, iOS and web. The screen and its components have no platform sibling.
- App lock: the whole screen sits behind the `workout` lock (`ScreenHeader lockArea="workout"` and `AreaLockGate area="workout"`). While locked, the body is replaced by the lock cover and the header share action is hidden.
- Data: one `useTrainingStats` hook calls `TrainingStatsRepository.loadAll()` once per screen and watches `workout_logs`, `workout_log_exercises`, `workout_log_sets`, `exercises`, `exercise_muscles`, `muscles` and `user_metrics`; there is no query per exercise or per set.
- No subscription, permission or AI provider is needed.
- Loading, empty (no finished workouts at all), empty-period (no workouts in the selected period) and error-with-retry states are handled on the screen.

## Sub-features

- `periods`: a pill control with "30 days", "3 months", "1 year" and "All". Periods are local calendar windows; 30 days is the 30 calendar days ending today, 3 months and 1 year subtract calendar months/years from the next-day boundary, and All has no previous period. A workout belongs to the local day it started in its stored offset.
- `totals`: Workouts, Duration, Volume and Sets. Volume is shown volume (weight x reps of performed working sets via `shownVolumeKg` with count-both `countBothExerciseIds`, body weight included for bodyweight types, drop/failure counted, warm-ups and time/distance add none), shown in the account unit. Count both dumbbells doubles only shown volume in statistics, monthly report, exercise page, profile, history and past workouts; month report and calendar follow the saved week start (Monday/Saturday/Sunday) while Statistics uses rolling day periods and has no week-start reader. Each metric has a difference against the equal previous period: "{{value}} more" is coloured with the semantic green token, "{{value}} less" and "Same as before" stay neutral; All time shows no difference. Zero-duration workouts add no time and stay out of the average.
- `muscle-split`: "Muscle split" radar of the six muscle groups (Chest, Back, Shoulders, Legs, Arms, Abs) using weighted weekly averages (secondary muscles count as half a set), with the previous period drawn dashed when it exists and a legend for the current and previous windows. The SVG is decorative with a screen-reader text alternative naming every muscle and weekly value. Tapping the card opens Sets per muscle with the chosen period. When the period has sets but none has a muscle it says "These exercises have no muscle assigned."
- `main-exercises`: "Main exercises" lists up to five exercises ranked by finished workouts containing the exercise, then by counted sets; each row opens the exercise sheet (`ViewExerciseModal`) and shows how many times it was done. An empty period shows "No exercises in this period."
- `monthly-reports-card`: "Monthly reports" lists the months with finished workouts newest first as month chips; tapping one opens `/app/workout/month-report?month=YYYY-MM`. It reuses the workouts Statistics already loaded and requests no second dataset when given them.
- `share`: the header share button opens a preview sheet with `StatsShareCard`; confirming captures and shares `statistics-<period>`. The image holds the period, four totals and radar only, with no name or body data. The radar is left out when it has no data.
- `progress-link`: "Body and food progress" describes "Measurements, nutrition and charts" and opens the existing Progress screen.

## User navigation

- Profile tab → Dashboard → "Statistics" (panel button `profile-panel-statistics`) pushes `/app/workout/statistics`. It no longer opens `/app/progress`; Progress remains reachable from the account menu, its bottom-bar slot or the "Body and food progress" row on Statistics.
- Header title "Statistics"; back returns to Profile. The share icon has accessibility label "Share image" and appears only when data is ready, unlocked and at least one workout exists.
- Visible labels: period chips "30 days", "3 months", "1 year", "All"; totals "Workouts", "Duration", "Volume", "Sets"; cards "Muscle split", "Main exercises", "Monthly reports", "Tap a month to see its report", "Body and food progress", "Measurements, nutrition and charts". Empty copy: "No workouts yet" with "Go to workouts"; error "Could not load statistics" with a retry action.

## User journeys

1. Open Statistics. Profile → "Statistics". A spinner shows while data loads, then the period control, totals, muscle split radar, main exercises, monthly reports card and progress row.
2. Change the period. Tap "3 months" (or another pill): totals, differences, radar and main exercises redraw for that window; the radar's dashed previous shape appears when the previous window has data.
3. Open sets by muscle. Tap the "Muscle split" card: `/app/workout/muscle-sets?period=<selected period>` opens with the same period selected.
4. Open an exercise. Tap a row in "Main exercises": the exercise sheet opens on that exercise.
5. Open a month. Tap a month chip in "Monthly reports": the monthly report opens for that month.
6. Share. Tap the header share icon, review the preview and confirm "Share image". No name or body data is in the card.
7. Empty states. With no finished workout the screen shows "No workouts yet" and "Go to workouts"; with a period that holds none it shows "No workouts in this period." while the totals read zero.
8. Error and retry. A failed read shows "Could not load statistics" with a retry button.
9. Lock. With the workout lock on, the screen shows the lock cover until unlocked.

## Programmatic interaction

- Route: `/app/workout/statistics`. The route is listed in the layout-audit map (`tests/layoutAudit/routes.ts`).
- Stable test ids: `stats-loading`, `stats-error`, `stats-empty`, `stats-empty-period`, `stats-share`, `stats-share-confirm`, `stats-share-card`, `stats-share-radar`, `stats-total-<key>` and `stats-diff-<key>` (keys `workouts`, `duration`, `volume`, `sets`), `stats-muscle-split`, `stats-radar-empty`, `stats-main-exercises`, `stats-exercises-empty`, `stats-exercise-<exerciseId>`, `stats-open-progress`, `month-reports-card`, `month-reports-retry`.
- Required state: finished workouts with performed sets (and optionally a previous period and body weight) for populated cards; an empty database shows the empty state.
- Existing automation: the layout-audit route map only; component tests drive periods, radar, shares, monthly card and profile navigation. No test drives the screen end to end.

## Verification

- Totals match the same stored workouts over the selected window: counted sets are performed sets of finished, non-deleted workouts; warm-ups are excluded and drop/failure sets count; duration comes from `completed_at - started_at - paused_ms`.
- Changing period changes totals and differences; All time hides differences and the radar hides the previous-period legend.
- Opening the radar lands on `muscle-sets.tsx` with a valid `?period=` matching the selected period; invalid values default to 30 days there.
- Tapping a main exercise opens the exercise sheet; tapping a month chip opens the month report with the right `month` value.
- With the workout lock on, the body and share action are hidden.
- Covered by tests: `WorkoutStatistics.dom.test.tsx` (periods, totals, radar handoff, monthly card reuse and navigation, share visibility), `useTrainingStats.dom.test.tsx`, `StatsShareSheet.dom.test.tsx`, `MuscleRadar.dom.test.tsx`, `StatsTotalsCard.dom.test.tsx`, `periodsAndTotals.test.ts`, `TrainingStatsRepository.integration.test.ts` and `ProfileScreen.dom.test.tsx`. Not covered: the full screen render, visual layout and real share PNG.

## Implementation references

- Screen: `app/app/workout/statistics.tsx` (screen state, share sheet and exercise sheet).
- Cards: `components/stats/StatsTotalsCard.tsx`, `MuscleSplitCard.tsx`, `MuscleRadar.tsx`, `MainExercisesCard.tsx`, `MonthReportsCard.tsx`, `StatsShareCard.tsx`, `StatsShareSheet.tsx`, `statsCopy.ts`.
- Data hooks and repository: `components/stats/useTrainingStats.ts`, `database/repositories/TrainingStatsRepository.ts` (`loadAll`, `loadForExercise`, `fetchShownVolumesForLogs`).
- Pure model: `utils/trainingStats/periods.ts`, `totals.ts`, `volume.ts`, `muscles.ts`, `mainExercises.ts`, `records.ts`, `day.ts`, `types.ts`.
- Entry point: `app/app/(tabs)/profile.tsx` (dashboard Statistics button).

## Gotchas

- Intended: only finished strength workouts count; cardio logs (type `cardio` / `activity`) are excluded by `isStrengthWorkout` from totals, muscle split, main exercises, monthly report and sets per muscle.
- Intended: every visible volume in the app uses `shownVolumeKg`/`liveVolumeKg` from performed working sets, doubled by Count both dumbbells for eligible exercises; stored `total_volume`, Health Connect payloads and non-visible AI stored-volume inputs keep their old values. Statistics and Sets per muscle use rolling day periods and no week start; month report and calendar follow the saved week start.
- Intended: a day is the local day the workout started with the offset stored in the workout; period windows are half-open `[start, next day)` local calendar windows, not rolling hours.
- Intended: the previous period is the equal-length window immediately before the current one, and All time has no comparison or previous radar shape.
- Intended: soft-deleted exercises keep their name, tracking type, equipment and muscles in statistics so deleted history and the profile chart agree with the workout summary.
- Intended: main exercises are sliced to five on the screen (`MAIN_EXERCISES_SHOWN`); the pure ranking returns every exercise in the period.
- Intended: the monthly reports card receives `workouts` from Statistics so it does not trigger a second dataset query; it keeps its own loading/error/empty states only when mounted standalone.
- Observed: the share uses the existing `useChartCapture` path; the rendered image was not seen on screen in this run.

## Verification status

- Source: read the screen, stats cards and hooks, the repository and the `utils/trainingStats` modules.
- Tests: focused component, hook, model and integration tests listed above exist; no test drives the screen end to end or checks the visual layout.
- Runtime: not exercised.
