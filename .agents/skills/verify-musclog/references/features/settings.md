---
id: settings
title: Settings
summary: "The Settings tab: one list that opens profile and units, appearance, notifications, app lock, workouts, tracking, AI, data and help."
area: system
platforms: [android, ios, web]
status: shipped
keywords: [settings, preferences, options, configuration, units, language, theme]
routes:
  - /app/settings
sources:
  - components/modals/ManageSupplementsModal.tsx
  - components/modals/ThirdPartyNoticesModal.tsx
  - app/app/(tabs)/settings.tsx
  - components/cards/SettingsCard.tsx
  - components/cards/HelpAndFeedbackCard.tsx
  - components/cards/WhatsNewCard.tsx
  - components/cards/LegalLinksCard.tsx
  - components/modals/BasicSettingsModal.tsx
  - components/modals/VisualSettingsModal.tsx
  - components/modals/AdvancedSettingsModal.tsx
  - components/modals/DataSettingsModal.tsx
  - components/modals/WorkoutSettingsModal.tsx
  - components/settings/TrainingPreferencesSection.tsx
  - constants/settingDefinitions.ts
  - utils/settingsMirror.ts
  - hooks/useDebouncedSettings.ts
tests:
  - constants/__tests__/settingDefinitions.test.ts
  - utils/__tests__/settingsMirror.test.ts
  - hooks/__tests__/useDebouncedSettings.test.ts
  - database/services/__tests__/SettingsService.test.ts
  - components/settings/__tests__/TrainingPreferencesSection.dom.test.tsx
testIds: [visual-settings-tracking-focus, week-start-settings, weekly-goal-add, weekly-goal-remove, weekly-goal-notices-off]
settings: [tracking_focus, unit_system, energy_unit, language, include_fiber_in_carbs, disable_minimum_calories, show_food_weight_units, theme, app_lock_mode, anonymous_bug_report, progression_mode, workout_autonomy, previous_column, auto_start_rest_timer, rest_alert_sound, record_notices, record_sound, workout_view, month_report_dismissed_month, week_start]
tables: [settings, exercise_goals]
related: [tracking-focus, appearance, app-lock, navigation, notifications, data-management, ai-providers, devices-bluetooth, cycle-tracking, whats-new, onboarding, health]
runtime: []
---

# Settings

## Overview

Settings is the Settings tab: a single scrolling list of groups, each row opening a bottom modal or a route. A person comes here to change how Musclog behaves (units, language, theme, app lock, tracking rules, AI providers, notification timing, backups) and to read help. Most rows own a feature page; this page only maps the list and the settings system underneath it.

## Availability

- Platforms: Android, iOS and web. The tab exists on every platform (`app/app/(tabs)/settings.tsx`).
- The App lock row is shown only where `isAppLockSupported` is true (native; `utils/appLock.web.ts` sets it false). The same check hides the app-lock toggle in Cycle settings (`components/modals/CycleSettingsModal.tsx`).
- The Devices row is shown only when `areSensorsSupportedHere()` is true, so it is absent on web (AGENTS.md documents this; the check itself is in the screen).
- The AI rows are always listed. AI features behave differently without a provider; see [ai-providers](ai-providers.md).
- No permission or subscription is needed to open the list.
- The personal build (`isPersonalBuild()`, `utils/personalBuild.ts`) leaves out the rating and Supporter rows in Help & feedback.

## Sub-features

- Group "You": Profile and units (`BasicSettingsModal`).
- Group "App": Appearance and home (`VisualSettingsModal`, including the full-screen live theme picker, "What you track" (`tracking_focus`) at the top, hiding "Home summary card" unless focus is `both`, and showing the resolved center-button value, and the Food diary section with [Food shortcuts](food-logging.md)), Notifications (`NotificationsSettingsModal`), App lock (`AppLockSettingsModal`, native only).
- Group "Training": Workout settings (`WorkoutSettingsModal`), a comeback plan (route), the year review row (route), Devices (native only).
- `workout-settings`: `WorkoutSettingsModal` starts with `TrainingPreferencesSection`: Week and Weekly goal inside cards. Week ("Starts on": Monday, Saturday or Sunday) writes `week_start`; Weekly goal has a 1-7 stepper ("Workouts per week", "Used for your streak"), a last-day notice switch ("Warn if it's slipping", "On the last day possible", embedded in the goal card with `NotificationsOffNotice` when notices cannot arrive) and "Remove weekly goal". With no weekly goal the Workouts per week row has a plus action that adds a 3-session consistency goal through `ExerciseGoalService.saveGoal` (same default as the goal form); an add/remove failure offers a retry message. The count-both note sits below both cards ("Count both dumbbells is chosen per exercise. Changing it recalculates charts, but your sets stay untouched."). After it come "When a workout starts" (`workout_autonomy`), "Previous column" (`previous_column`, `any` default or `routine` - see [workout-session](workout-session.md)), "Rest timer" (auto-start `auto_start_rest_timer`, rest game, haptics, alert sound `rest_alert_sound`, heads-up, default rest), "Records", gyms, and "Activity of other apps" (opens `/app/workout/health-activities`, see [health-integrations](health-integrations.md)). The weekly goal notice preference lives here instead of Notifications.
- Records (under Workout settings): "Record notices" (`record_notices`, on) and "Record sound" (`record_sound`, on), independent of `rest_alert_sound`; the cup on a set stays when notices are off, and the sound switch is disabled while notices are off.
- Group "Nutrition and health": Tracking preferences (`AdvancedSettingsModal`), Cycle settings (`CycleSettingsModal`).
- Group "AI": AI providers, AI behavior, Speech recognition (modals).
- Group "Data": Backups and data (`DataSettingsModal`).
- Group "About": Help & feedback, What's new, and the legal links card.

## User navigation

- Bottom bar or account menu → Settings. Route `/app/settings`.
- Row titles as shown (`lang/locales/en-us/settings.json`): "Profile and units", "Appearance and home", "Notifications", "App lock", "Workout settings", "Start a comeback plan", "Your year in Musclog", "Devices", "Tracking preferences", "Cycle settings", "AI providers", "AI behavior", "Speech recognition", "Backups and data", "Help & feedback". Group headers: "You", "App", "Training", "Nutrition and health", "AI", "Data", "About".
- `/app/settings` accepts an `openAi` parameter that opens AI providers straight away (used by links into AI setup).
- Each modal closes back to the list with its own close control; the list has no search.

- Advanced settings also holds Anonymous bug report (`anonymous_bug_report`, on by default; crash logs are sent only while it is on), Manage supplements (`ManageSupplementsModal`, which adds supplements with its "Add supplement" button, on the empty state and then in the header, and chooses which ones trigger the home reminder), and the licence list (`ThirdPartyNoticesModal`, from the legal links).
- Settings → "Tracking preferences" → Nutrition → "Show grams and ounces" controls the extra food weight choice. It defaults on for imperial and off for metric until the person changes it.

## User journeys

1. Change units. Settings → "Profile and units" → "Units" row → pick Imperial or Metric. Weights and heights in the app switch at once; stored values stay metric.
2. Change language. "Profile and units" → "Language" → pick from the list of ten. Labels change; food and exercise names are not rewritten (see the Translate rows below).
3. Translate built-in foods. "Profile and units" → "Localization" → "Translate foods" → confirm. The confirmation message says names you changed are kept; a snackbar reports how many foods changed, or that they are already in this language.
4. Tune tracking rules. "Tracking preferences" holds switches such as "Carbs include fiber" (the `include_fiber_in_carbs` setting) and "Disable minimum calorie floor" (the latter asks for confirmation first).
5. Open an AI row. "AI providers" or "AI behavior" opens its own modal; leaving it returns to the list.
6. Turn on app lock. "App lock" → toggle an area. See [app-lock](app-lock.md).
7. Empty or unavailable rows: on web there is no "App lock" and no "Devices" row; on a platform without sensors the Devices row is absent. Nothing else changes.
8. Weekly goal in Training settings. Open "Workout settings": "Week" offers Monday, Saturday or Sunday and applies to calendar, profile, monthly report, streak and home heat map (not Weekly Review or nutrition periods). With no goal, tap the plus on "Workouts per week": a 3-session consistency goal is saved immediately and a stepper appears. Change it (saved after a short debounce and flushed on close), toggle the notice switch, or "Remove weekly goal". Each change replans notifications and survives reopening. When notifications are off or blocked the notice row shows the `NotificationsOffNotice` action.

## Programmatic interaction

- Route: `/app/settings`, the same route on web and native.
- The screen has no `testID` values; `VisualSettingsModal` exposes `visual-settings-tracking-focus` for the "What you track" picker. Locate other rows by their visible titles listed above and the modal title as the accessible heading.
- State needed: a seeded database (onboarding complete). See [test data](../verification/test-data.md).
- Existing automation: `tests/layoutAudit/routes.ts` audits the screen. The layout audit's modal flows for Settings are described in `docs/DESIGN.md`.

## Verification

- A row opens its modal; closing it returns to the same scroll position.
- A changed setting persists after reload: the `settings` table holds one row per setting `type` with the new `value`.
- The mirrored first-frame values (theme, language, units, app lock scopes, and `trackingFocus`, optional on pre-upgrade mirrors and defaulting to `both`) are read back at launch from AsyncStorage before the database opens (`utils/settingsMirror.ts`). Their table rows stay the authority.
- Platform differences are in Availability; check the App lock and Devices rows on each platform.
- New workout settings persist like any other: `previous_column` (`any`/`routine`), `record_notices` and `record_sound` (booleans, both default on, independent of `rest_alert_sound`); `workout_autonomy`, `auto_start_rest_timer` and `rest_alert_sound` keep their keys in `settings`. `week_start` stores Monday/Saturday/Sunday (0-6 or null following the language); weekly goal changes create or supersede `exercise_goals` consistency rows, and goal add/remove/edit or notice/week-start changes replan notifications. The notice toggle stays in the `notification_preferences` JSON under `goalAtRisk`.
- Covered by Jest: `constants/__tests__/settingDefinitions.test.ts` (definitions and parsing, including the new workout/record settings), `constants/__tests__/monthReportSetting.test.ts` (`month_report_dismissed_month` definition), `utils/__tests__/settingsMirror.test.ts` (mirror read and write). No test drives this screen.

## Implementation references

- Hub: `app/app/(tabs)/settings.tsx` (rows, modal state, `openAi` parameter).
- Row component: `components/cards/SettingsCard.tsx`.
- Stored settings: `constants/settingDefinitions.ts` (`SETTINGS` definitions with key, default, parse and serialize), read and written through `SettingsService`.
- First-frame values: `utils/settingsMirror.ts`.
- Modals: `components/modals/BasicSettingsModal.tsx`, `components/modals/VisualSettingsModal.tsx`, `AdvancedSettingsModal.tsx`, `DataSettingsModal.tsx`, `WorkoutSettingsModal.tsx`.

## Gotchas

- Intended: a setting is one `SETTINGS` definition, not a getter and setter pair (AGENTS.md, Component Design).
- Intended: "Record sound" is disabled while "Record notices" is off; turning notices off hides live notices but keeps the cup on record sets and never changes `rest_alert_sound`.
- Intended: Week and Weekly goal are cards at the top of Workout settings; with no weekly goal the plus on Workouts per week adds a 3-session consistency goal, and the present goal has a stepper, last-day notice switch and Remove action; the count-both note is below both cards. The weekly goal notice is configured here, not in Notifications (`NotificationsSettingsModal` no longer has a goal-at-risk toggle).
- Intended: energy and macros are stored in kilocalories and grams; the unit settings change only how values are shown and typed.
- Intended: "Translate foods" and "Translate exercises" are never automatic. They run only on the person's confirmation, from the two rows in "Profile and units" → "Localization".
- Observed: the Musclog Iron (paid plan) row is not in `settings.tsx`; AGENTS.md says it sits inside AI providers. Confirm in [premium](premium.md) before relying on that.
- Intended: the Anonymous bug report switch is saved at once, not after the usual 500 ms debounce, and on web the browser database is flushed right after (`flushWebDatabase`), so turning it off and reloading straight away keeps it off (`hooks/useDebouncedSettings.ts`, `SettingsService.setAnonymousBugReport`).
- Observed: the "Devices" and "App lock" rows depend on platform checks in the screen, not on a setting, so a person cannot turn them on in the app.
- Observed: `month_report_dismissed_month` stores the `YYYY-MM` month whose Home monthly-report card was closed; it is bookkeeping written by `MonthReportHomeCard` (see [month-report](month-report.md)), has no Settings row, and is a plain text setting.
- Intended: new Statistics, Sets per muscle and Monthly report screens are pushed routes behind the `workout` lock and have no Settings rows of their own; Profile dashboard's "Statistics" shortcut opens `/app/workout/statistics`.

## Verification status

- Source: read for the hub screen, the row list, the settings definitions and the modals named above.
- Tests: the settings definition and mirror tests exist; no test drives the list or its modals.
- Runtime: not exercised.
