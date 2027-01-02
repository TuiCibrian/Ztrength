import * as Notifications from 'expo-notifications';

import { SETTINGS } from '@/constants/settingDefinitions';
import { FastingService } from '@/database/services/FastingService';
import { SettingsService } from '@/database/services/SettingsService';
import { FastingNotificationService } from '@/services/FastingNotificationService';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  type NotificationPreferences,
} from '@/utils/notificationPolicy';

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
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

jest.mock('@/database/services/FastingService', () => ({
  FastingService: { getActive: jest.fn() },
}));

const mockNotifications = Notifications as jest.Mocked<typeof Notifications>;
const mockSettings = SettingsService as jest.Mocked<typeof SettingsService>;
const mockFasting = FastingService as jest.Mocked<typeof FastingService>;

const NOW = new Date(2026, 9, 14, 10, 0, 0);
const ACTIVE = {
  id: 'fast-1',
  startedAt: NOW.getTime() - 60 * 60_000,
  targetMinutes: 16 * 60,
};

function settingsValues(overrides: Record<string, unknown> = {}) {
  const values: Record<string, unknown> = {
    [SETTINGS.fastingNotifyAtTarget.type]: true,
    ...overrides,
  };
  mockSettings.get.mockImplementation(async (setting: { type: string }) => values[setting.type]);
}

function preferences(patch: Partial<NotificationPreferences> = {}) {
  return { ...DEFAULT_NOTIFICATION_PREFERENCES, ...patch };
}

describe('FastingNotificationService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers().setSystemTime(NOW);
    settingsValues();
    mockSettings.getNotifications.mockResolvedValue(true);
    mockSettings.getNotificationPreferences.mockResolvedValue(preferences());
    mockFasting.getActive.mockResolvedValue(ACTIVE as never);
    mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([]);
    mockNotifications.scheduleNotificationAsync.mockResolvedValue('scheduled');
    mockNotifications.cancelScheduledNotificationAsync.mockResolvedValue(undefined as never);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('schedules one notification at the target and asks for no permission', async () => {
    await FastingNotificationService.scheduleTarget();

    expect(mockNotifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    const request = mockNotifications.scheduleNotificationAsync.mock.calls[0][0];
    expect(request.identifier).toBe('fasting-target-fast-1');
    expect(request.content).toMatchObject({
      title: 'notifications.types.fastingTarget.title',
      body: 'notifications.types.fastingTarget.body',
      data: { type: 'fasting-target', fastId: 'fast-1' },
    });
    expect((request.trigger as { date: Date }).date).toEqual(
      new Date(ACTIVE.startedAt + 16 * 60 * 60_000)
    );
    expect(mockNotifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('cancels the previous target before scheduling the replanned one', async () => {
    mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([
      { identifier: 'old-target', content: { data: { type: 'fasting-target' } } },
      { identifier: 'other', content: { data: { type: 'water-reminder' } } },
    ] as never);

    await FastingNotificationService.scheduleTarget();

    expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('old-target');
    expect(mockNotifications.cancelScheduledNotificationAsync).not.toHaveBeenCalledWith('other');
    expect(mockNotifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  });

  it('cancels the target without scheduling when off, globally off, paused or backed off', async () => {
    mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([
      { identifier: 'old-target', content: { data: { type: 'fasting-target' } } },
    ] as never);

    settingsValues({ [SETTINGS.fastingNotifyAtTarget.type]: false });
    await FastingNotificationService.scheduleTarget();
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('old-target');

    mockNotifications.scheduleNotificationAsync.mockClear();
    settingsValues();
    mockSettings.getNotifications.mockResolvedValue(false);
    await FastingNotificationService.scheduleTarget();
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();

    mockSettings.getNotifications.mockResolvedValue(true);
    await FastingNotificationService.scheduleTarget({ backOff: true });
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();

    mockFasting.getActive.mockResolvedValue(null);
    await FastingNotificationService.scheduleTarget();
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('skips the notification under quiet hours or pause and once the target passed', async () => {
    mockSettings.getNotificationPreferences.mockResolvedValue(
      preferences({ quietHoursEnabled: true, quietStart: '22:00', quietEnd: '07:00' })
    );
    await FastingNotificationService.scheduleTarget();
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();

    mockSettings.getNotificationPreferences.mockResolvedValue(
      preferences({ pausedUntil: ACTIVE.startedAt + 20 * 60 * 60_000 })
    );
    await FastingNotificationService.scheduleTarget();
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();

    mockSettings.getNotificationPreferences.mockResolvedValue(preferences());
    mockFasting.getActive.mockResolvedValue({
      ...ACTIVE,
      startedAt: NOW.getTime() - 17 * 60 * 60_000,
    } as never);
    await FastingNotificationService.scheduleTarget();
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('cancels only the fasting target notification', async () => {
    mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([
      { identifier: 'target', content: { data: { type: 'fasting-target' } } },
      { identifier: 'other', content: { data: { type: 'water-reminder' } } },
    ] as never);

    await FastingNotificationService.cancelTarget();

    expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('target');
    expect(mockNotifications.cancelScheduledNotificationAsync).not.toHaveBeenCalledWith('other');
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});
