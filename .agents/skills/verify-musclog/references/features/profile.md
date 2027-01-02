---
id: profile
title: Profile
summary: "The Profile tab: photo, training stats, body figures, weekly chart, shortcuts and a workout feed, plus one Edit profile form."
area: body
platforms: [android, ios, web]
status: shipped
keywords: [profile, avatar, photo, name, birthday, height, bmi, streak, feed, edit profile, account]
routes:
  - /app/profile
sources:
  - app/app/(tabs)/profile.tsx
  - components/profile/*.ts*
  - components/modals/EditProfileModal.tsx
  - hooks/useEditProfileForm.ts
  - hooks/useTrainingProfile.ts
  - hooks/useNeedsSetup.ts
  - database/repositories/TrainingProfileRepository.ts
  - database/services/UserService.ts
  - database/models/User.ts
  - utils/trainingProfile.ts
  - utils/editProfile.ts
  - utils/personalPhotoPicker.ts
  - utils/personalPhotoFiles.ts
  - hooks/useWeightPrediction.ts
tests:
  - components/modals/__tests__/EditProfileModal.dom.test.tsx
  - components/profile/__tests__/*.tsx
  - utils/__tests__/editProfile.test.ts
  - utils/__tests__/trainingProfile.test.ts
  - utils/__tests__/avatarCrop.test.ts
  - utils/__tests__/personalPhotos.test.ts
  - hooks/__tests__/useTrainingProfile.test.ts
  - database/services/__tests__/workoutCounts.integration.test.ts
testIds: [profile-finish-setup, profile-edit, profile-avatar, profile-body-strip, profile-training-chart, profile-chart-range, profile-locked, profile-feed, profile-feed-more, edit-profile-name, edit-profile-photo, edit-profile-save]
tables: [users, workout_logs, workout_log_exercises, workout_log_sets, exercises, user_metrics]
settings: [show_weight_prediction]
related: [body-metrics, workout-history, exercise-library, progress-analytics, statistics, month-report, settings, app-lock, cycle-tracking, ai-providers, health]
runtime: []
---

# Profile

## Overview

The Profile tab shows the person and their training: photo, name, workout counts and goal, a strip of body figures, a weekly training chart, four shortcuts and the finished workouts. One form, "Edit profile", changes who they are.

## Availability

- Platforms: Android, iOS and web. "Take a photo" appears only with a camera.
- Health sync is native only: after the screen is first focused it syncs in the background and shows "Syncing with HealthKit..." (`profile.syncing.healthKit`).
- The weight prediction card needs `show_weight_prediction` and a prediction.
- App lock: a `progress` lock hides the body strip, the prediction and Height in the form; a `workout` lock hides the streak figures, the feed and the chart ("Your workouts are locked."); a `cycle` lock hides the cycle switch (see [app-lock](app-lock.md)).

## Sub-features

- `identity`: photo, icon or initial, name, supporter badge, "Workouts", "This month", "Streak" (weeks in a row, "wk") and the goal. Profile totals, month and streak exclude cardio logs; the streak counts consecutive weeks that reach the weekly goal with finished strength workouts, an empty current week does not break it, without a goal it keeps the old one-workout week rule, and a goal change applies from this week while past weeks keep stored goals (shared `weekStreak` and `useWeekStart` with the calendar).
- `body-strip`: Weight, Height, BMI and Body fat ("–" when missing); tap opens Measurements.
- `training-chart`: "... this week", a range (3 months by week, 1 year or All by month) and Duration, Volume or Reps; volume is shown volume (weight x reps of performed working sets via `shownVolumeKg`, body weight included for bodyweight types, warm-ups excluded).
- `dashboard`: "Statistics" (`/app/workout/statistics`), "Exercises" (library), "Measurements", "Calendar", and "Health" (`/app/health`, behind the `progress` lock).
- `cards`: weight prediction and the rest game highscore.
- `feed`: "Workouts", five at a time with "See more" (see [workout-history](workout-history.md)); each card's volume is shown volume (`shownVolumeKg`) in the account unit. Cardio activities show with an icon, duration and distance and no records or volume.
- `edit-profile`: "Change photo" ("Take a photo", "Choose from gallery", "Use an icon", "Remove photo"); "Personal details" (Name, Date of birth, Sex, Dominant hand, Height); "Training" (Goal, Weight goal, Activity, Experience); "More" (menstrual cycle, "Update with AI", "App settings").

## User navigation

- Bottom bar → Profile, or the account menu. Route `/app/profile`.
- Header: "Edit profile" (`profile-edit`) and the settings icon (`/app/settings`). With Profile on the bottom bar (the default) "Edit profile" sits left of a centered name; otherwise the back arrow and name come first and "Edit profile" moves beside the settings icon. Tapping the photo also opens Edit profile.
- Leave the form with "Cancel"; save with "Save" (`edit-profile-save`).

## User journeys

1. Change the photo. Edit profile → "Change photo" → gallery or camera → crop (system cropper; "Adjust photo" on web) → "Save". The photo shows on Profile, Home and the account menu.
2. Change name, birthday, height or training fields, then "Save". Height outside 100–250 cm is refused. A birthday implying under 16 shows notes and can be saved.
3. Cancel with unsaved changes asks "Discard your changes?".
4. Cycle. Turning the switch on with no cycle set up opens cycle setup after saving.
5. No profile (setup skipped). "Finish setup" (`profile-finish-setup`) is offered; "Edit profile" still works and its first save creates the profile with what the form shows.
6. Change weight or body fat: tap the body strip and add a measurement (see [body-metrics](body-metrics.md)).

## Programmatic interaction

- `testID`s listed in the frontmatter; panel buttons are `profile-panel-statistics|exercises|measurements|calendar|health`, chart chips `profile-metric-duration|volume|reps`, feed cards `profile-feed-<id>`, form fields `edit-profile-<field>`.
- Labels are in `lang/locales/en-us/`. The user is one row in `users`; the photo is named in `avatar_photo`.

## Verification

- After "Save", `users` holds the typed values and Profile shows them after a reload.
- A new photo sets `users.avatar_photo`; removing it clears the column and deletes the file.
- Imperial and metric show the same figures; storage stays metric.
- With a `progress` or `workout` lock, the hidden parts above do not render.

## Implementation references

- Screen: `app/app/(tabs)/profile.tsx`; parts in `components/profile/`.
- Form: `components/modals/EditProfileModal.tsx`, `hooks/useEditProfileForm.ts`, `utils/editProfile.ts`.
- Data: `database/repositories/TrainingProfileRepository.ts`, `hooks/useTrainingProfile.ts`, `utils/trainingProfile.ts`, `database/services/UserService.ts`.

## Gotchas

- Intended: the birthday is optional and never invented.
- Intended: the streak, totals and month count finished strength workouts only; cardio logs are excluded. The profile feed still shows cardio activities with icon, duration and distance and no records or volume.
- Intended: the streak counts consecutive weeks that reach the weekly goal with finished strength workouts; an empty current week does not break it; without a goal it keeps the old one-workout week rule; cardio is excluded. Rest days neither break nor feed it.
- Intended: `TrainingProfileRepository.hasFinishedWorkoutInWindow`, `TrainingProfileRepository.countStrengthWorkoutsInWeek` (`countStrengthWorkoutsInWeek`) and `WorkoutService.getCompletedWorkoutCount` use `isStrengthWorkout`, so the calendar month count, weekly card, goal notice, consistency-goal progress and streak exclude cardio and count strength workouts by local start day in the chosen week start with the goal in force for that week.
- Intended: Count both dumbbells doubles only shown volume in statistics, monthly report, exercise page, profile, history and past workouts; month report and calendar follow the saved week start (Monday/Saturday/Sunday).
- Intended: the profile feed and training chart use shown volume from performed working sets, not stored `total_volume`; their hooks observe `workout_logs`, `workout_log_exercises`, `workout_log_sets`, `exercises` and `user_metrics`, so a body-weight or exercise change refreshes them while mounted.
- Intended: soft-deleted exercises keep their name, tracking type, equipment and muscles in the feed and chart volume, matching Statistics and history.
- Intended: the form has no weight or body fat field; those are measurements.
- Observed: `EditPersonalInfoModal`, `EditFitnessDetailsModal` and `BodyMetricsHistoryModal` are no longer opened from Profile; only the test fixture imports them, so units are changed in Settings.

## Verification status

- Source: read for the screen, the form, the data and the photo helpers.
- Tests: dom tests for the screen, form, avatar and feed card, and unit tests for the helpers.
- Runtime: not exercised.
