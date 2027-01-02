---
id: water
title: Water
summary: Track daily water in the food diary and on the water screen, with containers, goals, reminders and a home screen widget.
area: food
platforms: [android, ios, web]
status: shipped
keywords: [water, hydration, glasses, bottles, containers, water goal, water reminders, widget]
gates: []
routes:
  - /app/nutrition/water
  - /app/nutrition/water-container
  - /app/nutrition/water-settings
sources:
  - app/app/nutrition/water.tsx
  - app/app/nutrition/water-container.tsx
  - app/app/nutrition/water-settings.tsx
  - components/water/WaterDiaryCard.tsx
  - components/water/WaterScreenContent.tsx
  - components/water/WaterSettingsContent.tsx
  - components/water/WaterWidgetPreview.tsx
  - components/water/WaterContainerEditor.tsx
  - components/water/WaterContainersGrid.tsx
  - components/water/WaterDrawings.tsx
  - components/water/WaterLogList.tsx
  - components/water/WaterSummaryCard.tsx
  - components/water/WaterWeekChart.tsx
  - hooks/useWaterDayData.ts
  - hooks/useWaterWeekTotals.ts
  - hooks/waterObservers.ts
  - services/WaterNotificationService.ts
  - utils/water/day.ts
  - utils/water/glasses.ts
  - utils/water/goal.ts
  - utils/water/logTime.ts
  - utils/water/rules.ts
  - utils/water/volume.ts
  - utils/water/week.ts
  - utils/water/weeklyAverage.ts
  - database/services/WaterService.ts
  - database/services/WaterContainerService.ts
  - database/models/WaterLog.ts
  - database/models/WaterContainer.ts
  - constants/waterRoutes.ts
tests:
  - database/services/__tests__/waterActivityServices.integration.test.ts
  - database/__tests__/waterActivityModelV53.test.ts
  - utils/water/__tests__/day.test.ts
  - utils/water/__tests__/glasses.test.ts
  - utils/water/__tests__/goal.test.ts
  - utils/water/__tests__/volume.test.ts
  - utils/water/__tests__/weeklyAverage.test.ts
  - utils/__tests__/notificationPolicy.test.ts
  - services/__tests__/WaterNotificationService.test.ts
  - hooks/__tests__/waterWidgetDrainRefresh.test.ts
  - hooks/__tests__/useWaterLogDataLogs.test.ts
  - components/water/__tests__/WaterDiaryCard.dom.test.tsx
  - components/water/__tests__/WaterLogList.dom.test.tsx
  - components/water/__tests__/WaterContainerEditor.dom.test.tsx
  - components/water/__tests__/WaterSettingsContent.dom.test.tsx
  - constants/__tests__/settingDefinitions.test.ts
testIds: [water-card-total, water-card-goal, water-screen-loading, water-total, water-remaining, water-progress, water-other-input, water-container-other, water-setting-automatic, water-setting-manual-goal, water-setting-workout-bonus, water-setting-reminders, water-setting-hours, water-setting-frequency, water-manual-goal-input, water-custom-amount, water-widget-preview-stage, water-widget-preview, water-widget-preview-drop, water-widget-preview-drunk, water-widget-preview-goal, water-widget-preview-progress, water-widget-preview-plus]
settings: [water_goal_automatic, water_workout_bonus, water_manual_goal_ml, water_reminders_enabled, water_reminder_start_hour, water_reminder_end_hour, water_reminder_every_hours]
tables: [water_logs, water_containers, workout_logs, user_metrics]
related: [food-diary, nutrition-goals, notifications, widgets, data-management, body-metrics]
runtime: []
---

# Water

## Overview

Water tracking lives in the food diary and on its own Water screen. A person taps drawn glasses to log a glass (one drawing per glass of the day's goal, up to 12), adds a container or another amount, reviews the week, edits or deletes entries, and sets a daily goal, containers and reminders. Amounts are stored in millilitres; litres, millilitres and fluid ounces are only display. The old Home daily water prompt is gone; pre-v53 `user_metrics` water answers stay untouched and are never read as millilitres.

## Availability

- Platforms: Android, iOS and web, one shared screen implementation, except the home screen widget (see [widgets](widgets.md)). Water reminders need notification permission and scheduling on Android/iOS.
- Lock: `/app/nutrition/water`, `/app/nutrition/water-settings` and `/app/nutrition/water-container` sit behind the `nutrition` area lock (`ScreenHeader lockArea="nutrition"` and `AreaLockGate area="nutrition"`). The food diary's water card inherits the food diary's lock.
- Settings: `water_goal_automatic` (default on), `water_workout_bonus` (default on), `water_manual_goal_ml` (default null), `water_reminders_enabled` (default off), `water_reminder_start_hour` (default 9), `water_reminder_end_hour` (default 21), `water_reminder_every_hours` (default 2, range 1–6).
- Rules live in `data/rules/nutrition.json` → `water` with schema `utils/rules/nutrition.ts`: 30 ml per kg rounded to 100 ml, 500 ml per training hour rounded to 50 ml, built-in containers Glass 250 / Bottle 500 / Flask 750 ml, log and container amount bounds, max 12 drawn glasses, reminder bounds.
- No subscription or AI provider is needed.

## Sub-features

- `diary-card`: under the food diary summary, `WaterDiaryCard` shows drunk of goal (or "Set your goal"), one drawing per glass (up to 12, six per row, `flex-1` cells): tap an empty glass to add the person's Glass container, tap the last full glass to remove the day's last glass; earlier full glasses are disabled. All full glasses use the full `status.water` blue (no opacity dimming). Past days log at local noon; loading, error-with-retry and goal-prompt states exist. Tapping the header opens the Water screen for that date.
- `water-screen`: total, remaining or "Goal reached", progress bar, container grid plus "Other amount" sheet (10–5000 ml), week bars Monday to the selected day with the average, day log list (stored-offset times, edit amount/time zone, delete with Undo, and "during the workout" when the stored moment falls inside a finished workout of that day).
- `containers`: built-in containers are virtual (`builtin-glass`, `builtin-bottle`, `builtin-flask`) with no stored rows at boot; editing creates an override row and "Reset to the original" soft-deletes it. The container editor changes amount (50–3000 ml, 500/750/1000/Otra presets plus ± step), one of three drawings (glass, bottle, flask), and name (max 40 characters), with Save and reset for built-ins; there is no create/delete container UI. Changing or resetting a container never rewrites logs: each log copies its amount, name and drawing at add time.
- `goal`: automatic goal is latest weight × 30 ml/kg rounded to 100 ml; manual goal (500–10000 ml) is offered when automatic is off or there is no weight. A workout bonus adds 500 ml per finished training hour rounded to 50 ml when on; the day goal includes it and the summary/card shows the bonus or "Goal reached".
- `reminders`: off by default. Turning them on asks for notification permission (and ensures the master notifications switch is on); hours and maximum frequency are editable. `planWaterReminders` schedules only future slots while behind the goal in proportion to elapsed hours, skips quiet hours and pause, and schedules nothing when the goal is reached or missing. `WaterNotificationService` serializes recalculation on a FIFO chain, cancels `water-reminder` notifications, runs on boot/foreground refresh and after water/settings changes or a widget drain; tapping one opens `/app/nutrition/water`.
- `settings-preview`: Water settings ends with "Widget on your home screen" and a noninteractive preview of today's widget (drop, drunk, goal, water-blue bar, circular plus) built from today's real water and goal settings; it refreshes after goal-setting changes, uses theme tokens only and reads its combined spoken label.
- `widget-drain`: queued taps from the Water widget are stored exactly once on start/return before the next snapshot; open water views and reminders refresh afterwards. See [widgets](widgets.md) for the native provider and queue.
- `data`: `water_logs` (`amount_ml`, `logged_at`, `timezone`, copied container name/drawing) and `water_containers` (name, drawing, amount, order) are managed under Settings → Data → "Manage water data" ("Review and modify your water logs") and included in backups, restore and clear. Backups without the v53 tables still restore; built-in containers are virtual defaults.

## User navigation

- Food tab → the water card under the daily summary; tap its header for `/app/nutrition/water?date=yyyy-MM-dd` (also reachable from the water reminder notification and the Water widget).
- Water screen header: title "Water", settings icon ("Water settings"). Back returns to Food.
- Water settings header: "Water settings"; rows are Automatic goal, Manual goal (when shown), "More water if I train", "Your containers" (each opens `/app/nutrition/water-container?id=…`), "Reminders" (with Hours and At most frequency), then "Widget on your home screen" with the preview. Close with back.
- Container editor header: container name or "Customize"; Save and, for built-ins, "Reset to the original".
- There is no direct Settings tab row for water; the old Settings → Advanced "Daily water prompt" toggle is left over and inert.

## User journeys

1. Add a glass in the diary. On today's Food tab, tap an empty glass on the water card: it fills with the full water blue and the total updates; tap the last full glass to remove one.
2. Add another amount. Open Water → "Other amount" → type ml → "Add": the amount appears in the day list and weekly bars; invalid amounts show the allowed range.
3. Add a container. On Water tap a container tile (Glass, Bottle, Flask), or add a custom amount; the day total and goal progress update. No goal yet shows "Set your goal" and points to water settings.
4. Edit or delete an entry. Water → tap a log row → "Edit water entry" (amount or time zone) or "Delete entry" (Undo snackbar).
5. Change a container. Water settings → Your containers → a container → amount, drawing, name → Save (or "Reset to the original"). Earlier logs keep their stored amount, name and drawing.
6. Set the goal. Water settings → Automatic goal on with a weight logs 30 ml/kg rounded; turn it off or have no weight to set a Manual goal; enable "More water if I train" to add 500 ml per training hour. A weight change refreshes the automatic value.
7. Turn on reminders. Water settings → Reminders on: permission is asked; choose Hours and maximum frequency. Reminders are scheduled only while behind the goal; reaching the goal cancels them. A failed permission or save shows a snackbar and keeps the previous switch state.
8. Widget preview and taps. Water settings scrolls to the live preview; a plus tap on the Water widget updates its number at once, and on the next start/return the glass is stored once, the open water view refreshes and reminders recalculate.
9. Error states. Loading shows a spinner; a failed read shows an error card with "Try again"; failed saves or deletes show a snackbar and keep the data unchanged.

## Programmatic interaction

- Routes: `/app/nutrition/water` with optional `date=yyyy-MM-dd` (local day), `/app/nutrition/water-settings`, `/app/nutrition/water-container?id=<container id or builtin-glass|builtin-bottle|builtin-flask>`.
- Stable test ids: `water-card-total`, `water-card-goal`, `water-screen-loading`, `water-total`, `water-remaining`, `water-progress`, `water-other-input`, `water-container-other`, `water-setting-automatic`, `water-setting-manual-goal`, `water-setting-workout-bonus`, `water-setting-reminders`, `water-setting-hours`, `water-setting-frequency`, `water-manual-goal-input`, `water-custom-amount`, `water-widget-preview-stage`, `water-widget-preview*`; dynamic ones include `water-glass-<index>`, `water-container-<id>`, `water-settings-container-<id>`, `water-preset-<ml>` and `water-frequency-<hours>`.
- Visible text comes from `lang/locales/en-us/nutrition.json` (`nutrition.water.*`) and `notifications.json` (`notifications.types.waterReminder.*`). On web seed demo data first (see the verification skill).
- Stored rows are readable from `water_logs` and `water_containers`; the water widget queue is JS-side only and writes `water_logs` with ids `water-widget-<tap id>`.

## Verification

- Database: adding via a container writes a `water_logs` row with `amount_ml`, `logged_at` and stored `timezone`; the copied `container_name`/`container_drawing` stay after the container changes or resets. Updating a built-in creates/restores a `water_containers` row with a fixed `builtin-*` id; reset soft-deletes it without touching logs.
- Goals: 30 ml/kg rounded to 100 ml, +500 ml/hour rounded to 50 ml; goal reads the latest weight `user_metrics` row; manual clamp 500–10000 ml; missing weight and automatic on falls back to manual only.
- Units: metric shows ml under 1000 and l at or above 1000; imperial shows fl oz; numbers use locale formatting; stored values remain ml.
- Day boundaries: day queries use the local day in the log's stored offset; a log inside a finished workout of that day shows "during the workout"; past-day additions use local noon.
- Reminders: plan covers future slots only while behind the goal, skips quiet hours/pause, cancels on goal reached, and concurrent recalculations settle on the latest state. A widget drain reschedules after storing.
- Backup: water tables round-trip in export/restore; older backups restore with virtual built-in containers; clearing data removes water rows.
- Covered by tests: `database/services/__tests__/waterActivityServices.integration.test.ts`, `database/__tests__/waterActivityModelV53.test.ts`, `utils/water/__tests__/{day,glasses,goal,volume,weeklyAverage}.test.ts`, `utils/__tests__/notificationPolicy.test.ts`, `services/__tests__/WaterNotificationService.test.ts`, `hooks/__tests__/waterWidgetDrainRefresh.test.ts`, `hooks/__tests__/useWaterLogDataLogs.test.ts`, `components/water/__tests__/{WaterDiaryCard,WaterLogList,WaterContainerEditor,WaterSettingsContent}.dom.test.tsx`, `constants/__tests__/settingDefinitions.test.ts`.

## Implementation references

- Screens/routes: `app/app/nutrition/water.tsx`, `water-settings.tsx`, `water-container.tsx`, `constants/waterRoutes.ts`.
- Components: `components/water/WaterScreenContent.tsx`, `WaterDiaryCard.tsx`, `WaterSettingsContent.tsx`, `WaterWidgetPreview.tsx`, `WaterContainerEditor.tsx`, `WaterContainersGrid.tsx`, `WaterDrawings.tsx`, `WaterLogList.tsx`, `WaterSummaryCard.tsx`, `WaterWeekChart.tsx`.
- Hooks: `hooks/useWaterDayData.ts`, `hooks/useWaterWeekTotals.ts`, `hooks/waterObservers.ts`.
- Pure logic and rules: `utils/water/day.ts`, `goal.ts`, `glasses.ts`, `logTime.ts`, `rules.ts`, `volume.ts`, `week.ts`, `weeklyAverage.ts`; `data/rules/nutrition.json` (`water`) and `utils/rules/nutrition.ts`.
- Data: `database/services/WaterService.ts`, `WaterContainerService.ts`, `database/models/WaterLog.ts`, `WaterContainer.ts`; data-management rows in `components/modals/DataSettingsModal.tsx`, `dataLogModals.tsx`, `dataLogModalCopy.ts`, `GenericEditModal/entityEditConfig.ts`.
- Reminders: `services/WaterNotificationService.ts`, `utils/notificationPolicy.ts` (`planWaterReminders`), `services/notificationRefresh.ts`, `utils/notifications.ts` (`water-reminder`). Widget: `widgets/waterWidgetQueue.ts`, `components/AppDbReadyGate.tsx`.

## Gotchas

- Intended: water blue is one theme token per mode (`status.water`, derived washes water10/20/50), never a hex in a component; full glasses are not dimmed, only the last full one is interactive.
- Intended: changing or resetting a container never rewrites logs; logs keep the amount, name and drawing copied when added. Old pre-v53 `user_metrics` water answers are untouched and never read as millilitres; `show_daily_water_prompt` is an inert leftover setting and the Home prompt component was removed.
- Intended: empty-day food diary with a goal renders summary → water card → food empty state, the same order as a tracked day.
- Intended: a day is the local day; times shown use the stored offset, not the viewer's zone. Logs from the widget keep the tap's own `loggedAt` and offset and are stored exactly once by deterministic id.
- Intended: containers layout uses one row of `flex-1` cells per line, never percentage widths in a wrapping row (Android drops the last column).
- Intended: the water widget preview is noninteractive and built from today's real water/goal inputs; a widget drain also reschedules reminders after persistence.
- Observed: no create/delete custom container UI exists even though `WaterContainerService` supports custom rows and rules allow up to 20.

## Verification status

- Source: read the water routes, components, hooks, services, models, pure utilities and rules.
- Tests: service/model integration, pure math, policy, notification, drain/refresh and component DOM tests exist (see Frontmatter); no test drives an end-to-end run on a device.
- Runtime: not exercised.
