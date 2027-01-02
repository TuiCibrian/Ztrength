---
id: muscle-sets
title: Sets per muscle
summary: See the weekly average sets of every muscle and group in five colours, with a breakdown of the exercises that add them.
area: body
platforms: [android, ios, web]
status: shipped
keywords: [sets per muscle, muscle sets, body map, weekly sets, muscle levels, muscle breakdown]
gates: [workout app lock scope]
routes:
  - /app/workout/muscle-sets
sources:
  - app/app/workout/muscle-sets.tsx
  - components/stats/MuscleBodyMap.tsx
  - components/stats/MuscleGroupBars.tsx
  - components/stats/MuscleLevelLegend.tsx
  - components/stats/MuscleBreakdown.tsx
  - components/stats/muscleLevels.ts
  - components/stats/muscleSetsCopy.ts
  - components/BodyHighlighter.tsx
  - components/BodyHighlighter.web.tsx
  - hooks/useMuscleSetsData.ts
  - utils/trainingStats/muscles.ts
  - utils/trainingStats/weeklyAverage.ts
  - utils/trainingStats/periods.ts
  - data/rules/training.json
  - utils/rules/training.ts
tests:
  - utils/trainingStats/__tests__/muscleSlugStats.test.ts
  - utils/trainingStats/__tests__/musclesAndMainExercises.test.ts
  - hooks/__tests__/useMuscleSetsData.test.ts
  - components/stats/__tests__/muscleLevels.test.ts
  - components/stats/__tests__/muscleSetsTranslations.test.ts
  - components/stats/__tests__/MuscleBodyMap.dom.test.tsx
  - components/stats/__tests__/MuscleGroupBars.dom.test.tsx
  - components/__tests__/MuscleSetsScreen.dom.test.tsx
  - components/__tests__/BodyHighlighter.dom.test.tsx
  - components/__tests__/bodyHighlighter.test.ts
  - components/stats/__tests__/WorkoutStatistics.dom.test.tsx
testIds: [muscle-sets-loading, muscle-sets-empty, muscle-group-bars, muscle-group-target, muscle-level-legend, muscle-breakdown]
settings: []
tables: [workout_logs, workout_log_exercises, workout_log_sets, exercises, exercise_muscles, muscles, user_metrics]
related: [statistics, progress-analytics, workout-session, profile, app-lock]
runtime: []
---

# Sets per muscle

## Overview

Sets per muscle turns stored workouts into a weekly volume picture: a front and back body map coloured by each muscle's rounded weekly average sets, six group bars, a five-colour legend and a breakdown naming the exercises that contribute. It is reached from the Statistics muscle split card and receives the selected period. It counts training, never readiness.

## Availability

- Platforms: Android, iOS and web. The body map has native and web implementations (`BodyHighlighter.tsx`, `BodyHighlighter.web.tsx`).
- App lock: the route is behind the `workout` lock (`ScreenHeader lockArea="workout"` and `AreaLockGate area="workout"`).
- Data: one `useMuscleSetsData` hook calls `TrainingStatsRepository.loadAll()` once and watches the seven tables below; loading, empty and error-with-retry states are shown.
- Translations: the `muscleSets` namespace lives in the already registered `lang/locales/*/muscleLoad.json` for all ten languages; the earlier separate `muscleSets.json` files were removed and a test loads the real `@/lang/lang` bundles to keep them registered.
- No subscription, permission or AI provider is needed.

## Sub-features

- `period`: a pill control with "30 days", "3 months", "1 year" and "All". The route parameter `?period=30d|3m|1y|all` is validated against `STATS_PERIODS`; a missing or invalid value defaults to 30 days, and changing the route parameter updates the selected period while the control stays freely usable. Statistics hands over its chosen period.
- `body-map`: front and back `BodyHighlighter` with each muscular slug coloured by its own weighted weekly average level, plus the legend. Tapping a muscle opens its breakdown. Legend labels come from `weeklyLevelRanges()`: grey "0", blue "1 to 4", yellow "5 to 9", green "10 to 20", orange "More than 20" (from `trainingStats.weeklyLevels` in `data/rules/training.json`). Colours always pair with a label and number. Never-counted parts (hands, feet, head, neck, knees, shins) use the neutral `muscleLevelInactive` grey.
- `group-bars`: six bars for Chest, Back, Shoulders, Legs, Arms and Abs, sorted by weekly average descending, with the total weekly average in the header and a vertical line at the 10-set weekly target (`weeklyTargetSets()`). Each bar is a button with an accessible label naming the muscle and value; tapping opens the group breakdown.
- `breakdown`: a bottom sheet listing each exercise that adds sets to the selected muscle or group, sorted by weighted sets descending then by name, with the weekly average in the subtitle, the weighted set total in the period, per-exercise weighted set counts and the note that performed sets from finished strength workouts count, warm-ups do not and secondary muscles count as half a set.
- `levels`: classification rounds the weekly average first, then uses none for 0, blue below 5, yellow below 10, green 10 to 20 and orange above 20. The five colours are dedicated fixed accessible `muscleLevels` tokens (none grey, blue, yellow, green, orange) identical across all eleven themes and contrast-checked on both card surfaces; they are separate from semantic `status.green` used for positive comparisons.
- `counted-data`: performed working sets of finished, non-deleted strength workouts (cardio logs are excluded by `isStrengthWorkout`); warm-ups are excluded and drop/failure sets count. Count both dumbbells does not affect set counts. Each set contributes 1 to a primary muscle slug and 0.5 to a secondary one; a group takes each set's highest role in that group, and a muscle slug is credited once per set at its strongest role. An exercise with no `exercise_muscles` links takes its muscles from its `muscleGroup` (`MUSCLE_GROUP_MUSCLES`).

## User navigation

- Statistics (`/app/workout/statistics`) → "Muscle split" card → `/app/workout/muscle-sets?period=<period>`. The route is pushed and the header back arrow returns to Statistics.
- Header title "Sets per muscle". Period chips at the top; body map card with legend; "Weekly average" bars card; note "Tap a muscle or a group to see which exercises add sets."; breakdown bottom sheet closes with its close control or back.
- Visible names: "Sets per muscle", "30 days", "3 months", "1 year", "All", "Weekly average", "{{value}} set(s)", "Weekly average" breakdown subtitle, "No sets in this period" with "Finish a workout with working sets to see your muscle map.", error "Could not load your workouts" with retry.

## User journeys

1. Open Sets per muscle. From Statistics tap the muscle split card; the screen opens with the same period and a spinner, then the body map, legend and group bars.
2. Change period. Tap "3 months" (or another pill): map colours, legend values, bars and breakdown data redraw for that window.
3. Inspect a muscle. Tap a muscle on the body map: the breakdown sheet opens with its label, weekly average, period total and contributing exercises.
4. Inspect a group. Tap a group bar: the same breakdown opens for the whole group.
5. Empty period. With no counted sets in the window, the screen shows "No sets in this period" and the empty-state sentence instead of the map.
6. Error and retry. A failed read shows "Could not load your workouts" with a retry button.
7. Lock. With the workout lock on, the screen shows the lock cover until unlocked.

## Programmatic interaction

- Route: `/app/workout/muscle-sets` with optional `?period=30d|3m|1y|all`. The route is registered in the layout-audit map (`tests/layoutAudit/routes.ts`).
- Stable test ids: `muscle-sets-loading`, `muscle-sets-empty`, `muscle-group-bars`, `muscle-group-target`, `muscle-level-legend`; per-item ids `muscle-group-<group>`, `muscle-group-bar-<group>`, `muscle-legend-<level>` and the sheet container `muscle-breakdown`.
- Required state: finished workouts with performed working sets and exercise muscle links; a period with no sets shows the empty state.
- Existing automation: layout-audit route map; component and model tests cover the map, bars, levels, translations, period parameter and data hook. No test drives the screen end to end.

## Verification

- Colours: vivid fills on dark themes, and on light themes fills of at least 3:1 on `background.card`, where light yellow adds the `muscleLevelOutline` outline. Levels stay distinguishable in all eleven themes and a label and number accompany every colour.
- Counts: a primary muscle set adds 1, a secondary adds 0.5, a set with two heads of one group counts once in that group; warm-ups add 0; unfinished, deleted and cardio workouts add 0.
- Weekly average: sets divided by calendar weeks in the period, or weeks since the first finished workout when it falls inside the period, at least 1; rounded before the level is chosen.
- Period handoff: `?period=3m` selects 3 months; invalid or missing selects 30 days; changing the control updates the screen.
- Translations: `muscleSetsTranslations.test.ts` loads the real i18n bundles for all ten languages and translates every key.
- Covered by tests: `muscleSlugStats.test.ts`, `musclesAndMainExercises.test.ts`, `muscleLevels.test.ts`, `muscleSetsTranslations.test.ts`, `MuscleBodyMap.dom.test.tsx`, `MuscleGroupBars.dom.test.tsx`, `MuscleSetsScreen.dom.test.tsx`, `BodyHighlighter.dom.test.tsx`, `bodyHighlighter.test.ts`, `useMuscleSetsData.test.ts` and the handoff test in `WorkoutStatistics.dom.test.tsx`. Not covered: full screen render, visual layout and a runtime theme pass.

## Implementation references

- Screen and sheet: `app/app/workout/muscle-sets.tsx`.
- Components: `components/stats/MuscleBodyMap.tsx`, `MuscleGroupBars.tsx`, `MuscleLevelLegend.tsx`, `MuscleBreakdown.tsx`, `muscleLevels.ts`, `muscleSetsCopy.ts`; `components/BodyHighlighter.tsx` and `.web.tsx`.
- Data and rules: `hooks/useMuscleSetsData.ts`, `database/repositories/TrainingStatsRepository.ts`, `utils/trainingStats/muscles.ts`, `utils/trainingStats/weeklyAverage.ts`, `utils/trainingStats/periods.ts`, `data/rules/training.json` (`trainingStats.weeklyLevels`) and its schema `utils/rules/training.ts`.
- Theme tokens: `theme.tokens.js` (`muscleLevels`, `muscleLevelOutline`, `muscleLevelInactive`, `status.green`).

## Gotchas

- Intended: levels are accessible grey/blue/yellow/green/orange with one set for dark themes and one for light, not the theme's `status.*` colours; `status.green` is only for positive differences in Statistics and monthly reports.
- Intended: only finished strength workouts count; cardio logs are excluded by `isStrengthWorkout`.
- Intended: warm-ups never count in Sets per muscle even though exercise History lists them; secondary muscles count half a set and a set is credited to a group once.
- Intended: a group's value is the highest role in that group per set, while the body map uses each muscle slug's own value; both use the same weighted weekly averages.
- Intended: the period route parameter is only an initial/selected value, not a lock on the pill control; a later Statistics visit passes its current period again.
- Intended: soft-deleted exercises keep their name, tracking type, equipment and muscles in the breakdown.
- Intended: Sets per muscle counts sets, not volume, so Count both dumbbells never changes it; its periods are rolling day windows and have no week-start reader (week start applies to calendar, profile, monthly report and home heat map).
- Observed: `bodyHighlighter` is shared with the Progress recent-training-load card, which now also accepts dynamic muscle colours and press callbacks; the old static behaviour is preserved for callers that do not pass them.

## Verification status

- Source: read the screen, map, bars, legend, breakdown, level tokens, hook and pure muscle modules.
- Tests: model, hook, translation, level-colour and component DOM tests listed above exist; no test drives the screen end to end.
- Runtime: not exercised.
