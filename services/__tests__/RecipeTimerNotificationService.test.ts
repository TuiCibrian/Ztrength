import {
  cancelRecipeTimerNotification,
  scheduleRecipeTimerNotification,
} from '@/services/RecipeTimerNotificationService';

const mockScheduleOnChannel = jest.fn(async () => 'id');
const mockCancel = jest.fn(async () => undefined);
const mockRequestPermissions = jest.fn(async () => true);
const mockGetNotifications = jest.fn(async () => true);
const mockGetSetting = jest.fn(async () => 'on');

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  cancelScheduledNotificationAsync: (...args: unknown[]) => mockCancel(...args),
}));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key },
}));
jest.mock('@/services/notificationScheduling', () => ({
  scheduleOnChannel: (...args: unknown[]) => mockScheduleOnChannel(...args),
}));
jest.mock('@/services/NotificationService', () => ({
  NotificationService: {
    requestPermissions: () => mockRequestPermissions(),
  },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    getNotifications: () => mockGetNotifications(),
    get: () => mockGetSetting(),
  },
}));

describe('RecipeTimerNotificationService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetNotifications.mockResolvedValue(true);
    mockGetSetting.mockResolvedValue('on');
  });

  it('carries the meal, step and servings for the tap and schedules its channel', async () => {
    const endAt = 1_800_000_000_000;
    await scheduleRecipeTimerNotification({
      timerId: 't1',
      endAt,
      recipeName: 'Curry',
      stepNumber: 2,
      mealId: 'meal-1',
      step: 2,
      servings: 4,
    });

    expect(mockScheduleOnChannel).toHaveBeenCalledWith(
      {
        identifier: 'recipe-timer-t1',
        content: {
          title: 'notifications.types.recipeTimer.title',
          body: 'notifications.types.recipeTimer.body',
          data: {
            type: 'recipe-timer',
            timerId: 't1',
            mealId: 'meal-1',
            step: 2,
            servings: 4,
          },
          sound: true,
        },
        trigger: { type: 'date', date: new Date(endAt) },
      },
      'rest-timer'
    );
  });

  it('follows the rest alert sound choice for its channel and sound', async () => {
    mockGetSetting.mockResolvedValueOnce('off');
    await scheduleRecipeTimerNotification({
      timerId: 't1',
      endAt: 1_800_000_000_000,
      recipeName: 'Curry',
      stepNumber: 1,
      mealId: 'meal-1',
      step: 1,
      servings: 2,
    });

    expect(mockScheduleOnChannel).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.objectContaining({ sound: false }),
      }),
      'rest-timer-quiet'
    );
  });

  it('schedules nothing without permission', async () => {
    mockRequestPermissions.mockResolvedValueOnce(false);
    await scheduleRecipeTimerNotification({
      timerId: 't1',
      endAt: 1_800_000_000_000,
      recipeName: 'Curry',
      stepNumber: 1,
      mealId: 'meal-1',
      step: 1,
      servings: 2,
    });
    expect(mockScheduleOnChannel).not.toHaveBeenCalled();
  });

  it('asks no permission and schedules nothing when notifications are switched off', async () => {
    mockGetNotifications.mockResolvedValueOnce(false);
    await scheduleRecipeTimerNotification({
      timerId: 't1',
      endAt: 1_800_000_000_000,
      recipeName: 'Curry',
      stepNumber: 1,
      mealId: 'meal-1',
      step: 1,
      servings: 2,
    });
    expect(mockRequestPermissions).not.toHaveBeenCalled();
    expect(mockScheduleOnChannel).not.toHaveBeenCalled();
  });

  it('cancels the scheduled alert by its identifier', async () => {
    await cancelRecipeTimerNotification('t1');
    expect(mockCancel).toHaveBeenCalledWith('recipe-timer-t1');
  });
});
