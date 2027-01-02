import { readFileSync } from 'fs';
import { join } from 'path';

const {
  filesFor,
  latestRoutinesProviderSource,
  weeklyWorkoutsProviderSource,
  workoutTodayProviderSource,
} = require('../withWorkoutWidgets') as {
  filesFor: (androidPackage: string) => Record<string, () => string>;
  workoutTodayProviderSource: (androidPackage: string) => string;
  weeklyWorkoutsProviderSource: (androidPackage: string) => string;
  latestRoutinesProviderSource: (androidPackage: string) => string;
};

const root = join(__dirname, '../..');

it('opens the app from the root tap and starts the routine from the Start target', () => {
  const source = workoutTodayProviderSource('com.ztrength.app');

  expect(source).toContain('class WorkoutTodayProvider : DayAwareWidgetProvider("WorkoutToday")');
  expect(source).toContain('"__expo_widgets_target_0"');
  expect(source).toContain('"__expo_widgets_target_1"');
  expect(source).toContain('com.ztrength.app://?action=open-workouts');
  expect(source).toContain('com.ztrength.app://?action=start-workout');
  expect(source).toContain('__expo_widgets_WorkoutToday_props');
  expect(source).toContain('props.optString("state") != "ready"');
  expect(source).toContain('appendQueryParameter("templateId", templateId)');
  expect(source).toContain('appendQueryParameter("planId", planId)');
  expect(source).toContain('Intent.FLAG_ACTIVITY_NEW_TASK');
  expect(source).toContain('super.onReceive(context, intent)');
  expect(source).not.toMatch(/database/i);
});

it('opens the calendar from the weekly workouts widget', () => {
  const source = weeklyWorkoutsProviderSource('com.ztrength.app');

  expect(source).toContain(
    'class WeeklyWorkoutsProvider : DayAwareWidgetProvider("WeeklyWorkouts")'
  );
  expect(source).toContain('"__expo_widgets_target_0"');
  expect(source).toContain('com.ztrength.app://?action=open-calendar');
  expect(source).toContain('super.onReceive(context, intent)');
  expect(source).not.toMatch(/database/i);
});

it('opens the library from the root tap and starts the tapped routine row', () => {
  const source = latestRoutinesProviderSource('com.ztrength.app');

  expect(source).toContain(
    'class LatestRoutinesProvider : ExpoWidgetsAppWidgetProvider("LatestRoutines")'
  );
  expect(source).toContain('com.ztrength.app://?action=open-workouts');
  expect(source).toContain('com.ztrength.app://?action=start-workout');
  expect(source).toContain('__expo_widgets_LatestRoutines_props');
  expect(source).toContain('removePrefix("__expo_widgets_target_")');
  expect(source).toContain('props.optString("state") != "ready"');
  expect(source).toContain('optJSONArray("routines")');
  expect(source).toContain('optJSONObject(rowIndex)');
  expect(source).toContain('appendQueryParameter("templateId", templateId)');
  expect(source).toContain('Intent.FLAG_ACTIVITY_NEW_TASK');
  expect(source).toContain('super.onReceive(context, intent)');
  expect(source).not.toMatch(/database/i);
});

it('keeps every drawable the workout layouts name when release builds shrink resources', () => {
  const files = filesFor('com.ztrength.app');
  const keepFile = Object.entries(files).find(([file]) =>
    file.endsWith('src/main/res/raw/workout_widget_keep.xml')
  );
  expect(keepFile).toBeDefined();
  const keepXml = keepFile![1]();
  const kept = new Set([...keepXml.matchAll(/@drawable\/([a-z0-9_]+)/g)].map((match) => match[1]));
  const layout = readFileSync(join(root, 'widgets/LatestRoutinesWidget.android.tsx'), 'utf8');
  const drawables = [
    ...new Set(
      [...layout.matchAll(/source=\{\{\s*uri:\s*['"]([a-z0-9_]+)['"]/g)].map((match) => match[1])
    ),
  ];

  expect(drawables).toEqual(
    expect.arrayContaining(['workout_widget_dumbbell', 'workout_widget_chevron'])
  );
  for (const drawable of drawables) {
    expect(kept.has(drawable)).toBe(true);
  }
});

it.each(Object.entries(filesFor('com.ztrength.app')))(
  '%s is committed to the native project',
  (file, render) => {
    expect(readFileSync(join(root, 'android/app', file), 'utf8')).toBe(render());
  }
);
