import { widgetsDirectory } from 'expo-widgets';

import { handleError } from '@/utils/handleError';
import { widgetEvents } from '@/utils/widgetEvents';

import { INITIAL_ACTIVITY_SNAPSHOT } from './activityWidgetSnapshot';
import { INITIAL_CYCLE_SNAPSHOT } from './cycleWidgetSnapshot';
import { clearWaterWidgetQueue } from './waterWidgetQueue';
import { INITIAL_WATER_SNAPSHOT } from './waterWidgetSnapshot';
import { INITIAL_CAMERA_SNAPSHOT, INITIAL_NUTRITION_SNAPSHOT } from './widgetSnapshot';
import {
  INITIAL_LATEST_ROUTINES_SNAPSHOT,
  INITIAL_WEEKLY_WORKOUTS_SNAPSHOT,
  INITIAL_WORKOUT_TODAY_SNAPSHOT,
} from './workoutWidgetsSnapshot';

export async function resetWidgets(): Promise<void> {
  widgetEvents.emitReset();
  // Defer native view evaluation until reset; importing the database must not initialize widget UI.
  const clear = [
    () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const widget = (require('./NutritionWidget') as typeof import('./NutritionWidget')).default;
      widget.updateSnapshot(INITIAL_NUTRITION_SNAPSHOT);
    },
    () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const widget = (require('./SmartCameraWidget') as typeof import('./SmartCameraWidget'))
        .default;
      widget.updateSnapshot(INITIAL_CAMERA_SNAPSHOT);
    },
    () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const widget = (require('./CycleWidget') as typeof import('./CycleWidget')).default;
      widget.updateSnapshot(INITIAL_CYCLE_SNAPSHOT);
    },
    () => {
      const widget = // eslint-disable-next-line @typescript-eslint/no-require-imports
        (require('./ActivityHeatmapWidget') as typeof import('./ActivityHeatmapWidget')).default;
      widget.updateSnapshot(INITIAL_ACTIVITY_SNAPSHOT);
    },
    () => {
      clearWaterWidgetQueue(widgetsDirectory);
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const widget = (require('./WaterWidget') as typeof import('./WaterWidget')).default;
      widget.updateSnapshot(INITIAL_WATER_SNAPSHOT);
    },
    () => {
      const widget = // eslint-disable-next-line @typescript-eslint/no-require-imports
        (require('./WorkoutTodayWidget') as typeof import('./WorkoutTodayWidget')).default;
      widget.updateSnapshot(INITIAL_WORKOUT_TODAY_SNAPSHOT);
    },
    () => {
      const widget = // eslint-disable-next-line @typescript-eslint/no-require-imports
        (require('./WeeklyWorkoutsWidget') as typeof import('./WeeklyWorkoutsWidget')).default;
      widget.updateSnapshot(INITIAL_WEEKLY_WORKOUTS_SNAPSHOT);
    },
    () => {
      const widget = // eslint-disable-next-line @typescript-eslint/no-require-imports
        (require('./LatestRoutinesWidget') as typeof import('./LatestRoutinesWidget')).default;
      widget.updateSnapshot(INITIAL_LATEST_ROUTINES_SNAPSHOT);
    },
  ];
  for (const reset of clear) {
    try {
      reset();
    } catch (error) {
      handleError(error, 'widgets.reset', { showSnackbar: false });
    }
  }
}
