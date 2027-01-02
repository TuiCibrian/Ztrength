import * as Notifications from 'expo-notifications';

import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { WaterService } from '@/database/services/WaterService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { WaterNotificationService } from '@/services/WaterNotificationService';
import { DEFAULT_NOTIFICATION_PREFERENCES } from '@/utils/notificationPolicy';

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
}));

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key },
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: jest.fn(),
    getNotifications: jest.fn(),
    getNotificationPreferences: jest.fn(),
  },
}));

jest.mock('@/database/services/WaterService', () => ({
  WaterService: { getLogsForDay: jest.fn() },
}));

jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getLatestWeightKg: jest.fn() },
}));

jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getWorkoutHistory: jest.fn() },
}));

const mockNotifications = Notifications as jest.Mocked<typeof Notifications>;
const mockSettings = SettingsService as jest.Mocked<typeof SettingsService>;
const mockWater = WaterService as jest.Mocked<typeof WaterService>;
const mockWeight = UserMetricService as jest.Mocked<typeof UserMetricService>;
const mockWorkouts = WorkoutService as jest.Mocked<typeof WorkoutService>;

const NOW = new Date(2026, 9, 14, 10, 0, 0);

function settingsValues(overrides: Record<string, unknown> = {}) {
  const values: Record<string, unknown> = {
    [SETTINGS.waterRemindersEnabled.type]: true,
    [SETTINGS.waterGoalAutomatic.type]: true,
    [SETTINGS.waterWorkoutBonus.type]: true,
    [SETTINGS.waterManualGoalMl.type]: null,
    [SETTINGS.waterReminderStartHour.type]: 9,
    [SETTINGS.waterReminderEndHour.type]: 21,
    [SETTINGS.waterReminderEveryHours.type]: 2,
    ...overrides,
  };
  mockSettings.get.mockImplementation(async (setting: { type: string }) => values[setting.type]);
}

function scheduledDates(): Date[] {
  return mockNotifications.scheduleNotificationAsync.mock.calls.map(
    ([request]) => (request.trigger as { date: Date }).date
  );
}

describe('WaterNotificationService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers().setSystemTime(NOW);
    settingsValues();
    mockSettings.getNotifications.mockResolvedValue(true);
    mockSettings.getNotificationPreferences.mockResolvedValue(DEFAULT_NOTIFICATION_PREFERENCES);
    mockWeight.getLatestWeightKg.mockResolvedValue(82.4);
    mockWater.getLogsForDay.mockResolvedValue([{ amountMl: 250 }] as never);
    mockWorkouts.getWorkoutHistory.mockResolvedValue([]);
    mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([]);
    mockNotifications.scheduleNotificationAsync.mockResolvedValue('scheduled');
    mockNotifications.cancelScheduledNotificationAsync.mockResolvedValue(undefined as never);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('cancels old reminders and schedules the remaining slots while behind the goal', async () => {
    mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([
      { identifier: 'old', content: { data: { type: 'water-reminder' } } },
    ] as never);

    await WaterNotificationService.scheduleWaterReminders();

    expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('old');
    expect(scheduledDates().map((date) => date.getHours())).toEqual([11, 13, 15, 17, 19, 21]);
    expect(mockNotifications.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.objectContaining({ data: { type: 'water-reminder' } }),
      })
    );
  });

  it('cancels without scheduling when the reminders are off, paused or backed off', async () => {
    settingsValues({ [SETTINGS.waterRemindersEnabled.type]: false });
    await WaterNotificationService.scheduleWaterReminders();
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();

    settingsValues();
    mockSettings.getNotifications.mockResolvedValue(false);
    await WaterNotificationService.scheduleWaterReminders();
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();

    mockSettings.getNotifications.mockResolvedValue(true);
    await WaterNotificationService.scheduleWaterReminders({ backOff: true });
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('cancels everything once the goal is reached', async () => {
    mockWater.getLogsForDay.mockResolvedValue([{ amountMl: 3000 }] as never);

    await WaterNotificationService.scheduleWaterReminders();

    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('serializes recalculations so a post-drain pass wins over a concurrent pre-drain one', async () => {
    const scheduled = new Map<string, { identifier: string }>();
    mockNotifications.getAllScheduledNotificationsAsync.mockImplementation(
      async () => [...scheduled.values()] as never
    );
    mockNotifications.scheduleNotificationAsync.mockImplementation(async (request) => {
      scheduled.set(request.identifier, request as { identifier: string });
      return request.identifier;
    });
    mockNotifications.cancelScheduledNotificationAsync.mockImplementation(async (identifier) => {
      scheduled.delete(identifier);
      return undefined as never;
    });

    let releaseLogs!: (logs: { amountMl: number }[]) => void;
    let logsRequested!: () => void;
    const requested = new Promise<void>((resolve) => {
      logsRequested = resolve;
    });
    mockWater.getLogsForDay.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          logsRequested();
          releaseLogs = resolve as (logs: { amountMl: number }[]) => void;
        }) as never
    );

    const preDrain = WaterNotificationService.scheduleWaterReminders();
    await requested;
    mockWater.getLogsForDay.mockResolvedValue([{ amountMl: 3000 }] as never);
    const postDrain = WaterNotificationService.scheduleWaterReminders();
    for (let index = 0; index < 100; index += 1) {
      await Promise.resolve();
    }
    releaseLogs([{ amountMl: 250 }]);

    await Promise.all([preDrain, postDrain]);

    expect(scheduled.size).toBe(0);
  });
});
