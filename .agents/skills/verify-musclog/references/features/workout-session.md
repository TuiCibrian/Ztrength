---
id: workout-session
title: Workout session
summary: Log sets during a live workout with typed fields, set types, pause, records, rest and work timers, starting targets, swaps, warm-ups and a summary.
area: workouts
platforms: [android, ios, web]
status: shipped
keywords: [log set, live workout, rest timer, reps, weight, finish workout, guided, inline, progression, set types, tracking type, pause, records]
gates: [workout_autonomy]
routes:
  - /app/workout/workout-session
  - /app/workout/workout-summary
sources:
  - components/workout/ExerciseNotesSheet.tsx
  - app/app/workout/workout-session.tsx
  - app/app/workout/workout-summary.tsx
  - components/workout/WorkoutTrainingView.tsx
  - components/workout/RestAlertsPrompt.tsx
  - components/workout/session/
  - components/modals/EndWorkoutModal.tsx
  - components/modals/ReplaceExerciseModal.tsx
  - components/modals/AddExercisesModal.tsx
  - components/modals/ReorderExercisesModal.tsx
  - utils/exerciseReorder.ts
  - database/services/WorkoutService.ts
  - components/modals/SessionFeedbackModal.tsx
  - components/modals/WorkoutSettingsModal.tsx
  - components/modals/WorkoutOptionsModal.tsx
  - components/theme/QuietButton.tsx
  - hooks/useRestBarState.ts
  - hooks/useDurationLabel.ts
  - utils/durationParts.ts
  - components/modals/WorkoutSessionOverviewModal.tsx
  - components/workout/PlatedSessionOverview.tsx
  - database/services/WorkoutSessionService.ts
  - database/services/WorkoutProgressionService.ts
  - database/services/WorkoutLogExerciseService.ts
  - hooks/useWorkoutSessionController.ts
  - utils/setAdjustment.ts
  - utils/restTimer.ts
  - utils/workTimer.ts
  - components/workout/CreateExerciseButton.tsx
  - hooks/useCreatableExercises.ts
  - utils/setPrescription.ts
  - components/workout/WorkoutSessionInsights.tsx
  - hooks/useWorkoutFueling.ts
  - hooks/useSessionTotalTime.ts
  - hooks/useWorkTimer.ts
  - utils/activeWorkoutStorage.ts
  - utils/workoutSummaryHaptic.ts
  - utils/workoutCalculator.ts
  - utils/workoutDuration.ts
  - utils/exerciseTracking.ts
  - utils/trackingFormat.ts
  - utils/exerciseRecords.ts
  - utils/routineDiff.ts
  - hooks/useWorkoutSessionState.ts
  - hooks/useSessionRecords.ts
  - services/RecordCueService.ts
  - components/workout/RoutineUpdateSheet.tsx
  - components/modals/CreateWorkoutModal.tsx
  - database/services/WorkoutTemplateService.ts
tests:
  - components/modals/__tests__/AddExercisesModal.dom.test.tsx
  - components/modals/__tests__/ReorderExercisesModal.dom.test.tsx
  - utils/__tests__/exerciseReorder.test.ts
  - database/services/__tests__/addExercisesToSession.integration.test.ts
  - database/services/__tests__/arrangeSessionExercises.integration.test.ts
  - hooks/__tests__/useWorkoutSessionController.test.ts
  - utils/__tests__/workoutSummaryHaptic.test.ts
  - database/services/__tests__/WorkoutSessionService.test.ts
  - database/services/__tests__/WorkoutProgressionService.test.ts
  - database/services/__tests__/WorkoutLogExerciseService.test.ts
  - components/workout/session/__tests__/SessionVoiceRow.dom.test.tsx
  - components/workout/session/__tests__/sessionModel.test.ts
  - components/workout/session/__tests__/setDraft.test.ts
  - components/workout/session/__tests__/RestGame.dom.test.tsx
  - components/workout/session/__tests__/InlineSetRow.dom.test.tsx
  - components/workout/session/__tests__/RestTimerBar.skin.dom.test.tsx
  - hooks/__tests__/useRestBarState.test.ts
  - utils/__tests__/durationParts.test.ts
  - hooks/__tests__/useWorkoutFueling.test.ts
  - hooks/__tests__/useSessionTotalTime.test.ts
  - hooks/__tests__/useWorkTimer.test.ts
  - utils/__tests__/activeWorkoutStorage.test.ts
  - utils/__tests__/workoutCalculator.test.ts
  - utils/__tests__/workoutDuration.test.ts
  - utils/__tests__/exerciseTracking.test.ts
  - utils/__tests__/exerciseRecords.test.ts
  - utils/__tests__/trackingFormat.test.ts
  - utils/__tests__/routineDiff.test.ts
  - utils/__tests__/setPrescription.test.ts
  - utils/__tests__/workoutSetCompletion.test.ts
  - hooks/__tests__/useSessionRecords.test.ts
  - hooks/__tests__/useWorkoutSessionController.pause.test.ts
  - hooks/__tests__/useWorkoutSessionState.test.ts
  - hooks/__tests__/useWorkoutSessionNotifications.test.ts
  - database/__tests__/trackingModelV52.test.ts
  - database/__tests__/workoutPause.test.ts
  - database/services/__tests__/previousSource.integration.test.ts
  - database/services/__tests__/WorkoutTemplateRoutineUpdate.integration.test.ts
  - components/workout/__tests__/sessionTotalsBodyWeight.test.ts
  - components/workout/__tests__/workTimerDropRest.test.ts
  - components/workout/__tests__/RoutineUpdateSheet.dom.test.tsx
  - components/workout/session/__tests__/PauseSheet.dom.test.tsx
  - components/workout/session/__tests__/RecordNotice.dom.test.tsx
  - components/workout/session/__tests__/SetTypeSheet.dom.test.tsx
  - components/workout/session/__tests__/SetDetailsSheet.dom.test.tsx
  - components/workout/session/__tests__/InlineSessionHeader.dom.test.tsx
  - components/workout/session/__tests__/SessionTopBar.dom.test.tsx
  - components/workout/session/__tests__/setTableLayout.test.ts
  - components/workout/session/__tests__/VoiceLogSetSheet.dom.test.tsx
testIds: [session-rest-timer, session-work-timer, session-voice-button, voice-log-set-sheet, voice-log-set-save, set-adjustment-notice, set-adjustment-revert, replace-now, replace-reason-step, progression-why, guidance-why, rest-timer-settings, exercise-actions-more, inline-session-header, session-timer-toggle, session-duration-button, session-stat-duration, session-stat-volume, session-stat-sets, exercise-menu, exercise-notes, exercise-rest, rest-duration-minus, rest-duration-value, rest-duration-plus, add-exercises-submit, reorder-done, pause-sheet-elapsed, pause-sheet-paused-for, pause-sheet-continue, set-type-normal, set-type-warmup, set-type-drop_set, set-type-failure, set-type-details, set-type-remove, record-notice, routine-update-confirm, routine-update-leave, routine-update-changes]
settings: [workout_autonomy, previous_column, auto_start_rest_timer, rest_timer_haptics, rest_haptic_strength, rest_alert_sound, rest_heads_up_seconds, rest_game, record_notices, record_sound, workout_view, default_rest_seconds]
tables: [workout_logs, workout_log_exercises, workout_log_sets]
related: [workout-library, workout-history, exercise-library, notifications, weekly-review, devices-bluetooth, statistics, muscle-sets]
runtime: []
---

# Workout session

## Overview

The live screen where a person does a workout: for each exercise they see the planned sets, fill only the fields of its tracking type, pick a set type, pause, log and rest. Musclog starts each exercise from last session (more load, more reps, a deload, or the plan), says so when it changed a number, shows a record notice and cup when a set beats history, and saves each set as completed. Finishing shows a summary and, when a routine changed, an offer to update it.

## Availability

- Platforms: Android, iOS and web. The screen has no platform sibling. The rest-over alert prompt skips web (`Platform.OS === 'web'` in `components/workout/RestAlertsPrompt.tsx`), so web shows the on-screen timer only.
- No permission is needed. Rest and work timers are local. Notifications for rest-over need the notification permission, asked in context after the first completed set.
- Automatic starting targets follow the setting `workout_autonomy`: `suggest` (default) progresses from history; `manual` copies the plan. A chosen Weekly Review repeat or lighter week still applies under `manual`.
- The rest game is opt-in (`rest_game`, default off) and appears only while resting.
- Only one workout may be in progress; starting another while one is active is refused with "You already have a workout in progress. Resume or discard it first."

- A time-budget or quick session counts toward the next workout: its loads and reps carry forward, but its smaller set count does not reduce the sets the next full workout asks for.

## Sub-features

- Retro styling: In both Retro themes the Guided header has an outlined pink progress meter, exercise headings use the display face, set progress is plated and the current set is outlined in yellow; completion buttons are tactile plated keys and guided set badges are yellow slabs. Work-timer numerals also use the display face. The guidance panel uses a colored slab and the exercise actions use plated keys. Secondary session buttons (Guided's "Finish workout" mid-session and "Reopen set for correction") render as plated colored slabs with tilted icon stickers and the display face.

- `tracking-types`: shows only the fields of the exercise's type (weight/reps, +kg, -kg, reps only, time `m:ss`/`h:mm:ss`, work-timer start, distance) with per-type validation; old performed sets lacking its values show/count as weight × reps (reps never become seconds), planned/skipped sets use the type; old routine targets show an empty time; calories use time sets' duration; charts, 1RM goals and strength levels skip time/distance sets; text/coach/routine shares name typed values; shown weights are typed, weights follow the exercise unit and totals the account unit; live totals use shown volume, null keeps v8.
- `inline` view (the default, setting `workout_view`): the list view. Exercises run edge to edge with a photo, name, menu button, note line, rest line and a row per set. Type the fields of its tracking type and tap the check to log. "Previous" repeats the previous numbers. Done rows are green.
- `guided` view: one exercise at a time with large steppers for the same fields and "Complete set" (`GuidedCompleteButton`). Its top bar has the "Inline" / "Guided" switch. From the list view it is opened in Workout options ("Guided view").
- `inline-header`: leave (`trainingFlow.leaveWorkout`), workout name, a clock button (`session-timer-toggle`) and "Finish" (accessible name "Finish workout"). Below it: duration (tappable, `session-duration-button`; shows "Paused" while paused), volume (shown volume) and sets. Warm-ups are not counted.
- `exercise-menu`: the menu button (`exercise-menu`) opens "Why these weights", "Use the plan's" (only when it can be reverted), add or remove warm-up, "Swap exercise" (not once every set is resolved), "Notes", "Plate calculator" (bar-loaded exercises only), "Reorder exercises" and "Remove exercise". Item ids are `exercise-menu-` plus `guidance`, `revert`, `warmup`, `swap`, `notes`, `plates`, `reorder` or `remove`.
- `exercise-rest`: the rest line (`exercise-rest`) opens a sheet (`RestDurationSheet`) that changes the rest of the planned working sets of that exercise, in this session only (`WorkoutLogExerciseService.setPendingRest`).
- `fueling-tip`: the "Fueling insight" card at the end of the Inline list compares carbs logged before the workout with body weight; no weigh-in, no card.
- `rest-timer`: starts after each completed set when auto_start_rest_timer is on, except before a drop set of that exercise; otherwise "Start rest" is offered. Shows "Skip rest" and a heads-up before it ends. In the list view the bar shows only while resting (−15, time and +15, with "Skip" below them; tap the time for the full panel), after the clock button opens it, or always when auto-start is off.
- `work-timer`: counts a timed set separately from rest (`session-work-timer`); when it ends with auto-rest on, rest is not started if the next planned set of that exercise is a drop set.
- `rest-game`: an optional game shown while resting (`RestGame`).
- `effort-details`: optional RIR or RPE and partial reps for a set, in "Effort and details" (reached from the set type sheet's "Effort and note" row, or Guided's "Effort and details" row). Empty means unrated. The same sheet accepts optional notes specific to that set, including already completed sets; Done, Skip or dismissing the sheet saves them, and a failed save shows "Couldn't save the note. Please try again." with the sheet kept open (dismiss again to discard). Notes are shown beneath the set in Inline and Guided views.
- `progression-why`: "Why?" explains a target; "Why these targets?" sheet.
- `warm-ups`: "Add warm-up sets" / "Remove warm-ups". Warm-up sets show their translated letter and do not count as working sets.
- `replace-exercise`: "Replace" swaps an exercise for a substitute; the change stays in this session.
- `add-exercise`: "Add exercise" picks one or more exercises (`AddExercisesModal`, see [exercise-library](exercise-library.md)); each gets one planned set with a suggested weight and reps. In the list view the button sits at the end, with "Options" (Workout options) and "Discard workout".
- `reorder-remove`: "Reorder" (long press an exercise header in the list view, or "Reorder exercises" in its menu) drags exercises or removes them; a superset moves as one. Nothing is saved until "Done".
- `add-set`: "Add set" under an exercise (both views) copies its last working set (and its time/distance when typed). Once every set is done, Guided offers "Add set to {name}" for the last exercise.
- set-type-and-remove: tapping the set number opens a sheet with Normal, Warm-up, Drop set, To failure (each with its explanation), "Effort and note" (opens "Effort and details") and "Remove set". Guided has a "Set type" row. The routine editor uses the same sheet. Drop/failure sets show their translated letter and take no working number; warm-ups stay out of volume and records while drop/failure count; changing a finished set's type updates totals; a failure set gets 0 RIR only if unrated; no rest starts before a drop set; adding a set after a drop/failure adds a normal one. Remove works for any set in one transaction, asks first for a performed set, cannot remove the only set of an exercise, and a removed planned set lowers the remaining prescription count.
- `create-exercise`: searching in the add or swap sheet for a name that is not listed offers `Create "{name}"`; the new exercise comes back selected.
- `notes`: session note and per-exercise note ("Add note", "Save notes").
- `skip-set`: "Skip this set" (in "Effort and details", both views) skips at once and shows a "Set skipped" snackbar with "Undo". A skipped set's check button then reads "Undo skip" and puts the set back to planned; it never logs the planned numbers as performed. The voice command `skip_set` still asks "Skip this set?" first.
- `haptics`: logging a set gives one success tap once the save went through, re-opening a logged set a light tick and skipping a set a light tap; a failed save gives none. Finishing a workout gives a stronger pattern on the summary when the workout ended in the last 15 minutes, stronger still with a personal record; re-opening an older summary stays silent. All of it follows "Haptic feedback" in Appearance and home (see [appearance](appearance.md)); the rest countdown has its own settings.
- records: a working set that beats history shows a 4 s notice above the list (weight, least help, reps, best 1RM, set volume, longest time or distance) and a cup; no notice for a first set with no history, warm-ups or equal marks; cups persist. Settings → Workout settings → Records turns notices off (cups stay) and has its own record sound apart from the rest sound.
- `plate-calculator`: a sheet for loading a bar (`PlateCalculatorSheet`, `components/workout/PlateCalculatorSheet.tsx`, opened from `app/app/workout/workout-session.tsx`).
- `rir-quick-pick`: a quick "Reps left in the tank?" picker for a set's reps in reserve (`RirQuickPick`), in Guided view and the voice log sheet.
- `first-session-tip`: a one-time "How a session works" card with a "Got it" button (`FirstSessionTip`).
- `overview`: the "View overview" recovery action opens `WorkoutSessionOverviewModal`, titled "Workout in progress".
- `finish`: "Finish workout" → End workout sheet → "Finish and save" or "Finish and discard"; then the summary.
- `voice-commands`: hold-to-talk control (`WorkoutVoiceControl`, `session-voice-button`) beside "Complete set" in Guided view and above the rest bar in Inline view (on the right, or on the left when the profile's handedness is "Left"), shown only when the Smart routing model is installed and `data/workoutVoiceHead.json` holds a trained head, supporting in-session commands (`log_set` via `VoiceLogSetSheet`, `skip_set`, `next_exercise`, `rest_timer`, `session_note`) with fallback to general voice commands (see [voice-commands](voice-commands.md)).
- `summary`: `workout-summary` shows the total time with shown volume, calories and the record count, goal progress, one card per exercise with a personal record, the progression changes for next time, and at the end "Session feedback" (`SessionFeedbackModal`, "Submit feedback"), "Get AI feedback" (only while AI is set up), "Go home" and "Share summary". Phone and web draw the same component (`components/WorkoutSummaryCelebration.tsx`). After a skipped onboarding a setup card sits above those changes (see [onboarding](onboarding.md)).
- routine-update: after a saved workout that came from a routine and differs in sets, exercises, set types or exercise order, a non-dismissible sheet (`RoutineUpdateSheet`) lists the differences with "Update routine" and "Leave it as it was"; swaps, skipped sets, app-dropped sets and warm-up button sets are ignored; updating preserves rests, notes, supersets, rules, weekdays, plan membership and kept exercise ids in one transaction. A free workout's summary offers "Save as routine", opening `CreateWorkoutModal` prefilled (`sourceWorkoutLogId`).

## User navigation

- Start: Workouts tab → card's Start button, or Home's start action (see [workout-library](workout-library.md)). A started workout opens `/app/workout/workout-session`.
- Resume: Home or the Workouts tab shows "Resume workout" while a session is active (`trainingFlow.resumeWorkout`).
- Header: the list view has leave, the clock button and "Finish". The Guided top bar has leave, a tappable duration (pauses; shows "Paused · time"), a "More" control (`trainingFlow.actions.more`) and the view switch.
- Exercise actions: in the list view each exercise has a menu button; in Guided it has the "Warm-up", "Swap" and "Notes" chips. Actions for the whole workout are behind "Options" at the end of the list, or "More" in Guided.
- Set row: tap "Last time" to repeat it; tap the set number (`set-<id>-details`) for Normal, Warm-up, Drop set or To failure, "Effort and note" ("Effort and details") or "Remove set"; Guided has separate "Set type" and "Effort and details" rows.
- Settings for the session: "Workout settings" modal (`WorkoutSettingsModal`), with "When a workout starts" → "Suggest weights and reps", "Previous column" → "Any workout" or "This routine" (`previous_column`, default `any`: any workout shows each exercise's latest finished workout; this routine shows the last finished workout with the same `template_id` and exercise, or a dash if none, and tapping fills from that source while suggestions and progression still use all history), "Rest timer" → "Start automatically", "Haptic countdown", "Alert sound", "Heads-up before rest ends", "Rest game", "Records" → "Record notices", "Record sound".
- Leave: finish or discard from the End workout sheet, or leave with the leave arrow/back action. Leaving does not end the session; it is resumed from Home.
- Route params: `/app/workout/workout-session` reads its workout log from the route parameters; a missing or unknown id shows "Unable to load workout session. Please try again."

- Default rest (`default_rest_seconds`, Workout settings → Default rest) is the rest used for sets that do not name their own. `ExerciseNotesSheet` edits an exercise's note during a session.

## User journeys

1. Log a planned set (inline). Type the fields of its tracking type, tap the check; the set is saved and rest starts if auto-start is on and the next planned set is not a drop set.
2. Log a set (guided). Adjust the same fields with − and +, tap "Complete set".
3. Repeat last time. Tap "Last time" on a row; its numbers fill the draft from the selected Previous column source.
4. Effort. Tap the set number → "Effort and note", enter RIR (0–9) or RPE (1–10), tap Done; empty stays unrated.
4a. Set type. The same sheet picks Normal, Warm-up, Drop set or To failure and "Remove set"; drop/failure show their letter and count, warm-ups do not; To failure sets 0 RIR only when unrated; no rest before a drop set.
4b. Pause. Tap the duration in either header; closing stays paused, Continue resumes timers; finishing a set resumes first.
5. Invalid input. Clear a required field and tap the check: the field is outlined with its message (for weight, "Enter the weight you lifted (0 for bodyweight only)." and the set is not saved; time and distance ask for theirs).
6. Skip a set. Tap the set number → "Effort and note" → "Skip this set". The set is marked skipped at once and not counted as performed; "Set skipped" offers "Undo" for a few seconds, and the set's check button ("Undo skip") restores it to planned afterwards.
7. Rest. After a set the rest bar counts down. "Skip rest" ends it early. With auto-start off, tap "Start rest".
8. Starting target explained. An app-changed weight is marked, and the exercise shows one change line (for example "Up to … from last time's …"). Tap "Use the plan's" to restore the plan's numbers. "Why these weights" in the menu explains it; a "Needs attention" link shows only in that state.
9. Swap an exercise. Exercise menu → "Swap exercise" (Guided: "Swap") → pick a substitute → "Replace" confirm. Only the rest of this session changes; the saved workout keeps its exercise.
10. Add exercises. "Add exercise" → tap one or more → "Add {{count}} exercises" → each appears with one planned set. If one does not exist yet, search its name, tap `Create "{name}"`, pick the muscle and save.
10a. Reorder or remove. Long press an exercise → drag by its handle or name, or tap the red minus → "Done". Removing an exercise with completed sets asks "Remove exercise?" first.
11. One more set. "Add set" copies the last working set (with its time/distance when typed); "Remove set" from the set type sheet removes any set (asking first for a done one) and a removed planned set lowers the count.
12. Warm-ups. "Add warm-up sets" adds warm-up rows before the working sets; "Remove warm-ups" deletes them.
13. Finish. "Finish" → "Finish and save" → summary with sets and next changes; a changed routine offers "Update routine" or "Leave it as it was", a free workout offers "Save as routine".
14. Discard. "Discard workout" at the end of the list asks first, or use the End workout sheet → "Finish and discard". The log is deleted, the stored active workout and rest timer are cleared, and the screen returns to the Workouts tab.
15. Empty or unready state. With no current exercise the screen shows "Session data issue" and "View overview"; finishing or the overview recovers it.
16. Recovery after restart. Relaunch the app: "Resume workout" reopens the same sets, drafts and timers.

## Programmatic interaction

- Routes: `/app/workout/workout-session` and `/app/workout/workout-summary`. A session needs an active workout log in the database. The seeded progression fixture `/app/test/progression-flow` drives a real session (`playwright.progression.config.ts`).
- `testID`s present in the session files: `session-rest-timer`, `session-work-timer`, `session-voice-button`, `voice-log-set-sheet`, `voice-log-set-save`, `set-adjustment-notice`, `set-adjustment-revert` ("Use the plan's"), `inline-session-header`, `session-timer-toggle`, `session-duration-button`, `session-stat-duration`, `session-stat-volume`, `session-stat-sets`, `exercise-menu`, `exercise-notes`, `exercise-rest`, `rest-duration-minus`, `rest-duration-value`, `rest-duration-plus`, `replace-now`, `replace-reason-step`, `progression-why`, `guidance-why`, `rest-timer-settings`, `exercise-actions-more`, `pause-sheet-elapsed`, `pause-sheet-paused-for`, `pause-sheet-continue`, `set-type-normal`, `set-type-warmup`, `set-type-drop_set`, `set-type-failure`, `set-type-details`, `set-type-remove`, `record-notice`, `routine-update-confirm`, `routine-update-leave`, `routine-update-changes`. The `workout-notes` id belongs to the past-workout detail modal, not the live session (see [workout-history](workout-history.md)).
- Accessible names: "Complete set", "Undo skip" (the check button of a skipped set), "Start rest", "Skip rest", "Finish workout", "Leave workout", "Pause timer", "Paused", "Last time".
- Existing automation: `playwright.progression.config.ts` (see above); `hooks/__tests__/useWorkoutSessionController.test.ts`.

## Verification
- On a short screen, use the down arrow above the fixed buttons in the workout overview to reach the end. Check that the arrow disappears there.

- A logged set: `workout_log_sets` gains `completion_status` = `performed` with its tracking type's fields (unused typed fields 0); `workout_logs` unchanged until finish.
- An added set: one more row `planned` with `extra` in its prescription; sets after it move down one `set_order`; "Remove set" soft-deletes it, and removing a planned working set lowers `workingSetCount`.
- A skipped set has `completion_status` = `skipped` and adds no volume.
- Set types: `set_type` `normal`, `warmup`, `drop_set`, `failure`; warm-ups stay out of volume/records; failure gets 0 RIR only when unrated (`prescription.failureRir`); no rest before a drop set.
- Pause: `workout_logs.paused_at`/`paused_ms`; `workoutDurationMs` excludes paused time everywhere; running timers freeze and continue.
- Finish: `workout_logs.completed_at` set; summary lists sets and offers routine update/save-as-routine (nothing saved until confirmed).
- Discard: `workout_logs.deleted_at` set; Resume card disappears after reload.
- Automatic target: planned values change with a note; "Use the plan's" restores them (`adjustment_json`).
- Records: `record-notice` and cup (`set-<id>-record-cup`); counts use the same detector; `record_notices` off keeps cups, `record_sound` apart from `rest_alert_sound`.
- After reload or restart the same sets and pause state resume.
- Automated coverage: `WorkoutSessionService`/`WorkoutProgressionService` targets; `sessionModel`, `setDraft`, `setTableLayout`, `sessionTotalsBodyWeight`; DOM `InlineSetRow`, `SetTypeSheet`, `PauseSheet`, `RecordNotice`, `RestGame` and other session DOM tests; `useSessionRecords`, `exerciseRecords`, `trackingFormat`, `routineDiff`, `workoutPause`, `previousSource`. No full-screen test.

## Implementation references

- Screens: `app/app/workout/workout-session.tsx`, `app/app/workout/workout-summary.tsx`.
- Views: `components/workout/WorkoutTrainingView.tsx`, `components/workout/session/` (`InlineSetRow`, `InlineSessionHeader`, `GuidedExerciseView`, `RestTimerBar`, `WorkTimerBar`, `SetTypeSheet`, `PauseSheet`, `RecordNotice`, `ProgressionWhySheet`, `SessionTopBar`, `RestGame`); `components/workout/RoutineUpdateSheet.tsx`, `components/modals/AddExercisesModal.tsx`, `components/modals/ReorderExercisesModal.tsx`, `components/modals/CreateWorkoutModal.tsx`.
- Controller: `hooks/useWorkoutSessionController.ts` (pause/resume, rest clock, completion), `hooks/useWorkoutSessionState.ts`, `hooks/useSessionRecords.ts`.
- Logic: `database/services/WorkoutSessionService.ts`, `WorkoutProgressionService.ts`, `WorkoutLogExerciseService.ts`, `WorkoutService.ts` (pause/resume/complete), `WorkoutTemplateService.ts` (routine update/prefill), `utils/exerciseTracking.ts`, `utils/trackingFormat.ts`, `utils/exerciseRecords.ts`, `utils/routineDiff.ts`, `utils/workoutDuration.ts`, `utils/setAdjustment.ts`, `utils/setPrescription.ts`, `utils/restTimer.ts`, `utils/workTimer.ts`, `services/RecordCueService.ts`.

## Gotchas

- Intended: a set is completed by the person's tap, not a timer.
- Intended: the set haptic comes from `useWorkoutSessionController` only; inline row, Guided button and voice sheet buzz once each, never twice.
- Intended: the start-adjustment sentence is anchored to the exercise's first working row, so completing/reopening a set never shifts set rows.
- Intended: an automatic change to weight or reps is never shown as the person's own choice; it is labelled and can be reverted with "Use the plan's".
- Intended: an added set that was never done is left out of the next session's progression, so it cannot count as a missed set.
- Intended: skipping asks nothing because it can be undone (snackbar Undo or "Undo skip" on the set); only the voice command asks first.
- Intended: a warm-up set is never the "previous set" and counts toward neither volume nor personal records; drop and failure sets count.
- Intended: null type keeps v8 (`bodyweight` equipment adds body weight) and is not explicit `weight_reps`; old performed sets lacking its values show/count as weight × reps; planned/skipped sets use the type.
- Intended: time/distance add no volume; shown volume (`shownVolumeKg`) is weight × reps of performed working sets across the app; stored `total_volume`, Health Connect and non-visible AI inputs stay untouched; progression/suggestions/between-set changes only act on null, `weight_reps`, `reps_only`, `bodyweight_weighted`; less help is progress for assisted.
- Intended: `workout_autonomy = manual` makes no changes to targets, suggestions, adjustments or plan reverts on the app's own; it still stores previous and routine previous for the Previous column ("Any workout" and "This routine"), but a Weekly Review repeat or lighter week still applies.
- Intended: rest-over and work-over alerts are the only time-sensitive notifications and are not silenced by quiet hours.
- Bug: `WorkoutService.getWorkoutWithDetails` must pass each exercise's `progressionJson` into the enriched sets, otherwise every set after the first reads as rule-free (`docs/FIXES.md`).
- Observed: "Finish and discard" has no second confirmation; "Discard workout" asks first ("Discard workout?").
- Intended: removing an exercise also removes its sets and their sensor data files, and a superset left with one exercise stops being a superset.

## Verification status

- Source: read for the session and summary screens, the session components, the services, the controller and the copy tables.
- Tests: service, hook, model and input tests exist; no test drives the full session screen.
- Runtime: not exercised.
