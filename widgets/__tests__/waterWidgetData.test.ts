import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { WaterContainerService } from '@/database/services/WaterContainerService';
import { WaterService } from '@/database/services/WaterService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { localDayClosedRangeMaxMs, localDayStartMs } from '@/utils/calendarDate';

import { loadWaterWidgetInputs, subscribeToWaterChanges } from '../waterWidgetData';
import { defaultGlassMl } from '../waterWidgetSnapshot';

const mockWithChanges = jest.fn();
const settingsValues: Record<string, unknown> = {};

jest.mock('@/database/database-instance', () => ({
  database: { withChangesForTables: (...args: unknown[]) => mockWithChanges(...args) },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn() },
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getLatestWeightKg: jest.fn() },
}));
jest.mock('@/database/services/WaterContainerService', () => ({
  WaterContainerService: { list: jest.fn() },
}));
jest.mock('@/database/services/WaterService', () => ({
  WaterService: { getLogsForDay: jest.fn() },
}));
jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getWorkoutHistory: jest.fn() },
}));

beforeEach(() => {
  jest.clearAllMocks();
  delete settingsValues[SETTINGS.waterGoalAutomatic.type];
  delete settingsValues[SETTINGS.waterWorkoutBonus.type];
  delete settingsValues[SETTINGS.waterManualGoalMl.type];
  (SettingsService.get as jest.Mock).mockImplementation(
    async (definition: { type: string }) => settingsValues[definition.type]
  );
  (WaterService.getLogsForDay as jest.Mock).mockResolvedValue([]);
  (WaterContainerService.list as jest.Mock).mockResolvedValue([]);
  (UserMetricService.getLatestWeightKg as jest.Mock).mockResolvedValue(null);
  (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue([]);
});

it('reads todays water, the resolved goal and the glass size for the widget', async () => {
  const now = new Date(2026, 9, 17, 14, 30);
  settingsValues[SETTINGS.waterGoalAutomatic.type] = true;
  settingsValues[SETTINGS.waterWorkoutBonus.type] = true;
  settingsValues[SETTINGS.waterManualGoalMl.type] = null;
  (WaterService.getLogsForDay as jest.Mock).mockResolvedValue([
    { amountMl: 1000 },
    { amountMl: 750 },
  ]);
  (UserMetricService.getLatestWeightKg as jest.Mock).mockResolvedValue(82.4);
  (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue([
    { startedAt: now.getTime() - 3_600_000, completedAt: now.getTime() },
  ]);
  (WaterContainerService.list as jest.Mock).mockResolvedValue([
    { id: 'builtin-glass', amountMl: 300 },
  ]);

  await expect(loadWaterWidgetInputs(now)).resolves.toEqual({
    drunkMl: 1750,
    goalMl: 3000,
    glassMl: 300,
  });
  expect(WaterService.getLogsForDay).toHaveBeenCalledWith(now);
  expect(WorkoutService.getWorkoutHistory).toHaveBeenCalledWith({
    startDate: localDayStartMs(now),
    endDate: localDayClosedRangeMaxMs(now),
  });
});

it('uses the manual goal and the rules glass when there is no weight or container row', async () => {
  const now = new Date(2026, 9, 17, 14, 30);
  settingsValues[SETTINGS.waterGoalAutomatic.type] = false;
  settingsValues[SETTINGS.waterWorkoutBonus.type] = false;
  settingsValues[SETTINGS.waterManualGoalMl.type] = 2000;

  await expect(loadWaterWidgetInputs(now)).resolves.toEqual({
    drunkMl: 0,
    goalMl: 2000,
    glassMl: defaultGlassMl(),
  });
});

it('listens to water, goal inputs and settings, and stops when asked', () => {
  const unsubscribe = jest.fn();
  const subscribe = jest.fn(() => ({ unsubscribe }));
  mockWithChanges.mockReturnValue({ subscribe });
  const listener = jest.fn();

  const stop = subscribeToWaterChanges(listener);

  expect(mockWithChanges).toHaveBeenCalledWith([
    'water_logs',
    'water_containers',
    'workout_logs',
    'user_metrics',
    'settings',
  ]);
  expect(subscribe).toHaveBeenCalledWith(listener);
  stop();
  expect(unsubscribe).toHaveBeenCalled();
});
