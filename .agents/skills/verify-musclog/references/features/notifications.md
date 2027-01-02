---
id: notifications
title: Notifications
summary: Local reminders for workouts, rest alerts, nutrition, water, weekly review, cycle and comeback, with quiet hours and a pause.
area: system
platforms: [android, ios]
status: shipped
keywords: [reminder, alert, rest timer, quiet hours, pause, weekly review reminder]
gates: [notifications permission]
routes:
  - /app/settings
  - /app/workout/workout-session
  - /app/nutrition/food
  - /app/nutrition/fasting
  - /app/nutrition/recipe-cook
sources:
  - components/modals/NotificationsModal.tsx
  - components/modals/NotificationsSettingsModal.tsx
  - components/workout/RestAlertsPrompt.tsx
  - components/workout/WorkoutReminderExplainerSheet.tsx
  - utils/workoutReminderExplainer.ts
  - services/NotificationService.ts
  - services/NutritionNotificationService.ts
  - services/WaterNotificationService.ts
  - services/FastingNotificationService.ts
  - services/RecipeTimerNotificationService.ts
  - services/CycleNotificationService.ts
  - services/ComebackNotificationService.ts
  - services/YearReviewNotificationService.ts
  - services/FreshStartNotificationService.ts
  - services/notificationScheduling.ts
  - services/notificationRefresh.ts
  - services/notificationReplan.ts
  - hooks/useNotificationDelivery.ts
  - components/notifications/NotificationsOffNotice.tsx
  - utils/notificationPolicy.ts
  - utils/notifications.ts
  - utils/notifications.web.ts
  - constants/notificationActions.ts
tests:
  - services/__tests__/NotificationService.test.ts
  - services/__tests__/NutritionNotificationService.test.ts
  - services/__tests__/WaterNotificationService.test.ts
  - services/__tests__/FastingNotificationService.test.ts
  - services/__tests__/RecipeTimerNotificationService.test.ts
  - utils/fasting/__tests__/fastingNotificationPolicy.test.ts
  - services/__tests__/notificationRefresh.test.ts
  - hooks/__tests__/useNotificationDelivery.test.ts
  - components/notifications/__tests__/NotificationsOffNotice.dom.test.tsx
  - utils/__tests__/notificationPolicy.test.ts
  - utils/__tests__/notificationResponse.test.ts
  - utils/comeback/__tests__/comebackNotifications.test.ts
  - utils/cycle/__tests__/cycleReminders.test.ts
  - utils/__tests__/weeklyReviewNotifications.test.ts
settings:
  - tracking_focus
  - notifications
  - notifications_workout_reminders
  - notifications_active_workout
  - notifications_nutrition_overview
  - notifications_menstrual_cycle
  - notifications_rest_timer
  - notifications_workout_duration
  - notifications_weekly_review
  - fasting_notify_at_target
  - water_reminders_enabled
  - water_reminder_start_hour
  - water_reminder_end_hour
  - water_reminder_every_hours
  - notification_preferences
  - rest_alert_sound
  - rest_haptic_strength
  - rest_heads_up_seconds
  - cycle_notification_style
  - auto_start_rest_timer
  - week_start
related: [tracking-focus, settings, workout-session, weekly-review, cycle-tracking, comeback-mode, year-in-review, food-diary, home, goals]
runtime: []
---

# Notifications

## Overview

Musclog schedules its own reminders on the phone: a workout due on a planned day, the end of a rest between sets, a nightly nutrition overview, check-ins, the Weekly Review being ready, a weekly goal slipping, water reminders while behind the day's goal, cycle reminders, a timed fast reaching its target, recipe step timers and a welcome-back nudge after a break. Everything is local. No server sends them, and nothing is sent until the person turns the matching switch on. Quiet hours and a pause silence the planned reminders; rest alerts and an active workout are never silenced.

## Availability

- Platforms: Android and iOS. The web build does nothing: `utils/notifications.web.ts` is a no-op stub and `refreshAllNotifications()` returns at once when `Platform.OS === 'web'` (`services/notificationRefresh.ts`). `RestAlertsPrompt` also returns early on web.
- Permission: the system notification permission is asked in context, never at launch. The rest-alert prompt asks once, after the first completed set (`components/workout/RestAlertsPrompt.tsx`, flag `rest_alerts_prompted`). Cycle reminders ask when the person turns a reminder on (`CycleNotificationService.enableCycleReminders`); water reminders ask when turned on in water settings and also ensure the master notifications switch is on.
- The settings screen shows the permission state as "allowed", "blocked", "not asked yet" or "not supported" (`settings.notificationsSettings.permission.*`).
- Notification delivery itself is not verifiable on the web build or in Jest; see Verification.
- No subscription or AI provider is needed.
- Focus gating: `refreshAllNotifications()` reads `tracking_focus` once and backs off the other domain (`nutrition` skips workout reminders and goal-at-risk; `workout` skips nightly overview and nutrition check-ins). Live-session alerts stay active regardless of focus. `NotificationsSettingsModal` hides the other activity's toggles and shows an explanatory note (`settings.notificationsSettings.hiddenByFocus.*`).

## Sub-features

- `main-toggle`: "Enable notifications" turns all app notifications on or off (`notifications`).
- `during-workouts`: "Active workout" (persistent timer notification, `notifications_active_workout`), "Rest timer alerts" (`notifications_rest_timer`), "Repeat rest alert" (one more reminder a minute later), "Long workout warning" after five hours (`notifications_workout_duration`), and "Unfinished workout reminder" 45 minutes after the last set.
- `rest-alert-settings`: the chime (`rest_alert_sound`), haptic strength (`rest_haptic_strength`) and heads-up seconds before the end of a rest (`rest_heads_up_seconds`). They are three independent settings.
- `your-training-plan`: "Workout reminders" (`notifications_workout_reminders`) on planned days, with an accountability style (Structured, Gentle, Flexible; Structured reminds on planned days, Gentle only when the weekly goal is slipping, Flexible never nudges) and "Remind me before the workout" lead time. The weekly goal notice (preference key `goalAtRisk`, type `goal-at-risk`) is configured in Training settings, not here: one notification at 18:00 on the last day the weekly goal can still be met, replacing the old goal-at-risk schedule. It uses the week's consistency goal from `ExerciseGoalService.getConsistencyGoals` via `goalSessionsForWeek`/`presentWeeklyGoal`, the saved week start and finished strength workouts counted by local start day in that week (`WorkoutService.getWeeklyStrengthWorkoutCount`); it is skipped with no goal, when the goal is met, when notices or the switch are off, when accountability is Flexible, during quiet hours or pause, and its tap opens `/app/workout/workouts`. It replans from the service layer after workout, past-workout, consistency-goal create/edit/delete and import undo changes. `NotificationsOffNotice` (with `useNotificationDelivery`) says in Training settings when notices cannot arrive and offers to turn them on.
- `reports-and-food`: "Daily nutrition overview" (`notifications_nutrition_overview`), Weekly Review ready (`notifications_weekly_review`), and "Menstrual cycle alerts" (`notifications_menstrual_cycle`).
- `water-reminders`: water settings' Reminders toggle (`water_reminders_enabled`, off by default), hours (`water_reminder_start_hour` / `water_reminder_end_hour`, default 09:00–21:00) and maximum frequency (`water_reminder_every_hours`, 1–6 hours, default 2). `planWaterReminders` schedules only future slots while behind the goal proportional to elapsed hours, respects quiet hours and pause, and schedules nothing once the goal is reached. `WaterNotificationService.scheduleWaterReminders` serializes recalculations, runs on boot/foreground refresh, after water changes/settings changes and after a queued water-widget drain, and a tapped water reminder opens the water screen. Water reminder recalculation is serialized, and queued water widget taps are drained and stored before recalculation, so reaching the goal cancels pending reminders even during a concurrent foreground refresh.
- `fasting-target`: one notification at the fast target (`fasting_notify_at_target`, off by default) when the app notifications switch is on; `planFastingTargetNotification` respects quiet hours and pause, `FastingNotificationService.scheduleTarget` cancels the previous target by type before scheduling and replans on start change, and ending or disabling cancels it. A tap opens `/app/nutrition/fasting` (behind the nutrition lock).
- `recipe-timers`: each recipe step timer schedules one notification (`recipe-timer-<id>`, channel `default`) while `SettingsService.getNotifications()` is on and permission is granted; the on-screen countdown keeps running without notifications. The tap opens `/app/nutrition/recipe-cook?id=<meal>&servings=<n>&step=<n>`; stopping or replacing a timer cancels its notification. A finished timer stays "Ready" in the app until dismissed.
- `fresh-start`: optional reminders from the Fresh start sheet (type `fresh-start`, identifiers `fresh-start-<yyyy-MM-dd>`), up to the next 7 days of one-shot notifications on the chosen weekdays and time; quiet hours and a pause apply, the accountability style and the Comeback back-off do not; a tap opens Home. See [fresh-start](fresh-start.md).
- `lock-screen`: "Full details" or "Minimal" text on the lock screen.
- `quiet-hours`: a daily window (default 22:00 to 07:00) that silences planned reminders.
- `pause`: silence planned reminders for 3 days or 1 week.
- `delivery`: a status line with the permission and the number of scheduled reminders, a "Send a test rest alert" button and "Open system notification settings".
- `workout-reminder-explainer`: tapping a workout reminder opens a sheet that says why it arrived and offers to change the setting.

## User navigation

- Settings → "Notifications" (in the app group; its subtitle reads "Workout, nutrition, and cycle alerts"). Route: `/app/settings`. The row opens `NotificationsSettingsModal`, a modal. Close it with the close control. The weekly goal notice switch lives in Settings → Training → Workout settings → Weekly goal card instead ("Warn if it's slipping", "On the last day possible"), together with the weekly goal itself and the `NotificationsOffNotice`.
- A tapped notification opens its screen (see Gotchas for the routing table): a workout reminder opens the workout explainer, a rest alert or unfinished workout opens the live session (`/app/workout/workout-session`), the nutrition overview opens the food diary (`/app/nutrition/food`), a fast target opens Fasting (`/app/nutrition/fasting`), and a recipe timer opens cooking mode at that step and servings (`/app/nutrition/recipe-cook`).
- Permission prompts appear in context: the rest-alert prompt after the first completed set, the cycle prompt when a cycle reminder is switched on.

- `NotificationsModal` lists today's notifications, such as AI insights and workout reminders, and is opened from Home (`app/app/(tabs)/index.tsx`).

## User journeys

1. Turn on workout reminders. Settings → Notifications → "Enable notifications" is on → "Workout reminders" on. If the system permission is "not asked yet", the first reminder request shows the system prompt. Result: the delivery line shows "allowed" and a count of scheduled reminders.
2. Set quiet hours. Turn on "Quiet hours", pick From and Until times. Result: planned reminders in that window are not scheduled. Rest alerts still sound.
3. Pause. Choose "Pause reminders" → "3 days" or "1 week". Result: planned reminders stop until the pause ends. "Off" clears it.
4. Rest alert. Finish a set in a live session with "Rest timer alerts" on. Result: when the rest ends a notification arrives (on a device). With "Repeat rest alert" on, a second one arrives a minute later if the next set has not started. The rest alert carries action buttons to add time and to start the next set (copy not checked here).
5. Send a test. In "Delivery" press "Send a test rest alert". Result: a test notification arrives on a device.
6. Blocked permission. If the status reads "blocked", press "Open system notification settings" and allow notifications there, then come back.
7. Workout reminder tap. Tap a workout reminder: the explainer sheet opens with the planned day and time and the settings that produced it.
8. Empty or off state. With the main toggle off, no notification is scheduled and the sections below it have no effect until it is on again.

## Programmatic interaction

- Route: `/app/settings` (Settings tab), then the "Notifications" row. The modal has no test ids in source; locate controls by visible text from `lang/locales/en-us/settings.json` under `notificationsSettings` (for example "Enable notifications", "Quiet hours", "Pause reminders", "Send a test rest alert").
- Automated driving of notifications is not possible on web: the web stub never schedules anything.
- Settings values can be read from the `settings` table (keys listed under Frontmatter `settings`), with the notification preferences as one JSON value under `notification_preferences`.

## Verification

- Visible: after turning an item on, the delivery line shows a higher count of scheduled reminders (needs a device, since scheduling runs only on Android and iOS).
- Persistence: the switches keep their state after a restart; the stored JSON lives in the `settings` table row for `notification_preferences`.
- Delivered notifications, the lock-screen text, the chime and haptics, the rest alert while the app is in the background, and the action buttons all need a device. Web and Jest cannot show them.
- Quiet hours and pause are decided by `utils/notificationPolicy.ts`; Jest covers the planning, not the OS. A fasting target inside quiet hours or a pause schedules nothing; a recipe timer schedules nothing when the app notifications switch is off or permission is denied.
- Web: nothing is scheduled; the settings screen still renders the controls.
- Error handling: a refused permission leaves the switches on but nothing is delivered; the status line says "blocked".

## Implementation references

- Settings UI: `components/modals/NotificationsSettingsModal.tsx`, opened from `app/app/(tabs)/settings.tsx`.
- Rules: `utils/notificationPolicy.ts` (quiet hours, pause, lead time, accountability, the 14-day workout window, `weeklyGoalRemaining` and `weeklyGoalNoticeDate` for the 18:00 last-day notice), `utils/weeklyReviewEmptyState.ts` (`weeklyReviewHalves` shared by the weekly review reminder so never-trained users' reminders still advance).
- Planners: `services/NotificationService.ts` (workout, goal at risk / weekly goal notice, live session), `services/NutritionNotificationService.ts` (overview, check-ins, weekly review reminder via `weeklyReviewHalves`), `services/WaterNotificationService.ts` (water reminders), `services/FastingNotificationService.ts` (fast target), `services/RecipeTimerNotificationService.ts` (recipe timers), `services/CycleNotificationService.ts`, `services/ComebackNotificationService.ts`, `services/YearReviewNotificationService.ts`; shared helpers in `services/notificationScheduling.ts`.
- Re-plan on boot, foreground, after a workout, and after focus switches: `services/notificationRefresh.ts` (`refreshAllNotifications`), serialized so overlapping refreshes do not race. `services/notificationReplan.ts` (`replanTrainingNotifications`) is the single trigger called from the services after workout complete/update/delete, past-workout save, cardio log/update, import commit/undo, consistency goal save/update/delete, and the settings services cover week start and goal notice preference. Screens no longer call refresh after these actions.
- Delivery notice: `hooks/useNotificationDelivery.ts` and `components/notifications/NotificationsOffNotice.tsx` tell when notices cannot arrive (permission, app switch) and offer to turn them on; reused by Training settings and water settings.
- The comeback back-off context is read with the tracking focus by `loadComebackContext(focus)` in `services/notificationRefresh.ts`: workout and food activity count only for the tracked activities, weigh-ins always. An explicitly paused comeback also backs off planned nudges that respect this context, and the weekly review reminder is not scheduled; pausing or resuming refreshes the reminder schedule.
- Tap routing and action buttons: `utils/notifications.ts`, channels and categories in `constants/notificationActions.ts`.
- Explainer: `components/workout/WorkoutReminderExplainerSheet.tsx`, `utils/workoutReminderExplainer.ts`.

## Gotchas

- Intended: reminders are one-off scheduled notifications, never repeating triggers, so they can skip a day already trained and honour a pause.
- Intended: rest alerts and the active-workout notification ignore quiet hours and the pause.
- Intended: stopping or changing a rest or work timer invalidates earlier notification scheduling still waiting on preferences, so stale requests cannot recreate its alert.
- Intended: stopping or changing a rest or work timer invalidates any earlier notification scheduling still waiting on preferences, so stale requests cannot recreate its alert.
- Intended: the cycle pill reminder's buttons are neutral ("Done", "Later", "Skip") so a discreet reminder does not reveal its purpose.
- Intended: `refreshAllNotifications()` runs on boot, every foreground, after a workout and through `replanTrainingNotifications` from the services that change workouts, past workouts, cardio logs, imports or consistency goals; it is the one place plans are rebuilt. Exact alarms are already allowed.
- Intended: the weekly goal notice counts finished strength workouts by local start day in the saved week start and takes the goal in force for that week; it is one notification at 18:00 on the last day the remaining sessions still fit, respects quiet hours and pause, and cancels/replaces any earlier one.
- The routing table in `utils/notifications.ts` sends: `weekly-review` to the Weekly Review (with `reviewId` when present), `goal-at-risk` to `/app/workout/workouts`, `nutrition-checkin` to a check-in route, `water-reminder` to `/app/nutrition/water`, `fasting-target` to `/app/nutrition/fasting`, `recipe-timer` to `/app/nutrition/recipe-cook` with its meal, step and servings (invalid data is ignored), `cycle` types to `/app/cycle`, `comeback-welcome` and `fresh-start` to `/app`.
- Observed: the Settings row is shown in the app group; whether it is hidden on web was not confirmed from source.
- Only the rest alert is `timeSensitive`; Android uses a separate `rest-timer` channel and `rest-timer-quiet` for the silent option.

## Verification status

- Source: inspected the settings modal, the planners, the policy, the refresh flow, the web stub and the tap routing.
- Tests: planning and policy unit tests exist (see Frontmatter `tests`), including the weekly goal notice policy, replan triggers, fasting target plan and recipe timer scheduling/tap; no test drives the OS delivery, the permission prompt or the lock screen.
- Runtime: not exercised.
