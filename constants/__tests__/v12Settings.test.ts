import { SETTINGS } from '@/constants/settingDefinitions';
import {
  clampWeekendCalorieExtra,
  parseWeekendCalorieExtra,
  serializeWeekendCalorieExtra,
} from '@/utils/weekendCalories';

describe('weekend calorie extra setting', () => {
  it('keeps today off by default and clamps to whole steps', () => {
    expect(SETTINGS.weekendCalorieExtra.defaultValue).toBe(0);
    expect(SETTINGS.weekendCalorieExtra.parse('')).toBe(0);
    expect(SETTINGS.weekendCalorieExtra.parse('abc')).toBe(0);
    expect(SETTINGS.weekendCalorieExtra.parse('300')).toBe(300);
    expect(SETTINGS.weekendCalorieExtra.parse('-100')).toBe(0);
    expect(SETTINGS.weekendCalorieExtra.parse('9999')).toBe(1500);
    expect(SETTINGS.weekendCalorieExtra.parse('325')).toBe(350);
    expect(SETTINGS.weekendCalorieExtra.serialize(300)).toBe('300');
    expect(clampWeekendCalorieExtra(Number.NaN)).toBe(0);
    expect(parseWeekendCalorieExtra('50')).toBe(50);
    expect(serializeWeekendCalorieExtra(1600)).toBe('1500');
  });
});

describe('fasting settings', () => {
  it('stores the last chosen plan and falls back to 16/8 for unknown values', () => {
    expect(SETTINGS.fastingLastPlan.defaultValue).toBe('16_8');
    expect(SETTINGS.fastingLastPlan.parse('20_4')).toBe('20_4');
    expect(SETTINGS.fastingLastPlan.parse('not-a-plan')).toBe('16_8');
    expect(SETTINGS.fastingLastPlan.serialize('23_1')).toBe('23_1');
    expect(() => SETTINGS.fastingLastPlan.serialize('not-a-plan' as never)).toThrow(
      'Invalid fasting plan'
    );
  });

  it('stores the weekly fasting days as sorted unique weekdays', () => {
    expect(SETTINGS.fastingWeeklyDays.defaultValue).toEqual([]);
    expect(SETTINGS.fastingWeeklyDays.parse('4,1,1,9')).toEqual([1, 4]);
    expect(SETTINGS.fastingWeeklyDays.serialize([4, 1, 1, 9])).toBe('1,4');
  });
});
