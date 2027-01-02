import { DEFAULT_REST_SECONDS } from '@/constants/restTimer';
import {
  defaultSettings,
  readFoodWeightUnits,
  readSetting,
  readSettings,
  SETTINGS,
} from '@/constants/settingDefinitions';
import { DEFAULT_WORKOUT_AUTONOMY } from '@/constants/settings';

describe('SETTINGS', () => {
  it('keeps the defaults the service and the context each used to spell out', () => {
    expect({
      cycleShowPredictions: SETTINGS.cycleShowPredictions.defaultValue,
      cycleShowFertility: SETTINGS.cycleShowFertility.defaultValue,
      cycleNotificationStyle: SETTINGS.cycleNotificationStyle.defaultValue,
      appLockScopes: SETTINGS.appLockScopes.defaultValue,
      workoutAutonomy: SETTINGS.workoutAutonomy.defaultValue,
      autoStartRestTimer: SETTINGS.autoStartRestTimer.defaultValue,
      restGame: SETTINGS.restGame.defaultValue,
      restTimerHaptics: SETTINGS.restTimerHaptics.defaultValue,
      defaultRestSeconds: SETTINGS.defaultRestSeconds.defaultValue,
      activeGymId: SETTINGS.activeGymId.defaultValue,
      showHomeSteps: SETTINGS.showHomeSteps.defaultValue,
      workoutView: SETTINGS.workoutView.defaultValue,
      reviewWeekday: SETTINGS.reviewWeekday.defaultValue,
      notificationsWeeklyReview: SETTINGS.notificationsWeeklyReview.defaultValue,
    }).toEqual({
      cycleShowPredictions: true,
      cycleShowFertility: false,
      cycleNotificationStyle: 'discreet',
      appLockScopes: [],
      workoutAutonomy: DEFAULT_WORKOUT_AUTONOMY,
      autoStartRestTimer: true,
      restGame: false,
      restTimerHaptics: true,
      defaultRestSeconds: DEFAULT_REST_SECONDS,
      activeGymId: null,
      showHomeSteps: true,
      workoutView: 'inline',
      reviewWeekday: 1,
      notificationsWeeklyReview: false,
    });
  });

  it('gives every setting its own storage key', () => {
    const types = Object.values(SETTINGS).map((setting) => setting.type);
    expect(new Set(types).size).toBe(types.length);
  });

  it('reads stored values the way the old getters did, unknown ones as the default', () => {
    const map = new Map([
      [SETTINGS.autoStartRestTimer.type, 'false'],
      [SETTINGS.workoutView.type, 'something-newer'],
      [SETTINGS.reviewWeekday.type, '9'],
      [SETTINGS.activeGymId.type, ''],
      [SETTINGS.defaultRestSeconds.type, 'abc'],
    ]);
    expect(readSetting(map, SETTINGS.autoStartRestTimer)).toBe(false);
    expect(readSetting(map, SETTINGS.workoutView)).toBe('inline');
    expect(readSetting(map, SETTINGS.reviewWeekday)).toBe(1);
    expect(readSetting(map, SETTINGS.activeGymId)).toBeNull();
    expect(readSetting(map, SETTINGS.defaultRestSeconds)).toBe(DEFAULT_REST_SECONDS);
    expect(readSetting(new Map(), SETTINGS.restTimerHaptics)).toBe(true);
  });

  it('refuses to store a value that must never be stored', () => {
    expect(() => SETTINGS.reviewWeekday.serialize(7)).toThrow('Invalid weekday');
    expect(SETTINGS.reviewWeekday.serialize(0)).toBe('0');
    expect(SETTINGS.activeGymId.serialize(null)).toBe('');
  });
});

describe('previous column setting', () => {
  it('defaults to all workouts and reads this routine', () => {
    expect(SETTINGS.previousColumn.defaultValue).toBe('any');
    expect(SETTINGS.previousColumn.parse('routine')).toBe('routine');
    expect(SETTINGS.previousColumn.parse('any')).toBe('any');
    expect(SETTINGS.previousColumn.parse('something-newer')).toBe('any');
    expect(SETTINGS.previousColumn.serialize('routine')).toBe('routine');
  });
});

describe('food weight units setting', () => {
  const setting = SETTINGS.showFoodWeightUnits;

  it('defaults to the account unit preference when no override is stored', () => {
    expect(readFoodWeightUnits(new Map(), 'metric')).toBe(false);
    expect(readFoodWeightUnits(new Map(), 'imperial')).toBe(true);
  });

  it('persists an explicit choice and keeps it when account units change', () => {
    for (const enabled of [true, false]) {
      const stored = new Map([[setting.type, setting.serialize(enabled)]]);
      expect(readFoodWeightUnits(stored, 'metric')).toBe(enabled);
      expect(readFoodWeightUnits(stored, 'imperial')).toBe(enabled);
    }
  });

  it('leaves the preference absent until the user chooses', () => {
    expect(new Map().has(setting.type)).toBe(false);
    expect(setting.parse('true')).toBe(true);
    expect(setting.parse('false')).toBe(false);
  });
});

describe('rest alert settings', () => {
  it('defaults to the behaviour the timer always had', () => {
    expect(SETTINGS.restAlertSound.defaultValue).toBe('on');
    expect(SETTINGS.restHapticStrength.defaultValue).toBe('standard');
    expect(SETTINGS.restHeadsUpSeconds.defaultValue).toBe(10);
  });

  it('turns record notices and their sound on by default, apart from the rest sound', () => {
    expect(SETTINGS.recordNotices.defaultValue).toBe(true);
    expect(SETTINGS.recordSound.defaultValue).toBe(true);
    expect(SETTINGS.recordSound.type).not.toBe(SETTINGS.restAlertSound.type);
    expect(SETTINGS.recordSound.parse('false')).toBe(false);
    expect(SETTINGS.recordNotices.parse('')).toBe(false);
  });

  it('reads anything unrecognized as the default, since rows can come from a newer build', () => {
    expect(SETTINGS.restAlertSound.parse('loud')).toBe('on');
    expect(SETTINGS.restHapticStrength.parse('')).toBe('standard');
    expect(SETTINGS.restHeadsUpSeconds.parse('45')).toBe(10);
    expect(SETTINGS.restHeadsUpSeconds.parse('')).toBe(10);
  });

  it('round-trips every offered choice, including a heads-up of zero', () => {
    expect(SETTINGS.restAlertSound.parse('off')).toBe('off');
    expect(SETTINGS.restHapticStrength.parse('strong')).toBe('strong');
    for (const seconds of [0, 10, 20, 30] as const) {
      expect(
        SETTINGS.restHeadsUpSeconds.parse(SETTINGS.restHeadsUpSeconds.serialize(seconds))
      ).toBe(seconds);
    }
  });
});

describe('appLockScopes', () => {
  const { parse, serialize } = SETTINGS.appLockScopes;

  it('reads the pre-per-area values unchanged', () => {
    expect(parse('off')).toEqual([]);
    expect(parse('')).toEqual([]);
    expect(parse('cycle')).toEqual(['cycle']);
    expect(parse('app')).toEqual(['app']);
  });

  it('round-trips a list in canonical order, dropping unknown and repeated names', () => {
    expect(serialize(['progress', 'cycle', 'cycle', 'workout'])).toBe('cycle,workout,progress');
    expect(parse('progress,nonsense,nutrition,progress')).toEqual(['nutrition', 'progress']);
    expect(parse(serialize(['nutrition', 'workout']))).toEqual(['workout', 'nutrition']);
  });
});

describe('water settings', () => {
  it('defaults to an automatic goal with the workout bonus, no manual goal and reminders off', () => {
    expect(SETTINGS.waterGoalAutomatic.defaultValue).toBe(true);
    expect(SETTINGS.waterWorkoutBonus.defaultValue).toBe(true);
    expect(SETTINGS.waterManualGoalMl.defaultValue).toBeNull();
    expect(SETTINGS.waterRemindersEnabled.defaultValue).toBe(false);
    expect(SETTINGS.waterReminderStartHour.defaultValue).toBe(9);
    expect(SETTINGS.waterReminderEndHour.defaultValue).toBe(21);
    expect(SETTINGS.waterReminderEveryHours.defaultValue).toBe(2);
  });

  it('clamps the manual goal and rejects invalid reminder hours and frequency', () => {
    expect(SETTINGS.waterManualGoalMl.parse('')).toBeNull();
    expect(SETTINGS.waterManualGoalMl.parse('abc')).toBeNull();
    expect(SETTINGS.waterManualGoalMl.parse('100')).toBe(500);
    expect(SETTINGS.waterManualGoalMl.serialize(null)).toBe('');
    expect(SETTINGS.waterManualGoalMl.serialize(2500)).toBe('2500');
    expect(SETTINGS.waterReminderStartHour.parse('25')).toBe(9);
    expect(SETTINGS.waterReminderStartHour.parse('7')).toBe(7);
    expect(() => SETTINGS.waterReminderStartHour.serialize(24)).toThrow();
    expect(SETTINGS.waterReminderEveryHours.parse('9')).toBe(2);
    expect(SETTINGS.waterReminderEveryHours.parse('3')).toBe(3);
    expect(() => SETTINGS.waterReminderEveryHours.serialize(0)).toThrow();
  });
});

describe('defaultSettings and readSettings', () => {
  const names = ['foodDiaryCompact', 'restTimerHaptics', 'restHeadsUpSeconds'] as const;

  it('defaults each name to its SETTINGS default', () => {
    expect(defaultSettings(names)).toEqual({
      foodDiaryCompact: SETTINGS.foodDiaryCompact.defaultValue,
      restTimerHaptics: SETTINGS.restTimerHaptics.defaultValue,
      restHeadsUpSeconds: SETTINGS.restHeadsUpSeconds.defaultValue,
    });
    expect(defaultSettings(['foodDiaryCompact'])).toEqual({ foodDiaryCompact: false });
  });

  it('reads each name from its own type and falls back to the default when absent', () => {
    const values = readSettings(new Map([['food_diary_compact', 'true']]), names);

    expect(values.foodDiaryCompact).toBe(true);
    expect(values.restTimerHaptics).toBe(SETTINGS.restTimerHaptics.defaultValue);
    expect(values.restHeadsUpSeconds).toBe(SETTINGS.restHeadsUpSeconds.defaultValue);
  });

  it('equals the defaults for an empty map', () => {
    expect(readSettings(new Map(), names)).toEqual(defaultSettings(names));
  });

  it('returns exactly the requested keys', () => {
    expect(Object.keys(readSettings(new Map(), ['foodDiaryCompact']))).toEqual([
      'foodDiaryCompact',
    ]);
  });
});
