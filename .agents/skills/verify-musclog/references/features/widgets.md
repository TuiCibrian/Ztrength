---
id: widgets
title: Home screen widgets
summary: "Eight Android and iOS home screen widgets: nutrition, water, camera, heatmap, cycle, today's workout, weekly workouts and latest routines."
area: integrations
platforms: [android, ios]
status: shipped
keywords: [widget, home screen, launcher, nutrition widget, water widget, hydration, cycle widget, heatmap, shortcut, workout widget, streak, routines]
gates: [cycle lock, app lock]
sources:
  - widgets/
  - plugins/withWidgetDeepLinks.js
  - plugins/withWidgetProgressRing.js
  - plugins/withWaterWidget.js
  - plugins/withWorkoutWidgets.js
  - plugins/withWidgetRuntime.js
  - plugins/withMainActivityNewIntent.js
  - widgets/WorkoutTodayWidget.tsx
  - widgets/WeeklyWorkoutsWidget.tsx
  - widgets/LatestRoutinesWidget.tsx
  - widgets/workoutWidgetsSnapshot.ts
  - widgets/workoutWidgetData.ts
  - hooks/useWidgetWorkoutStart.ts
  - utils/widgetWorkoutStart.ts
  - app/+native-intent.tsx
tests:
  - widgets/__tests__/
  - plugins/__tests__/withWidgetProgressRing.test.ts
  - plugins/__tests__/withWaterWidget.test.ts
  - plugins/__tests__/withWidgetRuntime.test.ts
  - plugins/__tests__/withWorkoutWidgets.test.ts
  - plugins/__tests__/withMainActivityNewIntent.test.ts
  - widgets/__tests__/workoutWidgetsLayout.test.ts
  - widgets/__tests__/workoutWidgetsSnapshot.test.ts
  - widgets/__tests__/workoutWidgetData.test.ts
  - hooks/__tests__/waterWidgetDrainRefresh.test.ts
  - hooks/__tests__/widgetSync.test.ts
  - hooks/__tests__/useWidgetWorkoutStart.test.ts
  - components/water/__tests__/WaterSettingsContent.dom.test.tsx
testIds: []
settings: [theme_plated, week_start, app_lock_mode]
tables: [nutrition_logs, workout_logs, workout_templates, workout_plans, workout_plan_templates, schedules, exercise_goals, settings, menstrual_cycles, cycle_periods, water_logs, water_containers]
related: [cycle-tracking, home, food-diary, smart-camera, water, app-lock, health-integrations, workout-library, workout-session]
runtime: []
---

# Home screen widgets

## Overview

A widget puts a piece of Musclog on the home screen so a person can see or open it without launching the app first. Eight are built: Nutrition progress (today's calories and macros), Water (today's water and a plus that logs one glass), Smart camera (a one-tap shortcut to the camera), Activity heatmap (the last 30 days of workouts and food logging), Cycle (the current cycle day, private by default), Today's workout (today's routine with Start), Workouts per week (eight weekly bars and the shared goal-based week streak) and Latest routines (up to three routines; rows start a routine on Android). The first five are read-only except Water's plus, which queues a tap the app stores exactly once as a water log; Today's Start opens the app and starts the routine with `WorkoutService` (or opens the active workout).

## Availability

- Platforms: Android and iOS only. The widget modules are native (`expo-widgets`); `widgets/WidgetSync.web.tsx` and `widgets/resetWidgets.web.ts` are empty stubs, so there is no web equivalent.
- The iOS widget extension needs a Mac build to regenerate; the Android half is committed. Adding a widget or changing one needs `npm run prebuild`. The three workout widgets' iOS TS layouts, palettes, `app.json` and registry entries are ready and verified in the isolated runtime, but the committed iOS Swift/Xcode bundle was not regenerated here, so iOS native UI is not buildable from this checkout until a Mac prebuild.
- Android keeps the widget provider enabled (`enableAndroid: true` in the `app.json` plugin entry). Placements added before a migration must be re-added.
- App lock: the Cycle widget hides its day while a cycle or whole-app lock is on, and shows a "Musclog / Tap to open" shortcut instead. With the app or workout lock on, Today's workout, Workouts per week and Latest routines publish private snapshots titled "Ztrength" with "Tap to open" and no names or figures; locks on unrelated areas keep showing their data. A Start tapped under the workout lock stays pending and opens the active session or starts the routine after unlock (an app lock keeps the route until unlock). Nutrition, Activity Heatmap and Water ignore app locks (they show totals, day shading or queue a glass, never encrypted cycle text).
- No subscription, permission or flag is needed.

## Sub-features

- `nutrition-widget`: "Nutrition Progress". Android 4×1; iOS small and medium. Shows calories against the goal as a ring and macro figures. States: `ready` or `stale` (stale shows "Open Musclog to refresh").
- `water-widget`: "Water". Android 4×1 (4A-1); iOS small and medium. Shows the drop icon, drunk of the goal, a water-blue bar and a circular plus. On Android the root opens Water and the nested plus is the native add-glass target; on iOS the whole widget including the plus is one Link to Water (`action=open-water`). The plus queues one glass without opening the app and updates the number at once; a missing or unusable glass amount opens Water instead of guessing. Queued taps are stored exactly once on start or return. Uses `palette.water` and `palette.card` (from `status.water` / `background.card`).
- `smart-camera-widget`: "Smart Camera". Android 1×1; iOS small. A tile that opens the camera (accessibility label "Smart camera").
- `activity-heatmap-widget`: "Activity Heatmap". Android 2×1; iOS small and medium. Two rows, workouts and nutrition, of the last 30 days shaded by level.
- `cycle-widget`: "Cycle". Android 2×1; iOS small. Shows "Day" and the cycle day, or the private shortcut while locked. Always opens the cycle screen.
- `workout-today-widget`: "Today's workout". Android 4×1; iOS small and medium. "Today", today's routine name and a Start pill; today's routine uses the resolved schedules for today (skipping one already done today), otherwise the Today card suggestion. Empty text "Nothing planned today". A Start target on Android (one root Link on iOS) starts the routine through `WorkoutService.startWorkoutFromTemplate` or opens the active workout; a deleted routine opens the library with no crash.
- `weekly-workouts-widget`: "Workouts per week". Android 4×2; iOS small and medium. "Workouts per week", a streak label from the shared goal-based `weekStreak` (`calendarStreakWeeks` plural copy), 8 weekly bars (last 8 local weeks by the chosen week start, each fraction of that week's goal from `goalSessionsForWeek`) and a baseline. On 4×2 the bars fill 86dp (iOS 60/86) under a top title.
- `latest-routines-widget`: "Latest routines". Android 4×2; iOS small and medium. Up to three active routines ordered by latest completed strength workout then creation time, with a dumbbell icon and chevron in compact 36dp rows; empty text "No routines yet". Android rows start the routine; the iOS root Link opens the library. Latest routines is day-independent.
- `water-settings-preview`: Water settings ends with the heading "Widget on your home screen" and a noninteractive preview of today's widget (`components/water/WaterWidgetPreview.tsx`) built from real water and goal settings; it refreshes after goal changes and combines drunk and goal in its accessible label.

## User navigation

- Add a widget on Android: long press an empty part of the home screen, open the widgets picker, find "Musclog" and drag the widget onto the screen. The displayed names are the `displayName` values in `app.json` ("Nutrition progress", "Smart camera", "Activity heatmap", "Cycle", "Water", "Today's workout", "Workouts per week", "Latest routines"), localized in the system picker through `values-<lang>/expo_widgets.xml` from `plugins/withWidgetRuntime.js`.
- Add a widget on iOS: long press the home screen, tap the add control, search "Musclog", pick a widget and a size, then tap Add Widget. Sizes are those listed in Availability.
- Tap a widget: each one is a link. Nutrition opens `com.ztrength.app://?action=open-nutrition`; Water opens `open-water` (`/app/nutrition/water`); Smart Camera opens `open-camera`; Activity Heatmap opens `open-home`; Cycle opens `open-cycle`. Today's workout Start and Latest routines rows open `action=start-workout&templateId=...&planId=...`; the root of Today's workout and Latest routines opens `open-workouts` (`/app/workout/workouts`) and Workouts per week opens `open-calendar` (`/app/workout/calendar`). `app/+native-intent.tsx` validates the action and routes it; a Start request is stashed and `useWidgetWorkoutStart` starts it with `WorkoutService.startWorkoutFromTemplate` (or opens the active workout) after the app is ready. On Android a cold-start widget tap is handled by `MainActivity.onNewIntent` (`plugins/withMainActivityNewIntent.js`), keeping the new intent so the app opens the tapped screen rather than the old one.
- Remove a widget: long press it and remove it in the launcher's own menu. Musclog has no in-app widget list.

## User journeys

1. Nutrition widget, normal. Log a meal in the app, then look at the home screen. The ring and figures reflect the day's totals after the next refresh. Tap it: the app opens on the nutrition screen.
2. Nutrition widget, stale. When the snapshot has not been refreshed, the widget reads "Open Musclog to refresh". Open the app; the widget updates.
3. Smart Camera. Tap the widget. The app opens with the camera ready (the action is stashed until Home is ready).
4. Activity Heatmap. Each square is a day. A darker square means more activity. Tap it: the app opens on Home.
5. Cycle, unlocked. With no lock on the cycle, the widget shows the cycle day. It refreshes when cycle periods, cycle contexts or the cycle record change. Tap it: the cycle screen opens.
6. Cycle, locked. Turn on a cycle lock in App lock settings. The widget switches to "Musclog / Tap to open". The day is never published while locked.
7. Water, plus. Tap the plus on the Water widget: the number goes up at once without opening the app. On the next app start or return the tap is stored once as a `water_logs` row, an open water card or screen updates, and water reminders are recalculated.
8. Water, open. Tap the rest of the Water widget (or the whole widget on iOS): the app opens on the Water screen. With no usable glass amount the Android plus also opens Water.
9. Midnight. The Cycle day and the heatmap roll over at midnight without the app open (iOS timeline expiry); Water resets to 0 keeping its goal and its plus still counts on the new day. An Android midnight alarm (one inexact `AlarmManager.setWindow` at +5 s at the next local midnight, 2 min window, rescheduled on boot, time and timezone change and cancelled when no managed widget remains) rewrites stored snapshots without the app or a database read: Today rolls through its 7-day forecast then the day-changed text, Workouts per week shifts its bars and streak on a new week, Water resets. iOS timelines also expire Today/Week at midnight.
10. Removing data. Clearing app data or restoring a backup clears the widget snapshots and pending water taps before the new data loads.
11. Workout widgets. Log or finish a workout, edit routines, schedules or goals, or change the week start: WidgetSync refreshes the three workout widgets (it watches `workout_logs`, `workout_templates`, `workout_plans`, `workout_plan_templates`, `schedules`, `exercise_goals` and `settings`, and depends on `useWeekStart()`, app lock scopes, locale, theme and local today). With no routine planned Today shows "Nothing planned today"; with no routines Latest routines shows "No routines yet"; with the app or workout lock on all three show "Ztrength / Tap to open".

## Programmatic interaction

- No routes; widgets are launcher surfaces. The app routes are `/app` (Home), `/app/cycle`, `/app/nutrition/water` and the nutrition screen reached from `app/+native-intent.tsx`.
- No `testID`s exist for widgets. Strings come from `lang/locales/en-us/widgets.json` and `nutrition.water.*`: "Open Musclog to refresh", "Smart camera", "Day", "Tap to open", "of {{goal}}", "Set your goal".
- Testing a home screen widget requires a real launcher. Android emulators with a launcher and an iOS device or simulator with a widget gallery are the only places the widget renders. This pass did not run any.
- Snapshots are plain JSON in the widget storage. Layouts branch on a `state` field, never an empty string. Plated snapshots include serializable skin tokens; older snapshots without them stay flat until the next refresh.
- `node scripts/check-widget-bundles.js` renders every widget's ready, stale and no-goal props in the isolated runtimes for both platforms, including Water's volume, goal, progress bar colours and plus target, and the workout widgets' ready/populated/Plated/private/empty/day-changed props.
- Workout snapshots are plain JSON with no `null`; Today carries `days` (next 7 local days with routine, plan and Start URL), weekly carries `weekStartsOn`/`streakZeroLabel` and bars/streak, and their expiry/rollover helpers (`expiredWorkoutTodayWidgetSnapshot`, `rolloverWorkoutTodayWidgetSnapshot`, `rolloverWeeklyWorkoutsWidgetSnapshot`) are mirrored in Kotlin by `WidgetDayRefresh.kt` (generated by `plugins/withWidgetRuntime.js`, committed copy identical; `plugins/__tests__/withWidgetRuntime.test.ts` and `withWorkoutWidgets.test.ts` pin parity and drawable keep rules).
- Water queue files live one per tap under the widgets directory `water-taps/` (`{id, loggedAt}`); `widgets/waterWidgetQueue.ts` drains them into deterministic `WaterLog` ids `water-widget-<id>`.

## Verification

- Without a launcher: Jest covers snapshot building, data loaders, refresh queueing, the Android layout size, the Water queue and layout, the Cycle lock rule, the workout widget snapshots/data/day rollover and the Android plugin/committed-copy parity (see Verification status).
- Needs hardware: place each widget on Android and iOS at its minimum size. Switch between Retro Dark, Retro Light and Scope with Plated on and off, check that figures, weekly bars and Latest routines rows still fit, and tap each widget to confirm it opens the right screen or starts the right routine. With the workout or app lock on, all three workout widgets must show no name or figure. Check midnight rollover with the app closed (Today next day's routine then day-changed, weekly bars on a new week, Water at 0). The launcher can still round or tint the outside of a widget.
- Lock behaviour: with a cycle lock on, the Cycle widget shows no day number; with it off, the day appears within one refresh. With the app or workout lock on, Today's workout, Workouts per week and Latest routines show only "Ztrength" and "Tap to open"; with the lock off, a Start tapped while locked starts the routine after unlock.
- Database: Nutrition, Smart Camera, Activity Heatmap, Cycle and the three workout widgets write no table (the native side never touches the database; workout data is read on the JS side into snapshots). The Water native side never touches the database; the JS drain stores each queued tap once in `water_logs` (skipping an existing deterministic id), copies the current glass container amount/drawing, keeps the tap's own time and offset, deletes each file after storing, and `resetWidgets` deletes pending taps and refuses an in-flight drain.
- Open UI: `useWaterDayData` and `useWaterWeekTotals` subscribe through `hooks/waterObservers.ts` to water logs/containers, workout logs, weight metrics and settings, so a drained widget tap updates a focused water card or screen and reschedules water reminders after persistence. `WaterNotificationService` serializes recalculation so a concurrent foreground refresh cannot leave a pre-drain reminder behind.
- Platform difference: iOS widgets refresh on a timeline (Today/Week expire at midnight); Android refreshes when the app writes to the watched tables and through the shared midnight alarm. Latest routines is day-independent. Store rating, progression and other base behaviours are untouched; a widget Start tapped with no active workout uses the same `WorkoutService.startWorkoutFromTemplate` path as the Today card.

## Implementation references

- Widgets: `widgets/NutritionWidget.tsx` and `widgets/NutritionWidget.android.tsx`, `widgets/WaterWidget.tsx` and `widgets/WaterWidget.android.tsx`, `widgets/SmartCameraWidget.tsx` and `.android.tsx`, `widgets/ActivityHeatmapWidget.tsx` and `.android.tsx`, `widgets/CycleWidget.tsx` and `.android.tsx`, `widgets/WorkoutTodayWidget.tsx` and `.android.tsx`, `widgets/WeeklyWorkoutsWidget.tsx` and `.android.tsx`, `widgets/LatestRoutinesWidget.tsx` and `.android.tsx`.
- Snapshots (pure): `widgets/widgetSnapshot.ts` (nutrition and camera URLs), `widgets/activityWidgetSnapshot.ts`, `widgets/cycleWidgetSnapshot.ts`, `widgets/waterWidgetSnapshot.ts`, `widgets/workoutWidgetsSnapshot.ts`.
- Data loaders and queue: `widgets/activityWidgetData.ts`, `widgets/cycleWidgetData.ts`, `widgets/waterWidgetData.ts`, `widgets/waterWidgetQueue.ts`, `widgets/workoutWidgetData.ts`, `widgets/absoluteFileUri.ts`, `widgets/cameraArtwork.ts`.
- Sync: `widgets/WidgetSync.tsx` (owns readiness, subscriptions, refresh and palette snapshots), `widgets/widgetRefreshQueue.ts`, `widgets/resetWidgets.ts`, `components/AppDbReadyGate.tsx` (startup queue drain before the first screen), `hooks/useWidgetWorkoutStart.ts`, `utils/widgetWorkoutStart.ts`.
- Settings preview: `components/water/WaterWidgetPreview.tsx`, `components/water/WaterSettingsContent.tsx`.
- Config and native: `app.json` (the `expo-widgets` plugin entry lists every widget and its sizes; `withWaterWidget` and `withWorkoutWidgets` plugins), `plugins/withWidgetDeepLinks.js` (shortcut taps after process death), `plugins/withWidgetProgressRing.js` (Android ring size), `plugins/withWaterWidget.js` (generates `WaterProvider.kt`, the two drawables and `water_widget_keep.xml`; committed copies under `android/` are identical), `plugins/withWorkoutWidgets.js` (generates the three providers, drawables and `workout_widget_keep.xml`; committed copies identical), `plugins/withWidgetRuntime.js` (generates `WidgetDayRefresh.kt` and the ten `values-<lang>/expo_widgets.xml` picker strings; committed copies identical), `plugins/withMainActivityNewIntent.js` (cold-start intent).
- Deep links: `app/+native-intent.tsx`.

## Gotchas

- Intended: widget snapshots never contain `null`. An iOS App Group `UserDefaults` write with a null value throws and crashes boot (`docs/FIXES.md`); use `''`, `0` or a boolean. The Water initial snapshot uses `glassMl: 0` and the default glass is read at call time.
- Intended: the Cycle widget ignores the cycle notification privacy setting (someone who adds the widget asked to see the day) but still hides it behind any lock.
- Intended: the Cycle widget has no logging buttons; a home screen tap must not write encrypted cycle data past a lock. The Water widget may queue a glass, but only as a plain water log with the person's configured glass amount once a usable amount exists.
- Intended: the Water plus with missing/unusable glass props (including fresh `glassMl: 0` or stale props) opens `com.ztrength.app://?action=open-water`; an enqueue failure also opens the app. There is no baked default glass amount in the native provider.
- Intended: the Water queue is single-flight with deterministic ids, so a crash between storing and deleting a file cannot double-log the glass; a tap during drain stays queued for the next drain.
- Intended: release resource shrinking must keep both Water drawables: `water_widget_keep.xml` has `tools:keep` for `water_widget_drop` and `water_widget_plus` (see `docs/FIXES.md`); `withWaterWidget.test.ts` fails if a layout names a drawable the keep file lacks.
- Intended: Android needs the widget placed again after a data migration.
- Intended: workout widgets read no names or figures while the app or workout lock is on; a Start request waits while the workout lock is active and continues after unlock. Release resource shrinking keeps the workout widget drawables through `workout_widget_keep.xml` (the plugin test fails if a layout names a missing drawable). One Android midnight alarm serves Today, Week and Water; Latest routines has no day expiry.
- Bug: none found in source during this pass; the release drawable removal and cold-start tap were fixed (see `docs/FIXES.md`).

## Verification status

- Source: inspected the eight widget pairs, the snapshot and data modules, the Water queue, the workout widget lock/start flow, the sync module, the plugins, `app.json`'s widget configuration and deep-link handling.
- Tests: `widgets/__tests__/` covers snapshots, data loaders, the refresh queue, Water queue/snapshot/layout, workout widget snapshots/data/layout (including Sunday/Monday week start, DST day keys, private/stale/empty/day-changed states and rollover), configuration and the Android layout size; `plugins/__tests__/withWaterWidget.test.ts`, `withWorkoutWidgets.test.ts`, `withWidgetRuntime.test.ts` and `withMainActivityNewIntent.test.ts` pin native parity and the intent patch; `hooks/__tests__/waterWidgetDrainRefresh.test.ts`, `useWidgetWorkoutStart.test.ts`, `widgetSync.test.ts` and `WaterSettingsContent.dom.test.tsx` cover post-drain refresh, reminders, lock/start pending behaviour, sync subscriptions and the settings preview. `npm run check-widget-bundles` checks all layouts in both isolated runtimes, including Water ready/stale/no-goal and the workout widgets' states.
- Runtime: not exercised.
