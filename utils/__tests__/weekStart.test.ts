import { SETTINGS } from '@/constants/settingDefinitions';
import {
  defaultWeekStartForLanguage,
  parseWeekStartPreference,
  resolveWeekStart,
  serializeWeekStartPreference,
} from '@/utils/weekStart';

describe('week start preference', () => {
  it('stays null until chosen and parses every weekday', () => {
    expect(parseWeekStartPreference('')).toBeNull();
    expect(parseWeekStartPreference('not-a-day')).toBeNull();
    expect(parseWeekStartPreference('7')).toBeNull();
    expect(parseWeekStartPreference('-1')).toBeNull();
    for (let day = 0; day <= 6; day += 1) {
      expect(parseWeekStartPreference(String(day))).toBe(day);
    }
    expect(serializeWeekStartPreference(null)).toBe('');
    expect(serializeWeekStartPreference(1)).toBe('1');
    expect(() => serializeWeekStartPreference(9 as never)).toThrow();
  });

  it('uses the language when the preference is null', () => {
    expect(defaultWeekStartForLanguage('en-US')).toBe(0);
    expect(defaultWeekStartForLanguage('pt-BR')).toBe(0);
    expect(defaultWeekStartForLanguage('es-ES')).toBe(1);
    expect(defaultWeekStartForLanguage('ru-RU')).toBe(1);
    expect(defaultWeekStartForLanguage('de-DE')).toBe(1);
    expect(defaultWeekStartForLanguage(null)).toBe(1);
    expect(resolveWeekStart(null, 'en-US')).toBe(0);
    expect(resolveWeekStart(6, 'en-US')).toBe(6);
  });

  it('round-trips through the app setting definition', () => {
    expect(SETTINGS.weekStart.defaultValue).toBeNull();
    expect(SETTINGS.weekStart.parse(SETTINGS.weekStart.serialize(null))).toBeNull();
    expect(SETTINGS.weekStart.parse(SETTINGS.weekStart.serialize(0))).toBe(0);
    expect(SETTINGS.weekStart.parse(SETTINGS.weekStart.serialize(6))).toBe(6);
  });
});
