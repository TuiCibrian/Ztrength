import { widgetEvents } from '@/utils/widgetEvents';
import { handleError } from '@/utils/handleError';

import ActivityHeatmapWidget from '../ActivityHeatmapWidget';
import { INITIAL_ACTIVITY_SNAPSHOT } from '../activityWidgetSnapshot';
import CycleWidget from '../CycleWidget';
import { INITIAL_CYCLE_SNAPSHOT } from '../cycleWidgetSnapshot';
import LatestRoutinesWidget from '../LatestRoutinesWidget';
import NutritionWidget from '../NutritionWidget';
import { resetWidgets } from '../resetWidgets';
import SmartCameraWidget from '../SmartCameraWidget';
import WaterWidget from '../WaterWidget';
import { clearWaterWidgetQueue } from '../waterWidgetQueue';
import { INITIAL_WATER_SNAPSHOT } from '../waterWidgetSnapshot';
import WeeklyWorkoutsWidget from '../WeeklyWorkoutsWidget';
import {
  INITIAL_LATEST_ROUTINES_SNAPSHOT,
  INITIAL_WEEKLY_WORKOUTS_SNAPSHOT,
  INITIAL_WORKOUT_TODAY_SNAPSHOT,
} from '../workoutWidgetsSnapshot';
import WorkoutTodayWidget from '../WorkoutTodayWidget';
import { INITIAL_CAMERA_SNAPSHOT, INITIAL_NUTRITION_SNAPSHOT } from '../widgetSnapshot';

jest.mock('expo-widgets', () => ({ widgetsDirectory: 'file:///widgets' }));
jest.mock('../ActivityHeatmapWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: jest.fn() },
}));
jest.mock('../CycleWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: jest.fn() },
}));
jest.mock('../NutritionWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: jest.fn() },
}));
jest.mock('../SmartCameraWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: jest.fn() },
}));
jest.mock('../WaterWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: jest.fn() },
}));
jest.mock('../WorkoutTodayWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: jest.fn() },
}));
jest.mock('../WeeklyWorkoutsWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: jest.fn() },
}));
jest.mock('../LatestRoutinesWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: jest.fn() },
}));
jest.mock('../waterWidgetQueue', () => ({ clearWaterWidgetQueue: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

beforeEach(() => jest.clearAllMocks());

it('invalidates pending refreshes before clearing every persisted widget snapshot', async () => {
  const reset = jest.fn();
  const unsubscribe = widgetEvents.onReset(reset);
  await resetWidgets();
  expect(reset).toHaveBeenCalledTimes(1);
  expect(NutritionWidget.updateSnapshot).toHaveBeenCalledWith(INITIAL_NUTRITION_SNAPSHOT);
  expect(SmartCameraWidget.updateSnapshot).toHaveBeenCalledWith(INITIAL_CAMERA_SNAPSHOT);
  expect(CycleWidget.updateSnapshot).toHaveBeenCalledWith(INITIAL_CYCLE_SNAPSHOT);
  expect(ActivityHeatmapWidget.updateSnapshot).toHaveBeenCalledWith(INITIAL_ACTIVITY_SNAPSHOT);
  expect(clearWaterWidgetQueue).toHaveBeenCalledTimes(1);
  expect(WaterWidget.updateSnapshot).toHaveBeenCalledWith(INITIAL_WATER_SNAPSHOT);
  expect(WorkoutTodayWidget.updateSnapshot).toHaveBeenCalledWith(INITIAL_WORKOUT_TODAY_SNAPSHOT);
  expect(WeeklyWorkoutsWidget.updateSnapshot).toHaveBeenCalledWith(
    INITIAL_WEEKLY_WORKOUTS_SNAPSHOT
  );
  expect(LatestRoutinesWidget.updateSnapshot).toHaveBeenCalledWith(
    INITIAL_LATEST_ROUTINES_SNAPSHOT
  );
  expect(reset.mock.invocationCallOrder[0]).toBeLessThan(
    (NutritionWidget.updateSnapshot as jest.Mock).mock.invocationCallOrder[0]
  );
  unsubscribe();
});

it('reports a native widget failure while clearing the other widget and allowing data reset', async () => {
  const error = new Error('Widget host unavailable');
  (NutritionWidget.updateSnapshot as jest.Mock).mockImplementationOnce(() => {
    throw error;
  });
  await expect(resetWidgets()).resolves.toBeUndefined();
  expect(SmartCameraWidget.updateSnapshot).toHaveBeenCalledWith(INITIAL_CAMERA_SNAPSHOT);
  expect(WaterWidget.updateSnapshot).toHaveBeenCalledWith(INITIAL_WATER_SNAPSHOT);
  expect(handleError).toHaveBeenCalledWith(error, 'widgets.reset', { showSnackbar: false });
});
