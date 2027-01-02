---
id: exercise-library
title: Exercise library
summary: Browse, search and open built-in and custom exercises, with tracking types, per-exercise units, notes, restrictions and rep ceilings.
area: workouts
platforms: [android, ios, web]
status: shipped
keywords: [exercises, catalogue, search, custom exercise, muscles, restrictions, tracking type, reps only, time, distance]
gates: []
routes: [/app/workout/workouts]
sources:
  - components/modals/ExercisesModal.tsx
  - components/modals/ViewExerciseModal.tsx
  - components/exercise/ExerciseSummaryTab.tsx
  - components/exercise/ExerciseHistoryTab.tsx
  - components/exercise/ExerciseInstructionsTab.tsx
  - components/exercise/ExerciseTabState.tsx
  - components/exercise/exerciseFormat.ts
  - components/exercise/useExerciseStats.ts
  - components/exercise/useExerciseTemplates.ts
  - components/modals/ExerciseFactChips.tsx
  - components/modals/AddExercisesModal.tsx
  - components/modals/exercisePicker/*.ts*
  - components/modals/CreateExerciseModal.tsx
  - components/modals/GenericEditModal.tsx
  - components/modals/GenericEditModal/entityEditConfig.ts
  - components/modals/DataLogModal.tsx
  - components/workout/TrackingTypePicker.tsx
  - components/workout/ExerciseRestrictionSection.tsx
  - components/workout/ExerciseUserSettingsSection.tsx
  - components/workout/BodyweightRepCeilingPicker.tsx
  - components/workout/CreateExerciseButton.tsx
  - hooks/useCreatableExercises.ts
  - database/services/ExerciseService.ts
  - database/services/ExerciseAliasService.ts
  - database/services/ExerciseRestrictionService.ts
  - database/services/ExerciseUserSettingsService.ts
  - database/services/ExerciseSuggestionService.ts
  - database/services/AppExerciseCatalogueService.ts
  - utils/exerciseSearch.ts
  - utils/exerciseImage.ts
  - utils/exerciseSubstitution.ts
  - utils/exerciseTracking.ts
  - data/exercisesData.json
  - data/exercisesEnUS.json
  - database/repositories/ExerciseUsageRepository.ts
  - utils/exerciseUsage.ts
  - data/rules/training.json
  - hooks/useExercises.ts
  - database/models/Exercise.ts
tests:
  - components/modals/exercisePicker/__tests__/ExercisePicker.dom.test.tsx
  - components/modals/exercisePicker/__tests__/exercisePickerModel.test.ts
  - utils/__tests__/exerciseUsage.test.ts
  - database/services/__tests__/ExerciseServiceFrequent.integration.test.ts
  - hooks/__tests__/useExercises.test.ts
  - database/services/__tests__/ExerciseService.search.test.ts
  - database/services/__tests__/ExerciseAliasService.test.ts
  - database/services/__tests__/ExerciseRestrictionService.test.ts
  - database/services/__tests__/ExerciseUserSettingsService.test.ts
  - components/workout/__tests__/ExerciseUserSettingsSection.dom.test.tsx
  - database/services/__tests__/CatalogueTranslationService.test.ts
  - database/services/__tests__/exerciseCatalogueServices.test.ts
  - hooks/__tests__/useExerciseUserSettings.test.ts
  - utils/__tests__/exerciseSearch.test.ts
  - utils/__tests__/exerciseImage.test.ts
  - utils/__tests__/exerciseSubstitution.test.ts
  - data/__tests__/exerciseCatalogue.test.ts
  - components/modals/__tests__/CreateExerciseModal.dom.test.tsx
  - components/modals/__tests__/AddExercisesModal.dom.test.tsx
  - components/modals/__tests__/ViewExerciseModalFrequency.dom.test.tsx
  - components/exercise/__tests__/ViewExercisePage.dom.test.tsx
  - utils/trainingStats/__tests__/exerciseBests.test.ts
  - utils/trainingStats/__tests__/exerciseStats.test.ts
  - components/modals/__tests__/GenericEditModal.dom.test.tsx
  - components/modals/__tests__/exerciseEditConfig.test.ts
  - components/workout/__tests__/TrackingTypePicker.dom.test.tsx
  - database/services/__tests__/ExerciseService.trackingType.test.ts
  - database/services/__tests__/ExerciseServiceTrackingType.integration.test.ts
  - database/models/__tests__/Exercise.test.ts
  - database/services/__tests__/ExerciseDeleteCascade.integration.test.ts
testIds: [add-exercises-create, add-exercises-submit, tracking-type-picker, tracking-type-readonly]
settings: []
tables: [exercises, exercise_aliases, exercise_restrictions, exercise_user_settings, muscles, exercise_muscles]
related: [workout-library, workout-session, gyms-and-plates, workout-history, settings, profile, statistics]
runtime: []
---

# Exercise library

## Overview

The list of movements a person can put in a workout. It ships with about 870 built-in exercises (free-exercise-db, localized into the app's languages), and a person can add their own. Each exercise has a tracking type (Weight and reps, Reps only, Bodyweight with added weight, Assisted bodyweight, Time, Time and weight, Distance and time, or Distance and weight; a legacy exercise with no stored type uses the v8 weight-and-reps rule). From an exercise sheet a person can see its Summary, History and Instructions tabs, set a personal weight unit, note and rep ceiling, and say whether the app may suggest it (never, injury, dislike). Summary offers only the measures the tracking type allows; History lists performed sets including warm-ups while warm-ups never count in records, bests, series, totals or set numbering; Instructions holds the facts, technique, description, aliases, preferences, restriction and workouts using it.

## Availability

- Platforms: Android, iOS and web. The screens are shared modals with no `.web.tsx` or `Platform.OS` split.
- No flag or subscription gates the library.
- The "Translate exercises" row (`components/modals/BasicSettingsModal.tsx`) renames built-in exercises to the app language. It asks first and is never automatic.
- Injury and dislike restrictions are read by suggestions (swaps and generated workouts) only.

## Sub-features

- `browse-by-muscle`: exercises grouped by muscle group, with an "Exercises" title and search field.
- `muscle-links`: each exercise links to its muscles (`muscles`, and `exercise_muscles` with a primary or secondary role). These links are catalogue data written by the sync, so a person sees them on the exercise sheet, not as an editable list.
- `search`: matches names in every bundled language, with plural and abbreviation handling.
- `view`: the exercise sheet has Summary (measure chips, chart, all-time records, best weight by repetitions, strength level, average frequency), History (days newest first; one accessible card per workout of the day, each opening that workout; performed sets include warm-ups with their translated W/C badge and drop/failure letters; record cup; warm-ups never count in records, bests, series, totals or set numbering; 20-day pages) and Instructions (photo, muscles, equipment, type, technique video, description, aliases, preferences, restriction, workouts using it); a warm-up-only exercise opens on Summary with an empty Summary and warm-up rows in History, while a never-done exercise opens on Instructions with empty Summary and History.
- `custom-exercise`: create, edit, duplicate or delete an exercise you own.
- `tracking-types`: creating or editing an own exercise picks one of the eight tracking types (Weight and reps, Reps only, Bodyweight with added weight, Assisted bodyweight, Time, Time and weight, Distance and time, Distance and weight) with the sketch example shown under each. New exercises start at Weight and reps, or Reps only when Bodyweight only is on. Exercises created before tracking types show Weight and reps and stay null unless a type is picked. Bundled exercises show their type read-only. Changing a type on an exercise with logged sets asks first and never deletes or converts old sets. Instructions shows the type as a read-only fact chip; Summary only offers measures the type allows; shown weights are what was typed (+10 kg added, -20 kg assisted), weights follow the exercise unit and totals the account unit; time and distance add no volume.
- Duplicated exercises get a default name using the current app language.
- `add-exercises`: "Add exercise" (`AddExercisesModal`), used by the live workout and the routine editor: search, "Filter by equipment" and "Filter by muscle", a "Recent" list (five exercises from recent finished workouts), "All exercises", and tap several rows before "Add {{count}} exercises". They are added in the order tapped; ones already there cannot be picked again.
- `frequent`: the exercise goal wizard has a Frequent tab with the exercises you did most in the 90 days up to your newest finished workout, recent sessions counting more.
- `create-from-picker`: "Add exercise" has a "Create" header button (`add-exercises-create`) and offers `Create "{name}"` for a search with no exercise of that name; swap, the goal wizard and the library search offer the same row. The new exercise comes back selected.
- `weight-unit`: a per-exercise kg or lbs override (`Weight unit`, default `Account setting`).
- `count-both`: "Count both dumbbells" for dumbbell/kettlebell weight-and-reps exercises (including a legacy null tracking type with that equipment), off by default; the row shows the example (`20 kg x 10 adds 400 kg` in app units/formatters). It doubles only shown volume everywhere, not sets, typed weight, weight/1RM records, strength level, progression or stored `total_volume`.
- `note`: one note per exercise, under "Your preferences".
- `suggestions`: Suggest normally, Dislike, Injury (with an "Avoid for" expiry), Never suggest.
- `rep-ceiling`: for bodyweight movements, the reps a session may climb to before it holds.

## User navigation

- Profile → Dashboard → "Exercises" opens the library (`ExercisesModal`). "Add exercise" is reached from the routine editor (`CreateWorkoutModal`) and from a live workout.
- The exercise sheet (`ViewExerciseModal`) opens from a picked exercise; its "Exercise options" lead to "Edit exercise", "Share", "Duplicate" and, for custom exercises, "Delete". The sheet has Summary, History and Instructions tabs and opens Summary for an exercise with history (a warm-up-only exercise opens on Summary with empty statistics), or Instructions for one never done.
- "Manage exercise data" (`DataLogModal`) lists exercises newest first with query-backed search (via `exerciseSearchCondition`), muscle group (a chip covers every stored name of its family, so Core finds `abdomen`) / equipment / source filters (`DataLogFilterSheet`), and "Duplicate exercise" and "Edit exercise".
- Leave the sheets with their close control or the device back action; the library has no separate route of its own.

## User journeys

1. Find an exercise: Profile → "Exercises", or "Add exercise" in a routine or a live workout. Type in the search field; results narrow as you type.
2. Open an exercise: tap it. The sheet opens on Summary (or Instructions if never done); switch between Summary, History and Instructions. Instructions holds "Your preferences" and "Suggestions"; History lists days newest first with one card per same-day workout, warm-up/drop/failure badges, set numbers and record cups, and each card opens that workout.
3. Set a weight unit: open the exercise → "Weight unit" → pick kg, lbs or "Account setting". Weights in its sessions follow that unit.
3a. Count both dumbbells: on a dumbbell or kettlebell weight-and-reps exercise, open its preferences → "Count both dumbbells" switch. It saves at once and every shown volume (session, summary, history, statistics, monthly report, exercise page, profile, past workouts, year in review, coach recent-training volume) doubles while stored totals and records' typed weights stay the same; volume records compare both sides with the same rule.
4. Note: type in "Note" and press "Save" (the note label is `exercises.viewExercise.preferences.noteLabel`). Saving an empty note clears it.
5. Restrict: under "Suggestions" choose "Injury", set "Avoid for", or "Never suggest". The exercise then stops appearing in swaps and generated workouts. "Dislike" only ranks it last.
6. Custom exercise: create one with "Create exercise" (name and primary muscle are required); pick its tracking type (or leave the default). It appears in search like a built-in.
6a. Change exercise type: open an own exercise → "Edit exercise" → pick a type in "Exercise type" → Save. With logged sets a confirmation "Change exercise type?" says old sets stay exactly as they are; "Change type" saves the type only. Cancelling saves nothing. A bundled exercise shows its type read-only.
7. Create while picking: in a picker, search a name that is not listed → `Create "{name}"` → choose the primary muscle → save. The picker shows it selected (the goal picker moves on to the target).
8. Add several at once: in "Add exercise", tap two rows and then "Add 2 exercises". No sets are asked; sets are entered in the workout or routine.
9. Failure: a save that fails shows "Couldn't save that. Please try again." under the restriction or preference section.

## Programmatic interaction

- Route: `/app/workout/workouts` (the library the modals open from).
- `testID`s: `add-exercises-create`, `add-exercises-submit`, `tracking-type-picker`, `tracking-type-readonly`; rows are `add-exercises-row-<id>` and the filters `add-exercises-filter-equipment` / `add-exercises-filter-muscle`; the type menu options are `tracking-type-option-<type>`. Otherwise locate controls by visible text from `lang/locales/en-us/exercises.json`.
- Existing automation: none drives these modals end to end. Layout audit covers only the modal fixture at `app/app/test/modals.tsx`.

## Verification
- On a short screen, use the down arrow above the fixed buttons in the custom exercise form to reach the end. Check that the arrow disappears there.

- Search: typing a word of a built-in name in any bundled language finds it (`exerciseSearch` tests).
- A restriction saved as "Never suggest" is stored in `exercise_restrictions` (one live row per exercise) and the exercise disappears from swap lists.
- A weight-unit change is stored in `exercise_user_settings` and the exercise's sessions show that unit.
- Frequent tab: a finished workout with performed sets puts its exercises in the tab (not runtime-verified).
- A custom exercise adds one row in `exercises` with its own id (not the `fx-` built-in form).
- Tracking type: creating/editing an own exercise stores `exercises.tracking_type` (`weight_reps`, `reps_only`, `bodyweight_weighted`, `bodyweight_assisted`, `duration`, `duration_weight`, `distance_duration`, `distance_weight`); legacy exercises keep null (shown as Weight and reps, v8 rule unless a type is picked). Bundled (`source === 'app'`) types are read-only and ignored by `updateExercise`. Changing the stored type on an exercise with live logged sets asks first; only `tracking_type` is written, never sets (old sets without the new type's values stay weight × reps).
- Renaming built-ins through "Translate exercises" changes names only; the rows keep their ids.
- Platforms: the same behavior on all three; no platform-specific code was found.

## Implementation references

- Screens and sheets: `components/modals/ExercisesModal.tsx`, `ViewExerciseModal.tsx`, `AddExercisesModal.tsx`, `CreateExerciseModal.tsx`, `GenericEditModal.tsx`, `DataLogModal.tsx`; `components/exercise/` (`ExerciseSummaryTab.tsx`, `ExerciseHistoryTab.tsx`, `ExerciseInstructionsTab.tsx`, `ExerciseTabState.tsx`, `exerciseFormat.ts`, `useExerciseStats.ts`, `useExerciseTemplates.ts`); `components/modals/exercisePicker/` (`AddExerciseRow`, `ExerciseFilterSheet`, `addExercisesModel.ts`, `recentExercises.ts`; the goal wizard uses `useExercisePicker` and `ExercisePickerBrowse` with its muscle tabs, `PICKER_MUSCLE_GROUPS`).
- Tracking types: `components/workout/TrackingTypePicker.tsx`, `utils/exerciseTracking.ts`, `components/modals/GenericEditModal/entityEditConfig.ts` (`trackingType` field, `getExerciseTypeChangeConfirmation`), `utils/exerciseTranslation.ts` (type label/example keys).
- Per-exercise settings: `components/workout/ExerciseUserSettingsSection.tsx`, `ExerciseRestrictionSection.tsx`, `BodyweightRepCeilingPicker.tsx`.
- Data: `database/services/ExerciseService.ts` (`hasExerciseHistory`, `tracking_type` writes), `ExerciseUserSettingsService.ts`, `ExerciseRestrictionService.ts`, `ExerciseAliasService.ts`, `AppExerciseCatalogueService.ts`.
- Search and images: `utils/exerciseSearch.ts`, `utils/exerciseImage.ts` (`appExerciseId` builds `fx-<slug>`).
- Frequent tab: `ExerciseService.getFrequentlyUsedExercises` (`database/services/ExerciseService.ts`) reads the counts from `database/repositories/ExerciseUsageRepository.ts`, ranks them with the pure function in `utils/exerciseUsage.ts`, and `hooks/useExercises.ts` (`mode: 'frequent'`) keeps that order. The 90-day window and 28-day half-life are `frequentExercises` in `data/rules/training.json`.
- Suggestions: `database/services/ExerciseSuggestionService.ts`, `utils/exerciseSubstitution.ts` (`exerciseExclusionReason`).

## Gotchas

- Intended: a built-in exercise's id is `fx-<slug>` and never changes; custom exercises have their own ids.
- Intended: tracking type null is not `weight_reps`: legacy exercises show Weight and reps and keep the v8 rule unless a type is explicitly picked; picking Weight and reps on a legacy exercise stores `weight_reps`. Bodyweight only swaps Weight and reps ↔ Reps only only when the current type is that counterpart.
- Intended: changing type on an exercise with history asks first and never deletes or converts old sets; old performed sets lacking the new type's values show/count as weight × reps. Bundled exercise types are read-only in the UI and ignored by the service; duplicating copies the explicit type (legacy null stays null).
- Intended: an injury restriction with an expiry stops counting once the expiry passes, without being deleted.
- Intended: a new exercise (`CreateExerciseModal`) keeps a draft on close. A new form opens fresh and offers "Resume draft" or "Discard" for up to seven days. Creation clears the draft; one opened with a searched name keeps none and asks before closing after a change. The exercise editor in `ViewExerciseModal` asks "Discard your changes?" ("Keep editing" / "Discard") through `GenericEditModal`; an untouched form closes at once and saving never asks.
- Intended: "Dislike" ranks an exercise last but still allows it.
- Intended: the goal wizard's tabs are All, Frequent, chest, back, legs and arms; other muscle groups are listed under All and in search. "Add exercise" filters by equipment and muscle instead and has no Frequent tab.
- Intended: the Frequent tab counts an exercise once per finished workout, and only when at least one of its sets was performed (planned and skipped sets, unfinished and deleted workouts do not count). A swap that splits a block still counts once. It shows at most 20 exercises with no "Load more", and it ignores the muscle filters.
- Intended: restricted exercises (injury, dislike, never) stay in the pickers, labelled; they are not hidden.
- Intended: deleting an exercise soft-deletes its live rows and sets in saved workout templates in the same write, while past finished workouts still display soft-deleted exercises and statistics/history keep their name, tracking type, equipment and muscles.
- Intended: exercise History shows performed warm-up sets with their translated badge and lets every same-day workout be opened, but warm-ups never count in records, bests, series, totals or working-set numbering.
- Intended: Summary, History and Instructions read through `useExerciseStats` and load the exercise dataset in one repository call; retry is offered on error, and a nested workout edit/delete refreshes the statistics.
- Intended: Count both dumbbells is offered only for dumbbell/kettlebell weight-and-reps exercises (legacy null tracking type counts), stored `true` only when chosen, and doubles only shown volume via `shownVolumeKg`/`countBothExerciseIds`; graph reload is wired to `exercise_user_settings` changes, and weight/1RM records compare both sides with the same rule while typed weights, strength level, progression and stored totals stay unchanged.
- Intended: shown weights are what was typed (+10 kg added, -20 kg assisted); weights follow `unitsFor(exerciseId)` and totals use the account unit; exercise volume uses `shownVolumeKg` (same as Statistics and history).
- Observed: the library list itself has no testIDs, so scripted checks match visible text in the locale in use.
- Observed: the weight-unit precedence (exercise, then gym, then account) is implemented in `utils/unitConversion.ts` (`resolveWeightUnits`); this page did not trace every caller.

## Verification status

- Source: inspected the modals, exercise tabs and statistics hook, the three services, the sections and the search and suggestion utilities.
- Tests: service, search, substitution, catalogue and tracking-type tests exist (picker, edit config, type-change confirmation, old sets untouched); `ViewExercisePage.dom.test.tsx`, `exerciseStats.test.ts` and `exerciseBests.test.ts` cover the tabs, default tabs, warm-up rows/badges, per-workout history cards, bests and records. No automated test drives the modals end to end or checks visual layout.
- Runtime: not exercised.
