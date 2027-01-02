---
id: workout-history
title: Workout history
summary: Browse, filter, open, log, edit and delete finished workouts, mark rest days on the calendar and import past training from Strong, Hevy or FitNotes CSV files.
area: workouts
platforms: [android, ios, web]
status: shipped
keywords: [past workouts, history, past session, import workouts, strong, hevy, fitnotes, csv, undo import, edit workout, typed sets, set types, save as routine]
routes:
  - /app/workout/workouts
  - /app/workout/calendar
  - /app/workout/past-workout
  - /app/profile
sources:
  - app/app/workout/calendar.tsx
  - components/workout/calendar/*.ts*
  - app/app/workout/past-workout.tsx
  - components/workout/pastWorkout/*.tsx
  - database/services/PastWorkoutService.ts
  - utils/pastWorkout.ts
  - components/profile/ProfileFeed.tsx
  - components/profile/ProfileFeedCard.tsx
  - database/repositories/TrainingProfileRepository.ts
  - components/modals/EditWorkoutMetadataModal.tsx
  - components/modals/WorkoutMusclesModal.tsx
  - components/modals/PastWorkoutsHistoryModal.tsx
  - components/modals/PastWorkoutsHistoryFilterMenu.tsx
  - components/modals/PastWorkoutDetailModal.tsx
  - components/modals/PastWorkoutBottomMenu.tsx
  - components/modals/EditPastWorkoutDataModal.tsx
  - components/modals/WorkoutSessionHistoryModal.tsx
  - components/modals/WorkoutImportModal.tsx
  - components/modals/DataSettingsModal.tsx
  - components/modals/CreateWorkoutModal.tsx
  - components/WorkoutHistorySetRow.tsx
  - components/WorkoutHistoryExerciseItem.tsx
  - utils/workoutImport/
  - database/services/WorkoutImportService.ts
  - hooks/useWorkoutHistory.ts
  - hooks/usePastWorkoutDetail.ts
  - database/repositories/TrainingStatsRepository.ts
  - utils/workoutDetail.ts
  - utils/workoutDuration.ts
  - utils/trackingFormat.ts
  - utils/exerciseTracking.ts
  - utils/exerciseRecords.ts
  - utils/trainingStats/volume.ts
tests:
  - components/workout/calendar/__tests__/
  - components/workout/pastWorkout/__tests__/
  - utils/__tests__/pastWorkout.test.ts
  - utils/__tests__/pastWorkoutDst.test.ts
  - database/services/__tests__/PastWorkoutService.integration.test.ts
  - components/profile/__tests__/ProfileFeedCard.dom.test.tsx
  - components/modals/__tests__/EditPastWorkoutDataModal.dom.test.tsx
  - components/modals/__tests__/PastWorkoutDetailDelete.dom.test.tsx
  - components/modals/__tests__/PastWorkoutBottomMenu.dom.test.tsx
  - components/__tests__/WorkoutHistoryExerciseItem.dom.test.tsx
  - database/services/__tests__/WorkoutImportService.test.ts
  - database/__tests__/workoutPause.test.ts
  - utils/workoutImport/__tests__/
  - hooks/__tests__/useWorkoutHistory.test.ts
  - utils/__tests__/workoutHistory.test.ts
  - components/modals/__tests__/WorkoutSessionHistoryModalPreview.dom.test.tsx
  - utils/__tests__/workoutDetail.test.ts
  - utils/__tests__/trackingFormat.test.ts
  - utils/__tests__/workoutDuration.test.ts
  - utils/__tests__/exerciseRecords.test.ts
testIds: [workout-notes, profile-feed, profile-feed-more, calendar-older, calendar-legend, calendar-day-detail, calendar-day-empty, calendar-log-past, calendar-rest-toggle, calendar-streak, calendar-goal, past-workout-header, past-workout-source, past-workout-with-routine, past-workout-repeat, past-workout-scratch, past-workout-when, past-workout-started, past-workout-continue, past-workout-save, past-workout-add-exercise]
tables: [workout_logs, workout_log_exercises, workout_log_sets, exercises, user_metrics, rest_days]
related: [workout-library, workout-session, exercise-library, data-management, sharing-and-transfer, progress-analytics, profile]
runtime: []
---

# Workout history

## Overview

Every finished workout is kept as a session that a person can reopen. The history list shows date, active duration (paused time excluded), shown volume ("Est. vol": weight × reps of performed working sets via `shownVolumeKg`; body weight included for bodyweight types; warm-ups excluded, drop/failure included; time/distance add none; stored `total_volume` is not rewritten) and personal-record badges, with filters for type, duration, date range and muscle group. A session can be opened to read its sets (only the fields of each exercise's tracking type, with set type letters and values such as +kg, −kg, time or distance), edited afterwards, shared, saved as a routine when it was free, or deleted. A missed session can be logged later from its own route (`/app/workout/past-workout`, optional `date=YYYY-MM-DD`) with a routine, a repeated past workout or from scratch, and the calendar marks rest days. People with training logged elsewhere can bring it in from a Strong, Hevy or FitNotes CSV export, reviewed before saving, and undo an import later.

## Availability

- Platforms: Android, iOS and web. No platform sibling exists for these modals.
- The history list needs no permission. Import reads a picked file on this device; it is not uploaded.
- The import entry is in Settings → Data (`DataSettingsModal`, "Import workouts": subtitle "From Strong, Hevy or FitNotes"). The What's new tour can also open the import (`WhatsNewModal` renders `WorkoutImportModal`).
- Editing a finished workout is always available; there is no gate.
- Mirroring to Health Connect or HealthKit is not part of this feature.

## Sub-features

- Duplicated workout logs get a default name using the current app language.

- `history-list`: "Workout history" with search ("Search sessions..."), load-more paging and an end state.
- `filters`: "Filter workouts" with workout type (All types, Strength, Cardio, HIIT, Yoga), minimum duration, date range (Last 30 days, Last 90 days, All time) and muscle group (multi-select). "Reset" and "Apply filters".
- `profile-feed`: Profile lists finished workouts, five at a time with "See more": date, duration, volume (distance for cardio), records and up to three exercises. Tap opens the detail; the ⋮ opens it with its menu. Volume is shown volume (`shownVolumeKg`) in the account unit. Cardio activities show name, icon, duration and optional distance with no records/volume.
- `calendar`: Profile → "Calendar" shows a summary card with the goal-based week streak and weekly goal (a Goal cell without a goal opens the fitness goals sheet), month cards with strength, sport and rest marks and a legend, and an inline selected-day detail with duration and shown volume, sport time/distance, "Log a past workout" (`/app/workout/past-workout?date=YYYY-MM-DD`, today and past) and a mark/unmark rest day button (future days allowed). Months show four at a time with "See earlier months" and start on the saved week start; weeks are seven equal cells with capital weekday letters. A workout wins over a rest mark (stored but hidden; removing it is still offered). Rest days never break or feed the streak, the current week does not break it, and goal changes apply from this week while past weeks keep stored goals. Month counts cover finished strength workouts only; day lists show cardio and sport too. Goal periods come from `ExerciseGoalService.getConsistencyGoals` via `weekStreak` and `useWeekStart`.
- `past-workout`: `/app/workout/past-workout` (optional `date=YYYY-MM-DD`, else today): "What did you do?" offers a routine, repeat another workout with the same performed values, or from scratch; one "When" card holds Started and embedded Duration (past days default to the last completed strength workout's start hour or 18:00; today never ends in the future), then the existing `EditPastWorkoutDataModal` editor. Today or past only: future times and active-workout overlap are rejected without touching it; finished-workout overlap warns and still saves. Drafts stay unsaved until "Save workout"; leaving with changes asks to discard. Saving writes one finished workout (log, log exercises, performed sets) in one batch with real start, end, timezone, stored volume and calories and the automatic Health Connect write; it touches no active-workout, progression, clock, rest, notification or rating state. Draft volume uses count-both `shownVolumeKg`.
- `cardio-logs`: cardio activities show name, icon, duration and optional distance, with no volume, muscles or records; detail Edit opens `LogCardioModal` for cardio logs and delete still works.
- `session-detail`: `PastWorkoutDetailModal` shows total time (active, paused time excluded), shown volume (weight × reps of performed working sets; count both dumbbells doubles it for eligible exercises; body weight included for bodyweight types, no volume for time/distance; stored `total_volume` is not rewritten), calories, and per-exercise sets with only the fields their tracking type uses (weight × reps, weight, +kg, −kg, reps, time, distance), set type letters (Warm-up, Drop set, To failure), partials and RIR ("Unrated" when the set has no rating), plus any individual set notes. Old performed sets of a retyped exercise without its typed values show weight × reps. Share is inside this view.
- `edit-finished`: "Edit" on a session opens `EditPastWorkoutDataModal` to change sets and exercises after the fact; each row edits the fields of its exercise's tracking type with per-type validation, while legacy performed sets stay weight/reps and are saved without inventing time/distance. Adding a set copies only the visible fields; hidden set type and set note are never copied.
- `delete`: the session menu (`PastWorkoutBottomMenu`, "Manage this workout") has Delete, which asks "Delete this workout?" first and then removes the session. It is offered wherever the session is opened from the history list or Home; the coach chat and the post-workout summary open the same detail without it.
- `save-as-routine`: a free workout's detail menu (`PastWorkoutBottomMenu`) offers "Save as routine", which opens the routine editor prefilled from the session without saving until the person saves.
- `import-csv`: `WorkoutImportModal` reads a Strong, Hevy or FitNotes CSV file or pasted text, asks for kg or lb when the file does not say, matches exercise names, and imports sessions. Set comments stay on the original sets rather than being merged into exercise notes. A timed set keeps reps 0, stores `duration_s`/`distance_m` when the file has them, and still notes the time/distance; an imported set with no RPE is unrated, never RIR 0.
- `import-undo`: "Undo import" on an earlier import removes its sessions. Custom exercises created during the import stay.

- `short-session-history`: a workout started from the preview with a quick or time-budget option is logged with its own session name and the sets actually performed, not the full template prescription.

## User navigation

- Workouts tab → header menu → "Workout history" (`workouts.history.title`). The modal opens over the Workouts screen.
- Home also opens the same history modal (`PastWorkoutsHistoryModal` in `app/app/(tabs)/index.tsx`).
- Profile → the "Workouts" feed, or Profile → Dashboard → "Calendar" (`/app/workout/calendar`). Both are hidden or locked while workouts are locked.
- Settings → Data → "Import workouts" opens the import. Settings is reached from the bottom bar's Settings destination.
- History modal → "Log a past workout" pushes `/app/workout/past-workout` (hidden in single-template history); the calendar day detail's "Log a past workout" adds `?date=YYYY-MM-DD` for the selected local day.
- Calendar: tap any day (future included) for its detail; "Mark a rest day" / "Remove rest day" toggles it; tap a workout row for its detail.
- In the history list, tap a session to open its detail; the menu has Delete (and "Save as routine" for a free workout). Back closes the sheet.
- Visible names: "Workout history", "Search sessions...", "Filter workouts", "Apply filters", "Reset", "Load more", "Import workouts", "Choose a file", "Paste text instead", "Undo import", "Import {{count}} sessions", "Save as routine", "Log a past workout", "What did you do?", "With a routine", "Repeat another workout", "From scratch", "When", "Started", "Duration", "Continue", "Choose a routine", "Choose a workout", "Save workout", "Change time", "Mark a rest day", "Remove rest day", "No workouts this day", "No goal".
- Leave the import with "Done" on its summary, or close it. Leave the past-workout route with Back (it asks to discard changes).

- From a past workout's detail sheet, the edit-time action opens `EditWorkoutMetadataModal` (total time and start time), and the muscles view opens `WorkoutMusclesModal` with the muscles worked and the rep motion.

## User journeys

1. Browse history. Workouts tab → header menu → "Workout history". Sessions appear newest first. "Load more" fetches older ones.
2. Search. Type in "Search sessions...". Non-matching text shows "No workouts found matching your search." and a `Create "{name}"` button, which opens Create workout with the name filled in. That button is not offered in the history of a single template.
3. Filter. "Filter workouts" → choose a type, a minimum duration and a date range → "Apply filters". "Reset" clears them. A range with no sessions shows "No workouts in this date range." with a "Show all time" button that widens the date range to All time and keeps the other filters.
4. Open a session. Tap it. The detail shows its sets with their type fields and set letters; old sets of a retyped exercise without typed values show weight × reps; an unrated set reads "Unrated".
5. Edit a session. Open it → "Edit" → change a set → "Save changes" (pinned at the bottom). Each set's weight is a stepper: tap the number to type it, or step by 1. It shows at most 1 decimal in pounds and 2 in kilograms, and a weight left untouched is saved with its exact stored value; reps, time, distance, partials, rest and RIR stay numeric/time inputs relevant to the type. The list and totals update. Saving recalculates the session's total volume and (for non-cardio sessions) estimated calories burned.
6. Delete a session. Open it → the menu → Delete → confirm "Delete" in "Delete this workout?". The detail closes and the session disappears from the list and history totals; Cancel keeps it.
6a. Save as routine. Open a free workout → the menu → "Save as routine" → the routine editor is prefilled with its name and performed sets → Save. The workout stays in history; closing without saving creates nothing.
6b. Duration excludes pause. A session paused during training shows its active time in the list and detail, not the wall-clock span.
7. Import from a Strong or Hevy export. Settings → Data → "Import workouts" → "Choose a file" (or "Paste text instead") → pick the export. If the file does not say whether weights are kg or lb, "Is this file in kg or lb?" asks first → "Continue".
8. Review. The review lists new sessions ("Import {{count}} sessions") and exercise names. A name with several possible matches shows "Needs your choice" with "Choose exercise", "Create as custom" or "Skip". "Remember this name" keeps a choice for future imports. Import stays disabled until every name is settled.
9. Import. Tap "Import N sessions". Progress reads "Importing {{done}} of {{total}} sessions". The summary shows the result with "Done" and "Undo this import".
10. Re-import the same file. Sessions already present are reported as "Already here" and not duplicated.
11. Undo. Settings → Data → Import workouts → past imports list → "Undo" on the entry (confirm "Undo this import?" with "Undo import"). Its sessions are removed; custom exercises stay.
12. Failure. A file that is not a recognised export shows the file error and "Retry"; a failed save keeps your choices ("The import couldn't be saved. Your choices are still here, so you can try again.").
13. Log a past workout. Calendar day detail or History → "Log a past workout" → routine, repeat or from scratch → Started/Duration → "Continue" → enter sets → "Save workout". Invalid duration, future time, active overlap and empty sets show their error and save nothing; finished overlap warns; success shows "Workout saved" and returns to Calendar (or the previous screen). Changing the time after entering sets warns again.
14. Mark a rest day. Calendar → tap a day → "Mark a rest day" (future allowed). With a workout that day the workout mark wins and no rest mark shows, and the button still says "Remove rest day". A failed save shows "Could not save the rest day. Try again."

## Programmatic interaction

- Routes: `/app/workout/workouts` (history/import modals; web `dist/app/workout/workouts.html`), `/app/workout/calendar`, and `/app/workout/past-workout` with optional `?date=YYYY-MM-DD` (selected local day, else today); both are in `tests/layoutAudit/routes.ts`.
- `testID`s: `workout-notes` (session notes in `PastWorkoutDetailModal`), `profile-feed`, `profile-feed-<id>`, `profile-feed-menu-<id>`, `profile-feed-more`, `calendar-older`, `calendar-day-<yyyy-MM-dd>`, `calendar-month-<yyyy-MM>`, `calendar-legend`, `calendar-streak`, `calendar-goal`, `calendar-day-detail`, `calendar-day-empty`, `calendar-workout-<id>`, `calendar-log-past`, `calendar-rest-toggle`; past-workout: `past-workout-header`, `past-workout-source`, `past-workout-with-routine`, `past-workout-repeat`, `past-workout-scratch`, `past-workout-when`, `past-workout-started`, `past-workout-continue`, `past-workout-save`, `past-workout-add-exercise`, `past-workout-template-<id>`, `past-workout-repeat-<id>`; otherwise use visible text from `lang/locales/en-us/pastWorkoutHistory.json`, `profileHome.json` and `workoutImport.json`.
- The fixtures `tests/fixtures/strong-export.csv` (used by the app-store screenshot suite) is a real Strong export for file-picker tests.
- `components/modals/ImportWorkoutsModal.tsx` is referenced only by the test modal fixture (`app/app/test/modals.tsx`); the Settings and What's new entries use `WorkoutImportModal`.

## Verification

- Import: each new session is one `workout_logs` row with `import_source` (strong, hevy or fitnotes), `import_batch_id` and `import_key` set. Its sets are in `workout_log_sets` with `completion_status` = `performed`; timed sets store `duration_s`/`distance_m` when the file had them.
- Re-importing the same file adds no `workout_logs` rows with the same `import_key`.
- Undo: the batch's `workout_logs` rows are soft-deleted (`deleted_at` set); exercises created during the import stay in `exercises`.
- Delete a session: `workout_logs.deleted_at` is set, and so is `deleted_at` on its `workout_log_exercises` and `workout_log_sets`; reload and the list no longer shows it. Cancel in the dialog changes nothing.
- Edit a session: save a changed set, then return to the still-open list. Its shown volume (from the saved working sets) and calories use the saved values without reopening History; already loaded pages remain available. A legacy performed set saves without adding typed values. Adding a set copies only weight, reps and other visible fields, never a hidden set type or note.
- Past workout: Save writes one `workout_logs` row (real `started_at`, `completed_at`, `timezone`, stored volume and calories) plus its `workout_log_exercises` and performed `workout_log_sets` in one batch; nothing is written before. Future start/end or active overlap is rejected without touching the active log; finished overlap only warns. It is never the active workout, writes no progression state, and counts in history, statistics, records, streak and calendar by start date. Health Connect uses real start/end and failure never rolls back the saved workout. Duration is elapsed milliseconds across local DST changes.
- Calendar: a rest day is one live `rest_days` row (one per local day); unmark soft-deletes it. The summary card shows the shared `weekStreak` and weekly goal; a goal change applies from its week, past weeks keep stored goals, and no goal falls back to one strength workout per week. Month counts cover finished strength workouts only; day lists include cardio and sport. Loading and error-with-retry cover workouts, rest days and goals.
- Duration: list, detail, profile feed and totals compute `completed_at - started_at - paused_ms` (`workoutDurationMs`), never the paused wall-clock span.
- Typed sets and set types: detail and editor show only the exercise type's fields; old performed sets lacking typed values fall back to weight × reps; set letters come from translations and change a set's totals at once.
- Save as routine: prefilled from performed sets (skipped sets left out; warm-ups kept), name/notes/rests/superset groups carried; no row is written until Save.
- Units: an imported file's weight is converted to kilograms for storage; the chosen unit is shown back in the history using the account setting.
- Automated coverage: `WorkoutImportService.test.ts` and `utils/workoutImport/__tests__/` cover parsing, matching, commit and undo; `useWorkoutHistory.test.ts` the list hook; `workoutDetail.test.ts`, `trackingFormat.test.ts`, `workoutDuration.test.ts`, `exerciseRecords.test.ts` and `WorkoutHistoryExerciseItem.dom.test.tsx` typed sets/durations/records; `EditPastWorkoutDataModal.dom.test.tsx`, `PastWorkoutDetailDelete.dom.test.tsx` and `PastWorkoutBottomMenu.dom.test.tsx` detail/edit/delete/save-as-routine UI; `workoutPause.test.ts` pause arithmetic. No automated test drives the list or the import sheet end to end.

## Implementation references

- Screens and modals: `components/modals/PastWorkoutsHistoryModal.tsx` (list), `components/modals/PastWorkoutDetailModal.tsx` (detail), `components/modals/EditPastWorkoutDataModal.tsx` (edit), `components/modals/PastWorkoutBottomMenu.tsx`, `components/modals/PastWorkoutsHistoryFilterMenu.tsx`, `components/modals/WorkoutSessionHistoryModal.tsx`, `components/WorkoutHistorySetRow.tsx`, `components/WorkoutHistoryExerciseItem.tsx`, `app/app/workout/calendar.tsx`, `components/workout/calendar/`, `app/app/workout/past-workout.tsx`, `components/workout/pastWorkout/`, `database/services/PastWorkoutService.ts`, `utils/pastWorkout.ts`, `components/profile/ProfileFeed.tsx`, `components/modals/CreateWorkoutModal.tsx`.
- Streak, goals and rest days: `utils/trainingProfile.ts` (`weekStreak`, `presentWeeklyGoal`, `goalSessionsForWeek`), `utils/weeklyWorkoutProgress.ts` (`countStrengthWorkoutsInWeek`), `hooks/useWeekStart.ts`, `hooks/useConsistencyGoals.ts`, `hooks/useRestDays.ts`, `database/services/RestDayService.ts`, `database/services/ExerciseGoalService.ts` (`getConsistencyGoals`), `database/repositories/TrainingStatsRepository.ts`.
- Typed sets and duration: `utils/exerciseTracking.ts`, `utils/trackingFormat.ts`, `utils/workoutDuration.ts`, `utils/exerciseRecords.ts`, `hooks/usePastWorkoutDetail.ts`.
- Import: `components/modals/WorkoutImportModal.tsx` (wizard), `database/services/WorkoutImportService.ts` (`commit`, undo), `database/services/WorkoutAnalytics.ts` (record badges), `utils/workoutImport/` (`csv.ts`, `sources.ts`, `rows.ts`, `sessions.ts`, `exerciseMatch.ts`, `foreignExerciseNames.ts`, `importKey.ts`, `commitPlan.ts`).
- Identity: `workout_logs.import_key` (a hash of the file's own date text and workout name).

## Gotchas

- Intended: importing the same file twice does not duplicate sessions, because identity is `import_key`. Only live logs block a re-import, so a session deleted by hand can come back.
- Intended: a name with no choice is skipped at commit; Import stays disabled until every name is settled.
- Intended: a FitNotes file has no time of day; sessions sit at local noon.
- Intended: a timed set without reps keeps reps at 0, stores its time/distance in `duration_s`/`distance_m` when the import has them and still adds the time/distance to the exercise note; none of it is read as reps.
- Intended: an old performed set of a retyped exercise lacking its type's values (a plank logged as 60 reps) shows and counts as weight × reps; old reps are never treated as seconds or converted.
- Intended: an imported set with no RPE is unrated, never RIR 0.
- Intended: a pause excludes paused time from duration in history, detail, profile, summary and coach texts; running rest/work timers freeze.
- Intended: "Save as routine" filters out skipped sets and keeps performed sets including warm-ups; the editor saves nothing until Save.
- Intended: closing the sets editor (the X, back or the footer's cancel) after a set was changed, added or removed asks "Discard your changes?" (`useDiscardGuard`, compared with the sets it opened with); an untouched editor closes at once and "Save changes" never asks.
- Intended: the past-workout editor's weight uses `StepperInput`, so a converted value is never shown at full length (it once read 176.3698097…); only a weight the person changes is rewritten.
- Intended: search checks older history pages until the full result set is known; type and muscle filters continue paging through empty batches so a later matching workout is not hidden.
- Intended: cardio pace in the history list uses the workout's elapsed seconds, including seconds beyond whole minutes.
- Intended: cardio activities show name, icon, duration and optional distance and no volume, muscles or records; detail Edit opens `LogCardioModal` for cardio logs and delete still works. Month counts in the calendar exclude cardio while the day list still shows them.
- Intended: undo removes only one import batch's sessions.
- Intended: every visible volume in history, detail, preview/share, profile feed/chart, Data log workout list, past workouts and yearly review is shown volume from performed working sets (`shownVolumeKg`), doubled by Count both dumbbells only for eligible dumbbell/kettlebell weight-and-reps exercises; stored `total_volume`, Health Connect payloads, typed weight, weight/1RM records, strength level and progression keep their old values.
- Intended: soft-deleted exercises keep their name, tracking type, equipment and muscles in history, the preview/share modal, Data log workout list and statistics, so they agree with the workout summary and profile feed.
- Observed: the list/detail show set type letters (Warm-up, Drop set, To failure; translated) and only typed fields; old sets stay as saved without rewriting stored `total_volume`.
- Intended: calendar and past-workout setup use one card per section with grouped rows; "When" holds Started and embedded Duration. Past days default to the last completed strength workout's start hour or 18:00; today keeps start + duration no later than now. Saving a cold-opened past-workout screen goes to Calendar. Calendar's Goal without a goal opens `GoalsManagementModal` (fitness). Rest days never feed or break the streak; a workout on a rest day hides the rest mark but keeps the row; goal changes apply from their week and past weeks keep stored goals.
- Intended: the routine menu (`WorkoutDetailsMenu`) starts with Start; the past-workout picker is nested in its host.
- Observed: `components/modals/ImportWorkoutsModal.tsx` exists and is imported only by the test modal fixture (`app/app/test/modals.tsx`); no production screen opens it, so it is fixture-only code.
- Observed: the history list reads each session's stored values; I did not confirm the exact sort key beyond "newest first" shown by the copy.

## Verification status

- Source: read for the history, detail, edit, delete, import, calendar and past-workout components and services, plus the streak and rest-day modules.
- Tests: import service and parser tests exist; past-workout unit/DST/integration/flow and calendar grid/DOM tests cover the new flows; no test drives the history list or import sheet end to end.
- Runtime: not exercised.
