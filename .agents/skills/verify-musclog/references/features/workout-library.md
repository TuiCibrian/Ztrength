---
id: workout-library
title: Workout library
summary: Browse, create, edit, archive and schedule saved workouts and plans with typed sets, see routines in folders, and start one from the Workouts tab.
area: workouts
platforms: [android, ios, web]
status: shipped
keywords: [workouts, templates, routine, plan, weekly plan, rotating plan, schedule, browse templates, chatgpt, claude, export, json, tracking type, set types, save as routine, folders]
gates: [isAiConfigured]
routes:
  - /app/workout/workouts
settings: [workout_insights]
sources:
  - components/WorkoutDetailsMenu.tsx
  - components/modals/WorkoutOptionsModal.tsx
  - app/app/(tabs)/workout/workouts.tsx
  - components/workout/WorkoutLibraryContent.tsx
  - components/workout/RoutineFolderList.tsx
  - components/workout/RoutineFolderNameModal.tsx
  - hooks/useRoutineFolders.ts
  - hooks/useCollapsedRoutineFolders.ts
  - utils/routineFolders.ts
  - utils/routineFolderCollapse.ts
  - database/services/RoutineFolderService.ts
  - components/workout/WorkoutTodayCard.tsx
  - components/workout/useWorkoutTodayActions.ts
  - components/workout/WorkoutTodayModals.tsx
  - components/workout/usePlanAssignment.tsx
  - components/workout/WorkoutPlanSection.tsx
  - utils/workoutPlanGrouping.ts
  - components/modals/CreateWorkoutModal.tsx
  - hooks/useWorkoutForm.ts
  - components/workout/routine/*.tsx
  - utils/routineSets.ts
  - utils/routineExercises.ts
  - utils/trackingFormat.ts
  - components/modals/AddExercisesModal.tsx
  - components/modals/ReorderExercisesModal.tsx
  - components/modals/CreateWorkoutOptionsModal.tsx
  - components/modals/CreateEditPlanModal.tsx
  - components/modals/WorkoutPlanPickerModal.tsx
  - components/modals/BrowseTemplatesModal.tsx
  - components/modals/GenerateWorkoutWithAiModal.tsx
  - components/modals/ExternalWorkoutPlanModal.tsx
  - utils/share/parseWorkoutShareFile.ts
  - utils/shortSession.ts
  - components/modals/AssistantFilesSheet.tsx
  - components/modals/WorkoutShareSheet.tsx
  - database/services/WorkoutExportService.ts
  - scripts/generate-ai-resources.js
  - public/data/exercises/
  - public/schemas/workout-plan/
  - components/modals/FilterWorkoutsModal.tsx
  - database/services/WorkoutTemplateService.ts
  - database/services/WorkoutPlanService.ts
  - utils/aiWorkoutPlan/
  - data/workoutTemplatesData.json
  - components/cards/WorkoutCard.tsx
  - database/models/WorkoutTemplate.ts
  - database/repositories/WorkoutTodayRepository.ts
  - hooks/useWorkoutTemplates.ts
  - utils/workoutAI.ts
tests:
  - database/services/__tests__/WorkoutPlanService.test.ts
  - utils/__tests__/workoutPlanGrouping.test.ts
  - components/workout/__tests__/WorkoutLibraryContent.archive.dom.test.tsx
  - components/workout/__tests__/RoutineFoldersLibrary.dom.test.tsx
  - components/workout/__tests__/RoutineFolderNameModal.dom.test.tsx
  - components/workout/__tests__/WorkoutsScreenModals.test.ts
  - components/__tests__/WorkoutDetailsMenu.dom.test.tsx
  - utils/__tests__/routineFolders.test.ts
  - utils/__tests__/routineFolderCollapse.test.ts
  - hooks/__tests__/useRoutineFolders.test.ts
  - hooks/__tests__/useCollapsedRoutineFolders.test.ts
  - database/services/__tests__/RoutineFolderLayoutService.test.ts
  - database/services/__tests__/WorkoutTemplateService.test.ts
  - hooks/__tests__/useWorkoutPlans.test.ts
  - hooks/__tests__/useWorkoutTemplates.test.ts
  - utils/aiWorkoutPlan/__tests__/aiWorkoutPlan.test.ts
  - utils/__tests__/parseWorkoutShareFile.test.ts
  - utils/aiWorkoutPlan/__tests__/publicResources.test.ts
  - utils/aiWorkoutPlan/__tests__/templateShare.test.ts
  - utils/aiWorkoutPlan/__tests__/typedRoutineShare.test.ts
  - hooks/__tests__/useWorkoutTemplateDetails.test.ts
  - database/services/__tests__/WorkoutTemplateRoutineUpdate.integration.test.ts
  - database/services/__tests__/WorkoutExportService.test.ts
  - components/workout/__tests__/WorkoutTodayCard.dom.test.tsx
  - components/modals/__tests__/GenerateWorkoutWithAiModal.dom.test.tsx
  - components/modals/__tests__/ExternalWorkoutPlanModal.dom.test.tsx
  - data/__tests__/workoutTemplatesData.test.ts
  - components/modals/__tests__/CreateWorkoutModal.dom.test.tsx
  - components/workout/routine/__tests__/RoutineExercisesSection.dom.test.tsx
  - utils/__tests__/routineSets.test.ts
  - utils/__tests__/routineExercises.test.ts
  - components/cards/__tests__/WorkoutCard.test.ts
  - database/repositories/__tests__/WorkoutTodayRepository.test.ts
  - utils/__tests__/workoutAI.test.ts
testIds: [workout-today, routine-add-exercise, routine-menu-reorder, routine-menu-superset, routine-menu-rule, routine-menu-notes, routine-menu-remove, set-type-normal, set-type-warmup, set-type-drop_set, set-type-failure, set-type-remove, routine-folders, folders-new-folder, folder-name-save]
tables: [workout_templates, workout_template_exercises, workout_template_sets, workout_plans, workout_plan_templates, schedules, routine_folders]
related: [workout-session, workout-history, exercise-library, ai-coach, sharing-and-transfer, navigation]
runtime: [web]
---

# Workout library

## Overview

The Workouts tab is where a person keeps their saved workouts (templates) and groups them into plans. A workout is a named list of exercises with planned sets, reps and loads, or time/distance targets for its exercises' tracking types. A plan either repeats on chosen weekdays (weekly) or cycles through its workouts in order (rotating). From here a person starts a session, previews a workout, edits or archives it, or creates new ones from scratch, from a bundled program, with AI, or from a plan file built in ChatGPT or Claude. A workout or a plan can also be shared via QR or exported as that same plan file.

## Availability

- Platforms: Android, iOS and web. The screen and its modals have no `.web` or `.ios` sibling and no `Platform.OS` branch of their own; the rest-alert prompt on the session screen is the one part that skips web (see [workout-session](workout-session.md)).
- No permission is needed. No subscription is needed.
- "Generate with AI" is offered only while `isAiConfigured` is true and the chosen provider can write a plan (`intentionNeedsCloudAi` in `components/coach/coachIntentions.ts`). With on-device AI alone the entry is hidden.
- "Build with ChatGPT or Claude" needs no AI provider in the app; it works with the external assistant only. Its instructions link to files on musclog.app, so the assistant needs web access or the attached files.
- On the Workouts tab the Today card is always there; on Home it appears only while a session is active.

## Sub-features

- Duplicated workout templates get a default name using the current app language.

- `filter-tabs`: All, Strength, Cardio, Flexibility, Archived (`workouts.filters.*`).
- `search`: free-text search of workout names ("Search workouts...").
- `plans`: plan sections above the library, "Workout plans", with "Unplanned" and "Unscheduled" groups; a flat layout is used when plans are not shown.
- `folders`: active routines grouped in remembered collapsible folders with "No folder", new/rename/delete-with-undo and drag, keyboard or "Move to folder" ordering; search and type filters cover every folder; without folders the plan/flat library is unchanged. Folder routines are grouped rows in one card with inset hairlines; an open empty folder says "Drag a routine here"; "New folder" uses the folder icon and asks the name in a bottom sheet. A folder is not a program: plans, schedules, Today and starting are unchanged. When any folder exists, the active list always shows folder cards with active programs as compact cards (and menu) under them; a routine passes its program only when exactly one active program holds it. The routine menu (`WorkoutDetailsMenu`) starts with Start.
- `create-from-scratch`: "Create from empty template" opens the workout form, with Exercises directly under the name and description.
- `routine-editor`: one card per exercise with a set table of only the fields its tracking type uses (weight and reps, +kg, −kg, reps only, time `m:ss`/`h:mm:ss`, distance) with per-type validation; each row has a set type (Normal, Warm-up, Drop set, To failure; tapping the set number opens the same `SetTypeSheet` with "Effort and note" and "Remove set"); old targets without time/distance show an empty time; "Add set" (copies the last), rest, notes, progression rule, and from the ⋮ menu "Reorder exercises", "Superset with next" / "Remove from superset" and "Remove exercise". "Add exercise" picks several at once, each starting with one set.
- `save-as-routine`: `CreateWorkoutModal`/`useWorkoutForm` accept `sourceWorkoutLogId` to prefill the routine editor from a workout's performed sets (name, notes, rests, superset groups); nothing saves until Saved.
- `generate-with-ai`: "Generate with AI" opens `GenerateWorkoutWithAiModal` (cloud AI only). "Generate plan" stays disabled, with a line saying why, until the preferences have at least 10 characters (`data/rules/training.json` → `planGeneration`).
- `browse-templates`: "Browse templates" opens bundled expert programs from `data/workoutTemplatesData.json`; "Create workouts" turns a program into one workout per day.
- `external-plan`: "Build with ChatGPT or Claude" copies instructions for designing or converting a routine and imports the `musclog-workout-plan` document that comes back. The same file picker also accepts a full workout or plan file from the public Workout Builder, no AI account required. The preview does not save until confirmed. Workout documents marked `source: "musclog"` by the Programs site or the app’s export use a neutral review without AI wording. Untagged or unrecognized sources retain the AI review wording. Typed routines keep their `trackingType` and per-set `setTargets` (`reps`, `durationS`, `distanceM`); old v8 documents still parse.
- `assistant-files`: "Assistant can't open web links?" opens "Files for the assistant": "Share exercise list", "Share plan format", "Copy plan format".
- `share-export`: "Share" on a workout and "Share plan" on a plan open a sheet with "Share via QR", "Send as message", "Copy as JSON" and "Share JSON file"; its footer says what the JSON leaves out. The shared routine message names each typed exercise's targets (weight, reps, time and/or distance); exercises without a tracking type show only their name.
- `plan-editor`: "New workout plan" / "Edit workout plan": name, description, icon, "Schedule type" (Weekly or Rotating) and the member list.
- `plan-assignment`: "Add to plan" on a workout picks which plans include it.
- `today-card`: the one primary action on the screen, `testID` `workout-today`. Unless a session is active it also offers "Start free training" (an empty workout), as a button when nothing is left to start today.
- `weekday-schedule`: a workout that belongs to no plan can carry its own weekdays and reminder time, stored in `schedules` (day of week, reminder time). A workout in a plan takes its days from the plan instead, so a standalone schedule is ignored while the workout is in one.
- `preview`: tapping a workout's heading opens its preview; each set shows weight and reps or the time and distance targets of its exercise type, the preview refreshes while open, and the Start button on the card starts the session directly.
- `short-session`: supported workout previews offer estimated 10-, 20-, and 30-minute sessions. An active training comeback can also offer "Start quick comeback". These options create a separate session without editing the saved template.
- `archive`: "Archive" hides a workout from the active list and "Unarchive" restores it from the Archived filter; both actions are available on the workout card and in the card menu (`WorkoutDetailsMenu`), with an Undo snackbar.

## User navigation

- Bottom bar → Workouts (`navDestinations.ts`, route `/app/workout/workouts`). The account menu also lists "Workouts".
- Deep link: `/app/workout/workouts?previewTemplateId=<id>` opens that workout's preview; `reminderTemplateId` opens the reminder explainer.
- The Today card's "Start free training" starts an empty session without opening a sheet.
- Home's start-workout action (`start_workout` in `app/app/(tabs)/index.tsx`) navigates to the same screen.
- Back leaves to Home (tab behavior). The screen header menu holds "Create workout" (opens `CreateWorkoutOptionsModal`), "Workout plans" items (create and edit or delete a plan), "Cardio", "Workout history" and goals.
- `CreateWorkoutOptionsModal` offers "Start free training", "Generate with AI" (cloud AI only), "Create from empty template", "Browse templates" and "Build with ChatGPT or Claude".
- Card menu (`WorkoutDetailsMenu`): Start, Preview, Edit, Duplicate, "Add to plan", "Move to folder" (pick a folder or "No folder"), Share (opens `WorkoutShareSheet`), Archive (on active workouts) / Unarchive (on archived workouts), and Delete. Archive and Unarchive are also card actions (`onArchive` / `onUnarchive`).
- Folders: folder cards with "No folder", "New folder" button and menu item; folder menu has "Edit folder" and "Delete folder"; rename/create is a bottom sheet ("Create" or "Save"); a failed save shows "Failed to save folder". Visible names: "New folder", "No folder", "Move to folder", "Edit folder", "Delete folder", "Drag a routine here", "Create".
- A free workout's summary or history menu has "Save as routine", which opens the routine editor prefilled; saving happens only on "Save".
- Plan menu (the menu button on a plan section): "Edit workout plan", "Share plan", "Archive plan", and "Delete plan". Archived plans appear in the Archived filter; their menu offers "Restore plan" instead of Edit or Archive.
- Visible names: "My workouts", "Workout plans", "Create workout", "Browse templates", "Generate with AI", "Create from empty template", "Build with ChatGPT or Claude", "Filter workouts", "Add to plan", "Archive", "Unarchive".

- `WorkoutOptionsModal` is the options sheet for a saved workout on the Workouts tab, and `WorkoutDetailsMenu` is the workout's details menu. The insights choice in Create workout is stored as `workout_insights`.

## User journeys

1. Start a saved workout. Open Workouts, tap the card's Start button. The session screen opens with the planned sets (see [workout-session](workout-session.md)).
2. Preview. Tap the card's heading (not its Start button). The preview opens with its exercises; its start action begins the session.
3. Create from scratch. Header menu → "Create workout" → "Create from empty template" → name the workout → "Add exercise" → fill each set's weight and reps, or time/distance for its tracking type → save. The workout appears in the list.
4. Browse a program. Header menu → "Create workout" → "Browse templates" → pick a program. Its preview shows duration, exercises and sets. "Create workouts" (after "Create workouts from template" confirmation) adds one workout per day of the program. Bundled programs create rotating plans and name workouts by day ("Day 1", …).
5. Make a weekly plan. "New workout plan" → name → Schedule type "Weekly" → tick workouts → choose weekdays on the plan. The workouts are due on those days.
6. Switch a plan to rotating. Edit the plan → Schedule type "Rotating". Confirm "Switch and clear days" in the dialog. Weekday assignments are cleared.
7. Add a workout to a plan. On a card, "Add to plan" → tick the plans in the picker → confirm. Unticking removes it.
8. Archive and unarchive. On an active workout, tap "Archive" (card or `WorkoutDetailsMenu`) → "Workout archived" snackbar with Undo; it moves to the "Archived" filter. In "Archived", tap "Unarchive" (card or menu) → "Workout unarchived" snackbar with Undo; it returns to active.
9. Archive a plan. Plan menu → "Archive plan". The plan moves to Archived and stops contributing to Today and reminders. Member workouts remain active on their own or in other active plans, and past logs stay intact. In Archived, open the plan menu and choose "Restore plan" to bring back its saved schedule. Both actions offer Undo. Plan menu → Delete is still a separate action and keeps the plan’s workouts.
10. Cancel and error paths. Closing a sheet without saving changes nothing. A failed save shows "Failed to save workout plan"; a failed archive shows "Failed to archive workout" and a failed unarchive shows "Failed to unarchive workout".
11. Empty library. With no workouts the list shows the empty state; "Clear search" clears a search that matched nothing.
12. Generate with AI (AI configured with a cloud provider). "Generate with AI" → describe preferences → "Generate plan" → review → "Save plan". Nothing is saved before "Save plan". The AI button is absent when no cloud provider is set up.
13. Build or convert with an assistant. "Create workout" → "Build with ChatGPT or Claude" → "Open ChatGPT" (instructions copied and prefilled) → tap the assistant's link, or "Paste JSON" → review → "Create plan". Nothing is saved before "Create plan". Exercises you created are matched by name; unknown ones are listed and left out.
14. Export. Card menu → "Share" → "Copy as JSON" → "JSON copied". Pasting it into "Paste JSON" on the assistant screen shows the same workout in the review. Plan menu → "Share plan" does the same for a whole plan; typed routines keep their tracking type and per-set time/distance targets.
15. Save as routine. On a free workout's finish summary or history menu → "Save as routine" → the routine editor opens prefilled with its name and performed sets → save. Closing without saving creates nothing.
16. Folders. "New folder" → name → "Create": the folder card appears. Drag a routine by its handle (or long-press) into a folder or between routines, or use its menu → "Move to folder" → folder or "No folder"; ArrowUp/ArrowDown and accessibility move actions do the same. Search or a type filter shows matches from every folder with a folder tag and hides empty folders. Rename or delete a folder from its menu; deletion offers Undo, restoring the folder and its still-unfiled routines. With folders present, active programs appear as compact cards under the folders (their menu still edits, archives or deletes the plan), and a routine in exactly one active program keeps that program when started or previewed.

## Programmatic interaction

- Route: `/app/workout/workouts`. On web the exported page is `dist/app/workout/workouts.html`; seed data first (the verification helpers under `.agents/skills/verify-musclog/`).
- `testID`s: `workout-today` (the Today card); in the editor `routine-add-exercise`, the set type sheet `set-type-normal`, `set-type-warmup`, `set-type-drop_set`, `set-type-failure`, `set-type-remove`, the menu items `routine-menu-*`, plus per-row ids such as `routine-weight-<key>-<i>`, `routine-reps-<key>-<i>`, `routine-duration-<key>-<i>` and `routine-distance-<key>-<i>`. Folders: `routine-folders`, `folder-card-<id>`, `folder-no-folder`, `folder-toggle-<id>`, `folder-menu-<id>`, `folder-routine-<id>`, `routine-handle-<id>`, `folders-new-folder`, `folder-name-save`; compact plan cards use `plan-card-<planId>`. Otherwise locate controls by visible text from `lang/locales/en-us/workouts.json`.
- Preview deep link: `previewTemplateId` query parameter (see the route above).
- Existing automation: `tests/layoutAudit/routes.ts` lists the route; `app/app/test/progression-flow.tsx` drives a workout through a seeded progression flow.
- Fixtures: `/app/test/modals` has "Open Assistant Files Sheet" and "Open Workout Share Sheet".

## Verification

- The Today card’s fallback for standalone workouts uses the previous 42 local calendar days, including across daylight-saving changes.
- On a short screen, use the down arrow above the fixed buttons in the workout and plan editors and the external workout plan review to reach the end. Check that the arrow disappears there and the review actions stay visible.

- Create a workout: the list shows its name, and `workout_templates` gains one live row (`deleted_at` empty). Its exercises are in `workout_template_exercises` and planned sets in `workout_template_sets`.
- Weekly plan: `workout_plans` has `cycle_type` weekly, and `workout_plan_templates` links it to each member. `week_days_json` on the plan holds the chosen days.
- Rotating plan: `cycle_type` rotating, and the plan's weekdays are empty.
- Template archive sets `is_archived`; plan archive sets `workout_plans.is_archived` and leaves `workout_plan_templates` untouched. Restore clears the flag. Delete is a separate soft-delete action.
- After reload the library and plans are unchanged.
- Units: loads on the cards follow the account's weight unit (`useSettings().units`); the stored value is kilograms.
- Export: the clipboard or file holds `"schema": "musclog-workout-plan"`; importing it again creates the same workouts, sets and reps, the tracking types and per-set time/distance targets of typed routines, and the weekdays when the file could express them.
- Typed routines: saving time/distance targets stores `target_duration_s`/`target_distance_m` in `workout_template_sets`; routine load/save round-trips them, preview shows them and refreshes while open, and old v8 documents/routines still load (old targets show an empty time).
- Save as routine: a free workout's prefill carries its name, notes, rests, superset groups and performed sets (skipped sets left out); nothing is saved until Save.
- Folders: a folder is one live `routine_folders` row; moving a routine writes `workout_templates.folder_id` and `folder_order` only. Open/closed state is remembered per device (`routine_folder_collapsed_v1`, default open; unknown/deleted ids ignored). Delete clears those fields on live routines; Undo restores the folder and only routines still unfiled, with no later folder order and unmodified since delete. Search matches every folder including collapsed ones; type filters hide empty folders. Drag works inside a folder, between folders, to No folder (collapsed target opens on drop) and reorders folders on the header; keyboard and accessibility moves mirror it. Folders never change plans, schedules, Today, preview or starting; folder-less and archived lists keep plan sections, and folder rows pass a plan id only when one active program holds the routine.
- Automated coverage: `WorkoutPlanService` and `WorkoutTemplateService` tests cover membership, save rules and routine update/prefill; `useWorkoutPlans`, `useWorkoutTemplates` and `useWorkoutTemplateDetails` cover the hooks; the plan contract is covered by `aiWorkoutPlan.test.ts` and `ExternalWorkoutPlanModal.dom.test.tsx` the source-aware review; `templateShare.test.ts`, `typedRoutineShare.test.ts` and `WorkoutExportService.test.ts` cover export/losses/typed targets, `publicResources.test.ts` the three public files. No automated test drives the screen end to end.

## Implementation references

- Screen: `app/app/(tabs)/workout/workouts.tsx` (orchestrator only).
- Library rendering: `components/workout/WorkoutLibraryContent.tsx`, `components/workout/RoutineFolderList.tsx`, `components/workout/RoutineFolderNameModal.tsx`, `components/workout/WorkoutPlanSection.tsx`, `components/workout/WorkoutTodayCard.tsx`, `components/workout/useWorkoutTodayActions.ts`, `components/workout/WorkoutTodayModals.tsx` (shared with the full Today card on Home under `workout` focus).
- Folders: `database/services/RoutineFolderService.ts`, `utils/routineFolders.ts`, `utils/routineFolderCollapse.ts`, `hooks/useRoutineFolders.ts`, `hooks/useCollapsedRoutineFolders.ts`.
- Routine editor: `components/workout/routine/` (`RoutineExercisesSection`, `RoutineExerciseCard`, `RoutineNotesSheet`), `components/workout/session/SetTypeSheet.tsx`, `hooks/useWorkoutForm.ts`, `utils/routineSets.ts`, `utils/routineExercises.ts`, `utils/trackingFormat.ts`; sets are saved per row in `workout_template_sets`.
- Plan assignment (shared with `CreateWorkoutModal`): `components/workout/usePlanAssignment.tsx`.
- Data: `database/services/WorkoutTemplateService.ts` (`createPlanWithTemplates`, `createWorkoutsFromJsonTemplate`, `getWorkoutRoutinePrefill`), `database/services/WorkoutPlanService.ts` (`savePlan` changes the plan and memberships; `setArchived` toggles archive state), `utils/routineDiff.ts`.
- External plan: `utils/aiWorkoutPlan/` (contract, parser, instructions, `toTemplate.ts`, `templateShare.ts`), `components/modals/ExternalWorkoutPlanModal.tsx`, `components/modals/AssistantFilesSheet.tsx`.
- Share and export: `components/modals/WorkoutShareSheet.tsx`, `database/services/WorkoutExportService.ts`, `utils/aiWorkoutPlan/templateShare.ts`.
- Public files for assistants: `utils/aiWorkoutPlan/publicResources.ts`, `scripts/generate-ai-resources.js`, `public/data/exercises/v1.json`, `public/schemas/workout-plan/v1.json`.
- Bundled programs: `data/workoutTemplatesData.json`, `components/modals/BrowseTemplatesModal.tsx`.

## Gotchas

- Intended: for someone with no profile (setup skipped) the suggested loads of bundled programs assume the values in `data/rules/training.json` → `assumedProfile` and age 30, so they are a light starting point, not a statement about the person.
- Intended: a routine keeps each set's own reps, weight, time/distance targets and type; a missing value on save names the exercise ("A value is missing in {{name}}. Check its sets."). Old routine targets without time/distance show an empty time and are never converted from reps.
- Intended: a null tracking type keeps v8 shape in export/import (weight/reps only); imported typed routines apply their explicit `trackingType` only to a matching own exercise, never to bundled exercises or old sets; weights remain excluded and reported in losses.
- Intended: a plan is the only membership store. A workout can be in several plans. Templates carry no `plan_id`.
- Intended: with any routine folder the active list always shows folder cards, active programs as compact cards under them; a routine passes its program only when exactly one active program holds it (several pass none). Plans, schedules, Today and starting are unchanged; archived and folder-less lists keep plan sections. Delete folder Undo restores only assignments still unfiled, with no later order and unmodified since delete. The drop line marks the gap among remaining rows when dragging down inside a folder. Folder sheets and the move picker are nested modals.
- Intended: `savePlan` replaces membership in one write, so a schedule type change cannot leave weekdays.
- Intended: deleting a plan keeps its workouts; deleting a workout removes it from its plans.
- Intended: accepting "Delete workout plan?" gives one warning haptic from the dialog; deleting a workout from its card menu has no dialog, offers Undo and gives the same haptic once deleted.
- Intended: a workout in an active weekly plan takes its weekdays from the plan. Archived plan memberships do not own scheduling or hide the workout from the standalone library.
- Intended: a changed workout edit (`CreateWorkoutModal`) asks "Discard your changes?" ("Keep editing" / "Discard") against the template as loaded; saving never asks. A new workout keeps a draft on close. A fresh form offers "Resume draft" or "Discard" for up to seven days, and saving clears it; a titled one keeps none and asks.
- Intended: "Generate with AI" never saves before the review's "Save plan".
- Intended: the external plan from ChatGPT or Claude is not filtered by restricted exercises (checked at session start).
- Intended: the instructions link to the exercise list and plan format on musclog.app instead of carrying them, so those files must be deployed before an app that links to them is released.
- Intended: the JSON export has no loads or warm-up sets, and a weekly schedule travels only when the import can rebuild it exactly; typed exercises also carry `trackingType` and per-set `setTargets` (`reps`, `durationS`, `distanceM`), and the text message names their targets.
- Intended: an exercise listed twice in one workout is exported once and counted as left out.
- Intended: program workouts are named by day, not program title.

## Verification status

- Source: read for the screen, the library and plan components, the plan and template services, the AI plan contract, the share and export path and the bundled programs.
- Tests: service and hook tests exist for plans and templates, and unit tests for the plan contract, the export and the public files; no test drives the screen.
- Runtime: web, 2026-12-10, assistant and export flows only: on the demo profile, a workout's "Share" sheet copied the JSON, sent the message to a stubbed `navigator.share` and downloaded the file; "Open ChatGPT" opened a prefilled address; "Files for the assistant" downloaded the exercise list and plan format and copied the format; a pasted two-workout weekly plan was reviewed and created, and "Share plan" copied it back unchanged. Not exercised: the rest of the library, Android, iOS.
