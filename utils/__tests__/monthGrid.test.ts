import { format } from 'date-fns';

import { AVAILABLE_LANGUAGES } from '@/lang/lang';
import { getDateFnsLocale } from '@/utils/dateFnsLocale';

import { monthGridDays, weekRows, weekdayDates, weekdayInitial } from '../monthGrid';

describe('monthGridDays', () => {
  it('returns whole weeks and flags days outside the month', () => {
    const days = monthGridDays(new Date(2024, 1, 15));
    expect(days.length % 7).toBe(0);
    expect(days[0].date.getDay()).toBe(0);
    expect(days.filter((d) => d.inMonth)).toHaveLength(29);
    expect(days[0].inMonth).toBe(false);
  });

  it('can start weeks on Monday', () => {
    expect(monthGridDays(new Date(2024, 1, 15), 1)[0].date.getDay()).toBe(1);
  });

  it('can start weeks on Saturday', () => {
    expect(monthGridDays(new Date(2024, 1, 15), 6)[0].date.getDay()).toBe(6);
    expect(weekdayDates(new Date(2024, 1, 15), 6)[0].getDay()).toBe(6);
  });
});

describe('weekdayDates', () => {
  it('lists seven consecutive days from the start of the week', () => {
    const days = weekdayDates(new Date(2024, 1, 15));
    expect(days).toHaveLength(7);
    expect(days[0].getDay()).toBe(0);
  });
});

describe('weekdayInitial', () => {
  it.each(AVAILABLE_LANGUAGES)(
    'capitalises the locale letter in %s without inventing one',
    (language) => {
      const locale = getDateFnsLocale(language);
      for (let offset = 0; offset < 7; offset++) {
        const date = new Date(2026, 11, 6 + offset);
        const initial = weekdayInitial(date, locale);
        const expected = format(date, 'EEEEE', { locale }).toLocaleUpperCase(locale.code);
        expect(initial).toBe(expected);
        expect(initial).toBe(initial.toLocaleUpperCase(locale.code));
      }
    }
  );
});

describe('weekRows', () => {
  it('splits cells into seven-cell rows and pads the last row', () => {
    const weeks = weekRows(Array.from({ length: 31 }, (_, index) => index + 1));
    expect(weeks).toHaveLength(5);
    for (const week of weeks) {
      expect(week).toHaveLength(7);
    }
    expect(weeks[4]).toEqual([29, 30, 31, null, null, null, null]);
  });
});
