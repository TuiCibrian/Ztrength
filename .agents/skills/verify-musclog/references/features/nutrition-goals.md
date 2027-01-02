---
id: nutrition-goals
title: Nutrition goals
summary: Set daily calorie and macro targets (manual, daily or dynamic from your weight trend), with safety warnings, check-ins and optional intuitive tracking.
area: food
platforms: [android, ios, web]
status: shipped
keywords: [calorie goal, macros, tdee, targets, deficit, surplus, maintenance, check-in, minimum calories, dynamic goal]
routes: [/app/nutrition/food, /app/nutrition/activity-target, /app/nutrition/weekend-calories]
sources:
  - components/modals/NutritionGoalsModal.tsx
  - components/nutrition/ActivityTargetLine.tsx
  - components/nutrition/ActivityTargetScreen.tsx
  - app/app/nutrition/activity-target.tsx
  - components/nutrition/WeekendCaloriesScreen.tsx
  - components/nutrition/WeekendCaloriesLinkCard.tsx
  - hooks/useWeekendCaloriesScreen.ts
  - utils/weekCalories.ts
  - utils/weekendCalories.ts
  - app/app/nutrition/weekend-calories.tsx
  - hooks/useActivityTargetScreen.ts
  - hooks/nutritionGoalObservers.ts
  - utils/activityTarget.ts
  - components/NutritionGoalsBody.tsx
  - components/nutrition/CalorieTargetCard.tsx
  - components/nutritionGoalsMacroDraft.ts
  - components/nutrition/TrainingDayCarbsCard.tsx
  - utils/trainingDayCarbs.ts
  - components/modals/GoalsManagementModal.tsx
  - components/modals/CheckinDetailsModal.tsx
  - components/cards/CurrentGoalsCard.tsx
  - components/modals/NutritionGoalsTabContent.tsx
  - database/services/NutritionGoalService.ts
  - database/services/NutritionTargetService.ts
  - database/services/NutritionCheckinService.ts
  - hooks/useEmpiricalTDEE.ts
  - hooks/useDefaultNutritionGoals.ts
  - utils/nutritionCalculator.ts
  - utils/nutritionSafety.ts
  - utils/nutritionGoalHelpers.ts
  - utils/dynamicNutritionTarget.ts
  - utils/historicalNutritionParams.ts
tests:
  - database/services/__tests__/NutritionGoalService.test.ts
  - database/services/__tests__/NutritionCheckinService.test.ts
  - hooks/__tests__/useDefaultNutritionGoals.test.ts
  - components/__tests__/NutritionGoalsBody.dom.test.tsx
  - components/modals/__tests__/NutritionGoalsTabContent.loadMore.dom.test.tsx
  - components/__tests__/nutritionGoalsMacroDraft.test.ts
  - components/nutrition/__tests__/TrainingDayCarbsCard.dom.test.tsx
  - components/nutrition/__tests__/ActivityTargetLine.dom.test.tsx
  - components/nutrition/__tests__/ActivityTargetScreen.dom.test.tsx
  - components/nutrition/__tests__/activityTargetCopy.test.ts
  - components/nutrition/__tests__/foodDayBody.test.ts
  - database/services/__tests__/NutritionTargetService.activity.test.ts
  - database/services/__tests__/NutritionTargetService.trainingDays.test.ts
  - hooks/__tests__/useActivityTargetScreen.test.ts
  - hooks/__tests__/useNutritionGoalForDate.activity.test.ts
  - utils/__tests__/activityTarget.test.ts
  - utils/__tests__/trainingDayCarbs.test.ts
  - utils/__tests__/nutritionCalculator.test.ts
  - utils/__tests__/nutritionSafety.test.ts
  - utils/__tests__/dynamicNutritionTarget.test.ts
  - utils/__tests__/historicalNutritionParams.test.ts
  - utils/__tests__/weekCalories.test.ts
  - constants/__tests__/weekendCaloriesSettings.test.ts
  - database/services/__tests__/NutritionTargetService.weekend.test.ts
  - hooks/__tests__/useWeekendCaloriesScreen.test.ts
  - components/nutrition/__tests__/WeekendCaloriesScreen.dom.test.tsx
  - components/nutrition/__tests__/WeekendCaloriesLinkCard.dom.test.tsx
tables: [nutrition_goals, nutrition_checkins, user_metrics, fasted_days, nutrition_target_periods]
settings: [disable_minimum_calories, intuitive_eating_mode, enable_fasted_day, use_bf_for_calculations, training_carb_days, activity_target, activity_target_steps, activity_target_invite_dismissed, weekend_calorie_extra, weekend_calorie_enabled_from]
related: [weekly-review, food-diary, body-metrics, goals, comeback-mode, profile, progress-analytics]
runtime: []
---

# Nutrition goals

## Overview

A nutrition goal is your daily calorie target and its protein, carbs, fat and fiber split, plus an optional target weight, body fat, BMI or FFMI and a target date. Musclog calculates a starting target from your profile, or, in dynamic mode, moves it as your weight trend and logged food change. The goal drives the calorie bar on the diary and the summary card. Check-ins record your progress against the goal over time. An opt-in activity target (off by default) adjusts the day-facing target by today's net activity.

## Availability

- Platforms: Android, iOS and web, one code path (`NutritionGoalsBody` is shared by the modal and onboarding).
- No subscription or permission is needed.
- Dynamic mode needs enough weight and food history; the form lists the required fields ("Dynamic mode needs more information" in `nutritionGoals.dynamicRequiredFields`).
- The minimum calorie floor is on by default. "Disable minimum calorie floor" in Settings → Advanced settings lets targets go below the default minimums (1200 / 1500 kcal, per its subtitle).
- Intuitive tracking mode (`intuitive_eating_mode`, Settings → Basic) hides tracked amounts on the daily summary card and states no calorie goal.
- Fasting days (`enable_fasted_day`, Settings → Advanced) count a day you mark as fasting as a real 0-calorie day in averages. See [food-diary](food-diary.md).

## Sub-features

- Retro styling: In both Retro themes the current calorie target uses the italic display face, and goal management uses retro typography for section headings.

- `manual`: you type the calories and macros.
- `daily`: the target is recalculated each day from current stats and the goal timeline ("Daily targets are auto-calculated each day…").
- `dynamic`: the target follows your weight trend and empirical TDEE (`useEmpiricalTDEE`, `utils/dynamicNutritionTarget.ts`).
- `weekly`: the weekly goal mode; weekly periods are approved in [weekly-review](weekly-review.md). Each approved period is a dated target in `nutrition_target_periods`, effective from the day after the approval, and the app reads the target for a given day from these periods.
- `check-ins`: nutrition check-ins listed under "Nutrition check-ins" in Goals management ("Check-ins are created when you set up a nutrition goal").
- `no-body-data`: without a profile, weight and height, "New goal" offers only manual entry and says why, and Daily mode says what is missing instead of a retry. A goal with no calories cannot be saved.
- `safety`: warnings for a target below the minimum, a cut while underweight, or an underweight target goal.
- `training-days`: weekdays you pick get more carbs and the other days a little less, with the same weekly total (`training_carb_days`, none picked by default). When Activity target is on it replaces this fixed shift.
- `activity-target`: off by default (`activity_target`). While off, a dismissable invitation line under the daily summary (`activity_target_invite_dismissed`) opens the screen; while on, the line reports today's activity or steps (or the no-activity state) and opens the screen. The target is average target − 28-day average activity (profile estimate until 14 recorded days) + today's net activity (finished workouts, sports and stored steps, with estimated steps from sports removed); the whole difference goes to net carbs while protein, fat and fiber stay, floored at the calorie minimum unless disabled and at zero carbs, with notes when a limit applies. Rows and totals add up exactly in kcal and kJ in the chosen energy unit. The screen has two switches (`activity_target`, `activity_target_steps`) and explains where the extra energy goes. It is unavailable with intuitive eating or without a goal. Only finished logs and stored steps count. App-estimated cardio energy is netted from stored estimate facts and explicit `calories_source`/`calories_estimate_weight_kg` provenance; legacy, manual and watch values stay supplied. Editing a cardio log with unchanged duration, effort and distance preserves the estimate and its net value; a person-entered calorie becomes an override. Observers refresh on workout, steps, weight, profile, intuitive-eating and settings changes. "Today" appears only on today's local date; other dates use neutral wording, and a future day with no activity draws no no-activity row.
- `weekend-calories`: off by default (`weekend_calorie_extra`). Goals management → current goal → Calories by day opens the screen: Saturday and Sunday get the extra and Monday to Friday give it back with the same weekly total, rounding in one weekday, stopping at whole steps before a weekday crosses the minimum floor. Applied only in resolveForDayDetails before training-day carbs and activity, the difference to net carbs, protein/fat/fiber unchanged; resolve, Weekly Review, measured expenditure and days closed before it was enabled do not change; unavailable with intuitive eating or no goal; kcal/kJ. With training-day carbs on, the rest-day cut and its rounding count toward the floor, the screen shows the same limit, floor note and final figures (weekday/weekend are averages when training days differ), and rounding applies only while the weekend shift moves days.
- `intuitive-tracking`: hides numbers on the summary card while you still log food.

## User navigation

- Settings → Profile (or the goal card) → "Set nutrition & body goals" (new goal) or "Edit goal" (`nutritionGoals.editTitle`).
- Goals management (`GoalsManagementModal`) from the food screen, Home, Workouts and Weekly Review. Its tabs are "Nutrition & body" and "Fitness & exercise". The nutrition tab shows "Current goals", "Goals history" (with "Load more" while older goals remain), "New goal" and the check-in list. Under the current goal the "Calories by day" card ("More calories on Saturday and Sunday, fewer Monday to Friday, with the same weekly total.") closes the modal and opens `/app/nutrition/weekend-calories`; its screen title is also "Calories by day".
- From the day summary card, the empty state button "Set goals" (`dailySummaryCard.setGoals`) opens the goal form. The activity line inside the summary card opens `/app/nutrition/activity-target?date=…`; the screen's switches are inline, and its title is "Your target today" on today's local date and "Your target" on other dates.
- Goal form buttons: "Save goals" for a new goal, "Update goal" when editing; "Adjust goals manually" switches to manual fields.
- Leave with the Close button or the header back action.

- Advanced settings → Use body fat for calculations (`use_bf_for_calculations`, off by default) makes the calorie and protein formulas use your latest body-fat reading. When it is off they ignore body fat.

## User journeys

1. Set a first goal. No goal → food screen summary card → "Set goals" → choose the goal mode (Manual, Daily or Weekly) → fill the fields or accept the calculated ones → "Save goals". The summary card shows the calorie target.
2. Edit a goal. Goals management → Nutrition & body → "Current goals" → Edit → change values → "Update goal". Earlier values stay in "Goals history".
3. Manual values. In the form choose "Adjust goals manually" → type calories or macros → "Save goals". Macros that do not add up to the calories show a warning.
4. Dynamic goal. Goal mode "Dynamic" → confirm the fields it lists → "Accept and continue". Missing fields show "Dynamic mode needs more information" and nothing is saved.
5. Safety warning. Enter a calorie target below the minimum → the form shows "This is below the minimum Musclog recommends for you…". Saving is still possible; the warning says to ask a doctor.
6. Minimum floor off. Settings → Advanced settings → "Disable minimum calorie floor" → confirm → targets may go below 1200 / 1500 kcal.
7. Check-in. Goals management → Nutrition & body → a check-in row → "Edit check-in" changes its target weight or body fat. "Delete check-in" removes it.
8. Intuitive tracking. Settings → Basic → "Intuitive tracking mode" on → the summary card shows "000" and hidden macros instead of numbers.
9. More carbs on training days. Goals management → Nutrition & body → "More carbs on training days" under the current goal → tap the weekdays you train. The card shows the calories and carbs of a training day and a rest day; the diary target follows the day and a line under the summary card says which kind of day it is. Unpick every day to turn it off.
10. Error. If a save fails, the form shows "Error saving goals" in a snackbar and keeps your input.
11. Activity target. Tap the line under the daily summary → "Your target today" (or "Your target" on another local date) shows the activity and step rows, the where-goes card, the two switches and the tip. Turn "Adjust with my activity" on: the diary target changes by today's net activity and the training-day carb shift stops applying for that day. Turn it off again or dismiss the invitation; the dismissal stays hidden. With intuitive eating on or no goal the feature is unavailable, and on a future day with no activity no empty row is drawn.
12. Weekend calories. Goals management → Nutrition & body → current goal → "Calories by day" → turn "More on the weekend" on: the default extra (300 kcal) applies, the stepper moves it in 50-kcal steps up to the floor-limited or rule maximum and stops at whole steps before any weekday crosses the minimum floor, and the seven bars plus Weekdays/Weekend figures show the week. Off hides the stepper. With intuitive eating on or no goal the screen shows "Not available"; a load failure shows "Could not load your week" with "Try again".

## Programmatic interaction

- Route: `/app/nutrition/food` (goal form and goals management open as modals from it); `/app/nutrition/activity-target` with an optional `date` parameter opens the activity target screen; `/app/nutrition/weekend-calories` opens the weekend calories screen. Seed data first on a fresh profile (see the test data notes in the verification skill).
- No `testID` attributes in the goal form components; the activity line has `activity-target-invite` and `activity-target-line`, and the weekend screen has `weekend-calories-header`, `weekend-calories-switch`, `weekend-calories-extra`, `weekend-calories-increase`, `weekend-calories-decrease`, `weekend-calories-weekday-value`, `weekend-calories-weekend-value`, `weekend-calories-floor-note`, `weekend-calories-max-note`, `weekend-calories-minimum-note`. Locate by visible text: "Set nutrition & body goals", "Save goals", "Update goal", "Adjust goals manually", "Goals management", "Current goals", "Goals history", "Nutrition check-ins", "Your target today", "Your target", "Adjust with my activity", "Count steps", "Calories by day", "More on the weekend".
- Existing automation: `components/__tests__/NutritionGoalsBody.dom.test.tsx` renders the form; no end-to-end test drives it.

## Verification
- On a short screen, use the down arrow above the fixed buttons in the nutrition goal form to reach the end. Check that the arrow disappears there.

- Saving a goal writes a `nutrition_goals` row with the calories, macros and mode. Updating a goal keeps the previous row for history.
- Check-ins appear as `nutrition_checkins` rows created when a goal is set.
- The summary card's calorie target equals the saved goal calories (or the calculated daily value in daily and dynamic modes).
- Disabling the minimum floor changes the warning text for a low target; the floor value itself is not stored.
- Intuitive tracking changes only the display; the diary rows are unchanged.
- Activity target: with `activity_target` on the day's resolved target equals average target − 28-day average activity + today's net activity, the difference goes to net carbs, and rows sum to the total in kcal and kJ; with intuitive eating on or no goal the feature is unavailable; app-estimated cardio energy is netted from its stored estimate weight while manual, watch and legacy values stay as supplied; a log edit with unchanged facts preserves provenance. The line and title use today wording only on today's local date and hide the empty row on future days (`activityTargetCopy.test.ts`, `ActivityTarget*.dom.test.tsx`, `activityTarget.test.ts`, `NutritionTargetService.activity.test.ts`, `useActivityTargetScreen.test.ts`, `useNutritionGoalForDate.activity.test.ts`).
- Weekend calories: switching on writes `weekend_calorie_extra` (default 300) and `weekend_calorie_enabled_from` (today), the stepper saves whole 50-kcal steps, and the bars/figures show weekday and weekend values in kcal/kJ; floor and max notes appear when reached. `resolveForDayDetails` adds the day's plan and puts the difference in net carbs while protein, fat and fiber stay; training-day carbs and the weekend extra both start from the base target so a week totals 7 × base and no day goes below the floor. `resolve` does not change, and intuitive eating or no goal shows Not available (`weekCalories.test.ts`, `NutritionTargetService.weekend.test.ts`, `useWeekendCaloriesScreen.test.ts`, `WeekendCalories*.dom.test.tsx`, `weekendCaloriesSettings.test.ts`).
- Tests: `NutritionGoalService.test.ts`, `NutritionCheckinService.test.ts`, `NutritionGoalsBody.dom.test.tsx`, `nutritionCalculator.test.ts`, `nutritionSafety.test.ts`, `dynamicNutritionTarget.test.ts`, `historicalNutritionParams.test.ts`. The tests pin the formulas and writers, not the modal flow.

## Implementation references

- Form and modals: `components/NutritionGoalsBody.tsx`, `components/modals/NutritionGoalsModal.tsx`, `components/modals/GoalsManagementModal.tsx`, `components/modals/CheckinDetailsModal.tsx`.
- Writers: `database/services/NutritionGoalService.ts` (`updateGoal` is the one edit path), `NutritionTargetService.ts` (resolves the target on every consumer), `NutritionCheckinService.ts`.
- Calculation: `utils/nutritionCalculator.ts` (`getMinCalories`, the formula), `utils/nutritionSafety.ts` (`goalSafetyWarnings`), `utils/dynamicNutritionTarget.ts`.
- Empirical TDEE: `hooks/useEmpiricalTDEE.ts`, `utils/historicalNutritionParams.ts`. The formula plan Home, Progress and the goal sheets read is `hooks/useDefaultNutritionGoals.ts`, which reloads when the latest weight, height or body fat changes and reports `needsBodyData` while there is no weight and height.
- Fasted-day coverage: `database/nutritionDayCoverage.ts`.
- Activity target: `utils/activityTarget.ts` (pure 28-day average, net contributions, rows), `components/nutrition/ActivityTargetLine.tsx`, `ActivityTargetScreen.tsx`, `hooks/useActivityTargetScreen.ts`, `hooks/nutritionGoalObservers.ts`, `app/app/nutrition/activity-target.tsx`; provenance and cardio edit preservation in [cardio](cardio.md).
- Weekend calories: utils/weekCalories.ts (pure plan), components/nutrition/WeekendCaloriesScreen.tsx, components/nutrition/WeekendCaloriesLinkCard.tsx, hooks/useWeekendCaloriesScreen.ts, app/app/nutrition/weekend-calories.tsx.

## Gotchas

- Intended: fiber is a separate additive macro in goals; total calories are protein × 4 + carbs × 4 + fat × 9 + fiber × 2. Goal carbs are net carbs.
- Intended: only day-facing readers (diary, Home, widget, coach, meal plans and meal prep) use `NutritionTargetService.resolveForDay`. The goal card, goal edits, Weekly Review and measured expenditure use the base target from `resolve`. A rest day never goes below the calorie minimum, and a changed choice also changes the targets shown on past days. When Activity target is on it replaces the training-day carb shift in `resolveForDay`, and `resolve` stays unchanged.
- Intended: weekend calories are applied only in resolveForDayDetails, before training-day carbs and the activity target; resolve stays unchanged and weekend_calorie_enabled_from stops past days closed before enabling from changing. The weekend step from Monday to Friday starts from the base target (rounding absorbed by Monday), training-day carb rounding is absorbed once on a rest day only when the weekend shift moves days, and with both on the weekend plan accounts for the rest-day cut and rounding so no day goes below the floor and the week totals 7 × base.
- Intended: activity target observers watch workout logs, stored `daily_steps`, weight `user_metrics`, profile fields used by estimates/minimums, intuitive eating and settings, so a profile/weight/intuitive change re-resolves the line and screen. A future day with zero activity has no no-activity row, and non-today dates use neutral wording.
- Intended: goal edits go through `NutritionGoalService.updateGoal`, which closes or replaces periods and updates the goal in one batch. Do not write the goal row and periods separately.
- Intended: the empirical TDEE uses the 30 days ending today, or a past window with a visible note when recent data is too thin. It never spans a gap in food logs.
- Intended: with fasting days enabled, a fasted day counts as 0 kcal in averages; an unflagged empty day is skipped.
- Intended: weeks 1–2 of a comeback use the formula only (see [comeback-mode](comeback-mode.md)).
- Observed: the minimum floor values (1200 / 1500 kcal) appear in copy only; the code path is `getMinCalories(gender, bmr)`.
- Observed: the Weekly Review is where a weekly goal change is approved; this page does not show that flow.

## Verification status

- Source: inspected the goal form, goals management, the goal and check-in services, the calculator and safety utilities, and the weekend calories screen/hook.
- Tests: service, calculator, safety, form and weekend-screen tests exist; no test drives the modal flow end to end.
- Runtime: not exercised.
