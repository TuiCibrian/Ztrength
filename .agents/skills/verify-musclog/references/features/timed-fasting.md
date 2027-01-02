---
id: timed-fasting
title: Timed fasting
summary: Timed fasts with daily or weekly plans, a ring timer, history with streak and average, a target alert and a prompt when food is logged during a fast.
area: food
platforms: [android, ios, web]
status: shipped
keywords: [fasting, fast, 16/8, 12/12, 14/10, 20/4, 23/1, 5/2, 6/1, streak]
routes: [/app/nutrition/fasting, /app/nutrition/fasting-plans]
sources:
  - components/fasting/
  - app/app/nutrition/fasting.tsx
  - app/app/nutrition/fasting-plans.tsx
  - constants/fastingRoutes.ts
  - database/models/Fast.ts
  - database/services/FastingService.ts
  - database/fastingRecipeSchema.ts
  - hooks/useActiveFast.ts
  - services/FastingNotificationService.ts
  - utils/fasting/
tests:
  - utils/fasting/__tests__/fasting.test.ts
  - utils/fasting/__tests__/fastingNotificationPolicy.test.ts
  - utils/fasting/__tests__/fastingStory.test.ts
  - database/services/__tests__/fasting.integration.test.ts
  - services/__tests__/FastingNotificationService.test.ts
  - hooks/__tests__/useActiveFast.test.ts
  - components/fasting/__tests__/FastingCards.dom.test.tsx
  - components/fasting/__tests__/FastingPlansContent.dom.test.tsx
  - components/fasting/__tests__/FastingScreenContent.dom.test.tsx
  - components/fasting/__tests__/FastingTimeEditModal.dom.test.tsx
  - utils/__tests__/notificationResponse.test.ts
testIds: [fasting-open-plans, fasting-start, fasting-end, fasting-change-start, fasting-change-plan, fasting-notify-switch, fasting-warning-accept, fasting-weekly-days-hint, fasting-plans-loading, fasting-notice, fasting-streak-value, fasting-average-value, fasting-action-error, fasting-time-save, fasting-time-error, open-fast-card, weekly-fasting-day-marker]
settings: [fasting_last_plan, fasting_weekly_days, fasting_notify_at_target, fasting_food_prompt_fast_id]
tables: [fasts]
related: [food-diary, nutrition-goals, notifications, food-logging]
runtime: []
---

# Timed fasting

## Overview

Start a timed fast with a daily or weekly plan, watch elapsed time against the stored start and target times, and review finished fasts with their streak and average. Timed fasting is separate from the diary's Fasting days flag: it never writes `fasted_days`, never changes calorie targets, and weekly plan days only show a marker card on the diary.

## Availability

- Android, iOS and web share the same screens and components; no `.web.tsx` siblings. Notification delivery is a no-op on web (`utils/notifications.web.ts` stub), while the in-app timer, history and prompt work there.
- No setting gates timed fasting. The existing Fasting days setting (`enable_fasted_day`) belongs only to the diary's `fasted_days` flag.
- Plans come from `data/rules/nutrition.json` (`fasting`): daily 12/12, 14/10, 16/8, 20/4 and 23/1, and weekly 5/2 and 6/1. Warning plans (20/4, 23/1 and both weekly plans) are hidden for a profile whose stored birthday is under 18 (`warningAge` 18), falling back to the default 16/8 plan.
- One open fast at a time, no overlap with another fast, no future start or end, and an end not before the start; `FastingService` checks inside the writer. Restoring a deleted fast repeats the checks.
- The target notification is off until the active-fast switch is turned on (`fasting_notify_at_target`). Turning it on asks system notification permission and schedules the target; it does not turn the app notifications switch on. While notices cannot arrive, the shared "Notifications are off" line with "Turn on" appears under the switch; with the app notifications switch off the switch shows off and is disabled, and "Turn on" opens the notification settings modal (otherwise it asks for the system permission).

## Sub-features

- `plans`: plan labels (`12/12`, `14/10`, `16/8`, `20/4`, `23/1`, `5/2`, `6/1`) split into "Every day" and "Per week" lists; the selected row shows a green check and "Your plan now", and its subtitle names starter/strict/weekly hints. A medical notice is always shown on the Plans screen.
- `start-fast`: shows "Plan 16/8", a summary ("16 hours of fasting, 8 to eat" or "24 hours of fasting"), "Change plan", "Start fast", and for warning plans a "Health warning" panel with the "I understand" chip (`fasting-warning-accept`) that must be selected before starting. For a weekly plan, a day picker requires exactly the plan's low-calorie day count ("Choose 2 days").
- `active-fast`: a ring shows elapsed `HH:MM` of the target; "Started" and "Ends" labels use today/yesterday/tomorrow or a date; past the target the ring stays full with "Target reached" while the clock keeps counting. "End fast" stores the end time; "Change start time" opens the edit sheet; the switch row is "Notify me when it ends".
- `weekly-days`: a weekly plan saves chosen weekdays in `fasting_weekly_days`; on a chosen day with a complete selection the diary shows the "Weekly fasting day" card ("Plan 5/2: today is one of your fasting days. Your calorie target doesn't change."). No calorie target changes and no `fasted_days` row is written.
- `history`: the Plans screen lists finished fasts (newest first) with plan, date-range and duration, plus "Streak" and "Average" (`—` when empty). A streak day needs a finished fast that reached its own target; today may still be open, and a weekly plan skips non-chosen days but breaks on a missing past chosen day. Tapping a row opens "Edit fast" (start and end date/time); the trash icon deletes it with a "Fast deleted" snackbar and Undo.
- `food-prompt`: logging food while a fast is open (NutritionService, mealPrep or Saved For Later) opens "End the fast?" once per fast: "You logged food at {{time}}. End the fast at that time?" with "End fast" (finishes at that logged time and cancels the notification) and "Keep going" (records the fast id in `fasting_food_prompt_fast_id`, no more prompts for that fast). Logs dated before the fast start are ignored; future log dates are clamped to now.
- `target-notification`: one local notification at `startedAt + targetMinutes` (`fasting-target-<id>`) when the switch and app notifications are on; quiet hours and pause suppress it, changing the start time replans it, and ending, disabling or the food prompt cancels it. A tap opens `/app/nutrition/fasting`.
- `entry-cards`: `OpenFastCard` ("Fasting in progress" with elapsed clock) appears on Food and Home while a fast is open and opens `/app/nutrition/fasting`; hidden while the nutrition lock is on.

## User navigation

- `/app/nutrition/fasting`: title "Fasting"; the header's "Fasting plans" icon (`fasting-open-plans`) pushes `/app/nutrition/fasting-plans`. `/app/nutrition/fasting-plans`: title "Fasting plans".
- Food screen → header "More options" (`testID="food-screen-menu"`) or the daily summary card menu → "Fasting" ("Start a fast or follow your plan") opens `/app/nutrition/fasting`. The active-fast card on Food and Home opens it too.
- Start view: "Change plan" or the header icon opens Plans; select a plan row (`fasting-plan-<id>`) to save it as the last plan; back returns to Fasting. Pick weekly days in the picker; tap "I understand" on a warning plan; "Start fast".
- Active view: "End fast", "Change start time" (full-screen edit with date and time pickers and "Save"), and the "Notify me when it ends" switch. Plans back returns to Fasting.
- History: tap a finished fast row (`fasting-history-<id>`) → "Edit fast" sheet with "Start date", "Start time", "End date", "End time", "Save"; the delete button (`fasting-delete-<id>`) removes it with Undo. Errors such as a future time, overlap or end before start show in the sheet.
- Leave any screen with Back; a notification tap opens Fasting.

## User journeys

1. Start a fast: Food → More options → Fasting → Start fast (16/8 default). Expected: active ring shows 00:00 and target 16 hours, "Fasting in progress" appears on Food and Home, and the `fasts` row has `ended_at` empty.
2. Warning plan and weekly days: Change plan → 20/4, 23/1, 5/2 or 6/1 (hidden under 18). "Start fast" stays disabled until "I understand" is tapped and, for weekly plans, exactly 2 days (5/2) or 1 day (6/1) are chosen. On a chosen day the diary shows the marker card and calorie targets do not change.
3. Reach and pass the target: at target time the ring fills and reads "Target reached"; the elapsed clock keeps counting past it. End fast writes the end time and adds the fast to history; the target notification is cancelled.
4. Change the start time: active → Change start time → pick date/time → Save. The ring, started/ends times and notification move; a future or overlapping time shows an error and changes nothing.
5. History and undo: Fasting plans shows finished fasts, streak and average; tap a row → Edit fast → change start/end → Save. Delete → "Fast deleted" snackbar → Undo restores the row (revalidating overlap/open-fast rules). With no finished fasts it says "No finished fasts yet" and shows `—`.
6. Log food during a fast: log a food dated inside the open fast. Expected: "End the fast?" dialog with the logged time; End fast closes the fast at that time and cancels its notification; Keep going closes the dialog and does not ask again for that fast. A food dated before the start does not prompt. With the nutrition lock on the prompt is hidden and discarded.
7. Notify me: turn on "Notify me when it ends" (asks permission, turns app notifications on): one notification is scheduled at the target. Turning it off cancels it. With notifications off in system settings it schedules nothing.
8. Errors: a load failure on Fasting or Plans shows "Something went wrong. Please try again." with Try again; invalid start/overlap errors appear under the active or edit controls.

## Programmatic interaction

- Routes: `/app/nutrition/fasting` and `/app/nutrition/fasting-plans`, both pushed screens with `ScreenHeader` and the `nutrition` lock. A fresh web profile redirects to onboarding, so seed first.
- testIDs: `fasting-open-plans`, `fasting-start`, `fasting-end`, `fasting-change-start`, `fasting-change-plan`, `fasting-warning-accept`, `fasting-weekly-days-hint`, `fasting-notify-switch`, `fasting-loading`, `fasting-action-error`, `fasting-plans-loading`, `fasting-notice`, `fasting-streak-value`, `fasting-average-value`, `fasting-time-save`, `fasting-time-error`, `open-fast-card`, `weekly-fasting-day-marker`; list rows use `fasting-plan-row-<planId>`, `fasting-plan-<planId>`, `fasting-history-<id>` and `fasting-delete-<id>`.
- State: `fasts` rows (`plan_id`, `target_minutes`, `started_at`, `timezone`, nullable `ended_at`, `deleted_at`); settings `fasting_last_plan` (default `16_8`), `fasting_weekly_days`, `fasting_notify_at_target`, `fasting_food_prompt_fast_id`. LokiJS persists on web (wait about 500 ms after writes).
- Drive the entry from Food's header menu (`food-screen-menu`), then tap visible labels such as "Start fast", "End fast", "Change plan", "Edit fast", "Save". No automated test drives the screen end to end.

## Verification

- Starting writes a live `fasts` row with `ended_at` null; ending sets `ended_at`; changing start updates `started_at`; editing a finished fast updates `started_at`/`ended_at`; deleting stamps `deleted_at` and Undo restores it. `fasted_days` stays byte-for-byte untouched throughout.
- Weekly plan days: with a complete `fasting_weekly_days` selection on a chosen weekday, `WeeklyFastingDayMarker` shows on the diary; an incomplete or stale selection shows nothing; `NutritionTargetService.resolveForDayDetails` gives the same targets as without the plan.
- Notifications: planning tests cover quiet hours and pause suppression, target time, cancelling the previous target before scheduling, and the tap route; real delivery, permission dialogs and lock-screen text need a device.
- Food prompt: logging inside the fast asks once, Keep going stores the fast id, End fast finishes at the logged time, logs before the start do not prompt, and the nutrition lock hides and clears a pending prompt.
- History/streak/average: `utils/fasting/streak.ts` and `average.ts` compute target-met streaks (daily and weekly rules) and average duration; `FastingPlansContent.dom.test.tsx` covers lists, edit/delete/undo, empty state and stale weekly days.
- Covered by tests: `fasting.test.ts`, `fasting.integration.test.ts`, `fastingNotificationPolicy.test.ts`, `FastingNotificationService.test.ts`, `useActiveFast.test.ts`, `FastingCards.dom.test.tsx` (including the root food prompt host), `FastingScreenContent.dom.test.tsx`, `FastingPlansContent.dom.test.tsx`, `FastingTimeEditModal.dom.test.tsx`, `notificationResponse.test.ts` and `fastingStory.test.ts`.
- Not seen on screen: layout, ring colours and label fit at 360 wide in Spanish, German and Russian were not observed; runtime is not exercised.

## Implementation references

- Screens and modals: `components/fasting/FastingScreenContent.tsx`, `FastingPlansContent.tsx`, `FastingRing.tsx`, `OpenFastCard.tsx`, `WeeklyFastingDayMarker.tsx`, `FastingTimeEditModal.tsx`, `FastingFoodPromptHost.tsx`; routes `app/app/nutrition/fasting.tsx`, `app/app/nutrition/fasting-plans.tsx`, `constants/fastingRoutes.ts`; root host mounted in `app/app/_layout.tsx`.
- Data and logic: `database/models/Fast.ts`, `database/services/FastingService.ts`, `database/fastingRecipeSchema.ts` (`fastsTable`), `hooks/useActiveFast.ts`, `utils/fasting/` (`plans.ts`, `progress.ts`, `streak.ts`, `average.ts`, `format.ts`, `foodPrompt.ts`, `events.ts`, `errors.ts`, `types.ts`); plans and rules in `data/rules/nutrition.json` (`fasting`) through `utils/rules/nutrition.ts`.
- Notifications: `services/FastingNotificationService.ts`, `utils/notificationPolicy.ts` (`planFastingTargetNotification`), `utils/notifications.ts` (`fasting-target` tap), `constants/notificationActions.ts` (`FASTING_TARGET_NOTIFICATION_TYPE`), `services/notificationRefresh.ts`.
- Entry points: `app/app/(tabs)/nutrition/food.tsx` (header menu and `OpenFastCard`/`WeeklyFastingDayMarker` above the diary), `components/DailySummaryBottomMenu.tsx` (Fasting item), `components/home/HomeBody.tsx` (`OpenFastCard`).

## Gotchas

- Intended: timed fasts are separate from Fasting Days. `fasts` never marks `fasted_days`, never changes averages or calorie targets, and weekly plan days only draw the diary marker.
- Intended: only one open fast; start, finish, updateStart, updateEnd, updateFinishedRange and restore all validate future times, end-before-start and overlap inside `database.write()`.
- Intended: warning plans are hidden below the stored-birthday age 18 and the effective plan falls back to 16/8; warning acceptance resets when the effective plan changes; a weekly plan cannot start until its exact day count is selected.
- Intended: the elapsed clock uses only the stored start and target, keeps counting past the target while the ring caps at 100%, and shows "Target reached".
- Intended: the food prompt asks once per fast; Keep going remembers the fast id in `fasting_food_prompt_fast_id`, logs dated before the start are ignored and future log dates clamp to now; the nutrition lock clears and hides a pending prompt.
- Intended: the target notification preference persists across fasts, asks permission only when switched on, cancels the old target by type before scheduling, and schedules nothing during quiet hours or a pause.
- Observed: `FastingPlansContent` reads finished history from up to 200 live `fasts` rows; the list keeps only rows with `endedAt != null`, so an open fast never appears in history.

## Verification status

- Source: inspected the fasting screens/components, `FastingService`, `useActiveFast`, `utils/fasting/`, `FastingNotificationService`, the tap route, the food prompt host and the diary/Home entry points.
- Tests: unit, integration and DOM tests cover plans, progress, streak, average, writes and validation, notification planning and tap, the food prompt, and the screens; OS notification delivery, permission dialogs and layout were not exercised.
- Runtime: not exercised.
