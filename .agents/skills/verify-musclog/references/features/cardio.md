---
id: cardio
title: Cardio activities
summary: Log a walk, run, any of about 25 sports or your own activity by duration and time, and see it in history.
area: workouts
platforms: [android, ios, web]
status: shipped
keywords: [walk, run, cardio, sport, sports, custom activity, distance, pace, calories, effort, treadmill]
gates: []
routes: [/app/workout/workouts, /app]
sources:
  - components/modals/LogCardioModal.tsx
  - components/modals/PastWorkoutDetailModal.tsx
  - components/modals/PickerFieldSurface.tsx
  - components/modals/WorkoutSessionHistoryModal.tsx
  - components/workout/CardioSummaryCard.tsx
  - database/services/CardioLogService.ts
  - database/services/ActivityUsageService.ts
  - database/services/CustomActivityService.ts
  - utils/activityCatalogue.ts
  - utils/activityEnergy.ts
  - utils/cardioEnergy.ts
  - utils/cardioFormat.ts
  - utils/cardioDraft.ts
  - utils/healthWorkoutActivity.ts
  - components/home/homeActions.ts
tests:
  - components/modals/__tests__/LogCardioModal.dom.test.tsx
  - components/modals/__tests__/LogCardioModal.savedCopy.test.ts
  - components/modals/__tests__/LogCardioModal.startDateTime.dom.test.tsx
  - components/modals/__tests__/LogCardioModal.editProvenance.dom.test.tsx
  - components/modals/__tests__/PastWorkoutDetailCardio.dom.test.tsx
  - components/modals/__tests__/PastWorkoutDetailCardioEditProvenance.dom.test.tsx
  - components/theme/__tests__/StepperInlineInput.layout.dom.test.tsx
  - database/services/__tests__/CardioLogService.test.ts
  - utils/__tests__/activityCatalogue.test.ts
  - utils/__tests__/activityEnergy.test.ts
  - utils/__tests__/cardioEnergy.test.ts
  - utils/__tests__/cardioFormat.test.ts
  - utils/__tests__/cardioDraft.test.ts
  - utils/__tests__/healthWorkoutActivity.test.ts
  - utils/voiceCommand/__tests__/spokenCardio.test.ts
testIds: [cardio-preview, cardio-save, activity-duration, activity-create-own]
settings: []
tables: [workout_logs, workout_log_exercises, custom_activities]
related: [workout-session, workout-history, health-integrations, statistics, profile, nutrition-goals, voice-commands, home]
runtime: []
---

# Cardio activities

## Overview

A walk, run or any of about 25 sports (or a custom activity) saved as a workout with type cardio, its activity, duration, effort, start and optional distance, with no sets. Search, most used, all sports and create-your-own open the log form. Walk and run keep distance, duration, end time, treadmill, watch calories and health export; other sports take duration, effort, start, estimated calories editable by hand and optional distance. A person uses it for a walk, a run, a match or a class they did not track as a strength workout.

## Availability

- Platforms: Android, iOS and web share `LogCardioModal`. Health Connect or HealthKit export happens only on native (through `writeWorkoutToHealthConnect`, which the service calls after saving and which may fail silently; see Gotchas).
- No permission is needed to log an activity. Calorie estimates use the body weight in the profile; without it the form says so.
- All ten languages carry the activity names, effort labels and saved message. Custom activities live in `custom_activities`.
- Not gated by a flag or AI.

## Sub-features

- `activity-picker`: starts with search, "The ones you do most" (ranked from completed cardio logs by `ActivityUsageService`), "All" with the 25 built-in sports from `data/rules/training.json` and Lucide icons, and "Create your own activity". A failed catalog load shows "Couldn't load your activities. Please try again." with retry; an empty search says "No sports found".
- `walk` and `run`: the original walk/run form with distance, duration, end date/time, optional treadmill, optional watch calories and per-session health export.
- `sport-log`: duration stepper, effort (Easy, Normal, Hard), start date and time, estimated calories from the sport's MET table by effort and editable by hand in the chosen energy unit, optional distance, and the footnote about the activity target and strength workouts.
- `custom-activity`: create your own activity with name (max 40 characters), a drawing chosen from the sport drawings and an intensity; saved through `CustomActivityService` and reusable from the picker. "Manage activities data" edits or deletes them.
- `energy`: `estimateActivityKcal` uses the 25-sport MET table by effort or the custom fallback; run/walk with no effort keep the existing ACSM-style `estimateCardioKcal` (gross, level ground; a watch figure wins). Sport estimates are net in the activity target when stored as app estimates.
- `calorie-provenance`: saves `calories_source` (`app_estimate` or `override`, null on legacy rows) and, for app estimates, `calories_estimate_weight_kg` (the body mass used). Manual, watch and Health Connect values stay supplied as overrides. Editing with unchanged duration, effort and run/walk distance keeps the stored estimate and provenance; a changed fact recalculates as an app estimate, and a person-entered calorie number becomes an override.
- `edit`: detail Edit opens `LogCardioModal` in edit mode for a cardio log; delete keeps its own path.
- `saved-copy`: after saving, a gender-neutral snackbar names the activity ("Activity saved: Run") in all ten languages.
- `stable-layout`: long field labels and hints wrap whole instead of truncating; `StepperInlineInput` stacks its control row under the text when the longest word cannot fit beside the controls (`layoutStepperRow`). Under "Started" the date and time halves share an `items-stretch` row with `grow basis-[120px]` cells and equal height when either label wraps, without an `h-full`/`flex-1` height shortcut in the content-sized card.

## User navigation

- Home action "Log walk/run" (`home.actions.logCardio`), when the person has added it to Home (`log_cardio` in `constants/homeActions.ts`); it opens the same activity picker.
- Workouts screen (`/app/workout/workouts`): the header menu item "Add activity" (`cardio.menuItem`).
- Voice: "Log a walk or run" opens the same form prefilled (see voice-commands).
- Leave the form with its close control or the device back action.

## User journeys

1. Log a run: Home or Workouts → "Add activity" → choose "Run", enter Distance, then Duration in Hours, Minutes and Seconds. Both start blank (0), so nothing is pre-filled. "Pace" and "Estimated calories" update as you type. Press "Save". The sheet confirms with "Activity saved: Run".
2. Log another sport: "Add activity" → search or pick a sport (for example Padel) → Duration, Effort, Started date and time, Estimated calories (editable by hand) and optional Distance → "Save". The sheet confirms with "Activity saved: Padel".
3. Custom activity: "Add activity" → "Create your own activity" → name, drawing, intensity → save it, then log it like any other sport.
4. Treadmill: switch "On a treadmill" on before saving a walk/run; the entry is stored under the treadmill catalogue variant.
5. Watch calories: type a figure in "Calories from my watch (optional)". It replaces the estimate and is saved as an override.
6. Missing weight: "Add your weight in your profile to estimate calories." appears; the log still saves without calories.
7. Empty input: with no distance or duration on a walk/run, "Enter a distance and a duration to save." appears and nothing is saved. A sport needs a duration.
8. Future end/start: "That's in the future. Pick when you finished." or "That ends in the future. Choose when you started or shorten the duration." blocks saving.
9. Failure: "Couldn't save this. Please try again." appears and the form keeps its values.
10. History: the logged session appears in history with its name, icon, time and distance (pace for walk/run); detail Edit reopens the form and delete stays available.

## Programmatic interaction

- Modal testIDs in source: `cardio-preview` (live estimate block), `cardio-save`, `activity-duration` (plus `activity-duration-decrease`/`activity-duration-increase`), `activity-create-own`, `activity-catalog-retry`, `activity-most-used`, `activity-all`, `activity-empty`, activity rows `activity-row-<key>`.
- Visible text from `lang/locales/en-us/cardio.json`: "Add activity", "Search sport", "The ones you do most", "All", "Results", "No sports found", "Create your own activity", "Duration", "Effort", "Started", "Estimated calories", "Distance (optional)", "Activity saved: Run".
- Existing automation: `LogCardioModal`, `PastWorkoutDetailCardio*` and `StepperInlineInput` DOM tests plus the service/utility tests; no end-to-end driver.

## Verification

- Backdated sessions keep the device's UTC offset at the session start, rather than at save time.
- A saved log adds one `workout_logs` row with `type` `cardio`, `activity` set, `effort` set for sports (null for walk/run), `distance_m` when given, `total_volume` 0, `calories_burned` only when estimate/override is above 0, and `calories_source`/`calories_estimate_weight_kg` for app estimates.
- Built-in walk/run adds one `workout_log_exercises` row pointing at the walk/run catalogue exercise, with no sets; sports other than walk/run and custom activities add no `workout_log_exercises` row.
- `calories_source` is `app_estimate` or `override` (null on legacy rows); app-estimated rows also store `calories_estimate_weight_kg`, the body mass used. Activity targets net app-estimated run/walk energy from those stored facts and keep manual, watch and legacy values as supplied.
- Editing a cardio log keeps the stored `calories_source` and `calories_estimate_weight_kg` when distance, duration and effort are unchanged; only a person-entered calorie number becomes an override, and untouched app estimates stay net in the activity target.
- The history shows name, icon, time and distance with no volume, muscles, sets or records; reloading keeps the log. Save confirmation names the activity neutrally.
- Covered by tests: `utils/__tests__/activityCatalogue.test.ts` (ranking/search/list), `utils/__tests__/activityEnergy.test.ts` (MET estimates/steps), `CardioLogService.test.ts` (provenance, edit, no-set logs), `LogCardioModal*.dom.test.tsx` (picker, save copy, start date/time layout, provenance), `PastWorkoutDetailCardio*.dom.test.tsx` (detail/edit), `StepperInlineInput.layout.dom.test.tsx` (wrapping/stacking) and `cardioEnergy`/`cardioFormat`/`cardioDraft`/`healthWorkoutActivity` tests.

## Implementation references

- Form: `components/modals/LogCardioModal.tsx`; picker data: `utils/activityCatalogue.ts`; custom activities: `database/services/CustomActivityService.ts`, `database/services/ActivityUsageService.ts`; energy: `utils/activityEnergy.ts`, `utils/cardioEnergy.ts`; labels/layout: `components/modals/PickerFieldSurface.tsx`, `components/theme/StepperInlineInput.tsx`, `utils/fitText.ts`.
- Write path: `database/services/CardioLogService.ts` (`logCardioSession`, `updateCardioSession`).
- Display and detail: `utils/cardioFormat.ts`, `components/workout/CardioSummaryCard.tsx`, `components/modals/PastWorkoutDetailModal.tsx`, `components/modals/WorkoutSessionHistoryModal.tsx`.
- Health mapping: `utils/healthWorkoutActivity.ts`.
- Rules: `data/rules/training.json` (`activity` sports, MET table, limits) and `utils/rules/training.ts`.

## Gotchas

- Intended: the walk or run form starts with distance and duration at 0, shown blank, not a sample distance or time.
- Intended: a cardio log has no sets and is never given a fake set; only built-in walk/run get the catalogue exercise row.
- Intended: a custom activity using a walk/run drawing is distinguished from built-in walk/run by its stored `effort` and uses the sport MET estimate.
- Intended: the estimated energy is not added to the daily balance; the opt-in activity target nets app estimates separately.
- Intended: provenance is explicit in stored columns, never inferred from numeric equality; legacy rows with null provenance are never rewritten and stay supplied.
- Observed: `CardioLogService` writes the Health Connect record after the local save and only logs a warning and a handled error on failure; the log stays saved. Check the health-integrations page for the platform details.
- Observed: the walk/run estimate assumes level ground and gross energy; a watch figure always wins.
- Observed: the start date/time equal-height rule and label wrapping were verified by source/layout wiring and DOM tests, not measured on screen.

## Verification status

- Source: inspected the form, picker, custom activity and usage services, the energy utilities, the service and the history/detail components.
- Tests: modal, detail, layout, service, picker, energy and provenance tests exist (see Frontmatter); no end-to-end driver.
- Runtime: not exercised.
