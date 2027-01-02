import { SETTINGS } from '@/constants/settingDefinitions';

describe('weekend calorie settings', () => {
  it('starts off and stores the start day as a valid local date or empty', () => {
    expect(SETTINGS.weekendCalorieExtra.defaultValue).toBe(0);
    expect(SETTINGS.weekendCalorieEnabledFrom.defaultValue).toBe('');
    expect(SETTINGS.weekendCalorieEnabledFrom.parse('2027-01-01')).toBe('2027-01-01');
    expect(SETTINGS.weekendCalorieEnabledFrom.parse('2027-02-30')).toBe('');
    expect(SETTINGS.weekendCalorieEnabledFrom.parse('not-a-date')).toBe('');
    expect(SETTINGS.weekendCalorieEnabledFrom.serialize('2027-01-01')).toBe('2027-01-01');
    expect(SETTINGS.weekendCalorieEnabledFrom.serialize('bad')).toBe('');
  });
});
