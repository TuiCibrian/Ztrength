import { fastingAverageMinutes } from '@/utils/fasting/average';
import { fastingErrorMessageKey, FastingError } from '@/utils/fasting/errors';
import {
  fastDayRelation,
  fastingClock,
  fastingDurationParts,
  formatFastMoment,
} from '@/utils/fasting/format';
import {
  notifyFoodLogged,
  resolveFastingFoodPromptEnd,
  subscribeFoodLogged,
} from '@/utils/fasting/foodPrompt';
import {
  fastingPlanLabel,
  isFastingPlanOffered,
  isUnderFastingWarningAge,
  isWeeklyFastingDay,
  isWeeklyFastingPlan,
  offeredFastingPlans,
  weeklyFastingDaysComplete,
} from '@/utils/fasting/plans';
import { fastingStreakDays, type FastingStreakFast } from '@/utils/fasting/streak';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

describe('fasting plans for age and weekly days', () => {
  const NOW = new Date(2027, 0, 1, 12);

  it('hides every warning plan from people under 18 by a stored birthday', () => {
    const child = new Date(2010, 5, 1);
    const adult = new Date(2000, 5, 1);

    expect(offeredFastingPlans(adult, NOW).map((plan) => plan.id)).toEqual([
      '12_12',
      '14_10',
      '16_8',
      '20_4',
      '23_1',
      '5_2',
      '6_1',
    ]);
    expect(offeredFastingPlans(child, NOW).map((plan) => plan.id)).toEqual([
      '12_12',
      '14_10',
      '16_8',
    ]);
    expect(offeredFastingPlans(null, NOW)).toHaveLength(7);
    expect(isFastingPlanOffered({ ...offeredFastingPlans(adult, NOW)[3] }, child, NOW)).toBe(false);
    expect(isFastingPlanOffered({ ...offeredFastingPlans(adult, NOW)[2] }, child, NOW)).toBe(true);
    expect(isUnderFastingWarningAge(new Date(2009, 0, 1), NOW)).toBe(false);
    expect(isUnderFastingWarningAge(new Date(2009, 0, 2), NOW)).toBe(true);
    expect(isUnderFastingWarningAge(null, NOW)).toBe(false);
  });

  it('recognises weekly plans, their chosen weekdays and complete selections', () => {
    const monday = new Date(2026, 0, 5, 10);
    const thursday = new Date(2026, 0, 8, 10);

    expect(isWeeklyFastingPlan('5_2')).toBe(true);
    expect(isWeeklyFastingPlan('6_1')).toBe(true);
    expect(isWeeklyFastingPlan('16_8')).toBe(false);
    expect(isWeeklyFastingDay('5_2', [0, 3], monday)).toBe(true);
    expect(isWeeklyFastingDay('5_2', [0, 3], thursday)).toBe(true);
    expect(isWeeklyFastingDay('5_2', [0], thursday)).toBe(false);
    expect(isWeeklyFastingDay('16_8', [0, 3], monday)).toBe(false);
    expect(weeklyFastingDaysComplete('5_2', [0, 3])).toBe(true);
    expect(weeklyFastingDaysComplete('5_2', [0])).toBe(false);
    expect(weeklyFastingDaysComplete('5_2', [0, 3, 5])).toBe(false);
    expect(weeklyFastingDaysComplete('6_1', [2])).toBe(true);
    expect(fastingPlanLabel('16_8')).toBe('16/8');
  });
});

describe('fasting streak with targets and weekly days', () => {
  const NOW_KEY = Date.UTC(2026, 0, 8, 18); // Thursday 8 Jan 2026

  const measured = (
    dayOffset: number,
    durationMinutes: number,
    targetMinutes = 16 * 60,
    planId = '16_8'
  ): FastingStreakFast => ({
    startedAt: NOW_KEY - dayOffset * DAY - durationMinutes * MINUTE,
    endedAt: NOW_KEY - dayOffset * DAY,
    targetMinutes,
    timezone: '+00:00',
    planId,
  });

  it('counts only finished fasts that reached their own target', () => {
    expect(fastingStreakDays([measured(0, 800, 720)], NOW_KEY)).toBe(1);
    expect(fastingStreakDays([measured(0, 840, 960), measured(1, 960, 960)], NOW_KEY)).toBe(1);
    expect(fastingStreakDays([measured(1, 840, 960), measured(2, 960, 960)], NOW_KEY)).toBe(0);
    expect(
      fastingStreakDays(
        [
          {
            startedAt: NOW_KEY - 16 * 60 * MINUTE,
            endedAt: null,
            targetMinutes: 960,
            timezone: '+00:00',
          },
        ],
        NOW_KEY
      )
    ).toBe(0);
  });

  it('skips non-chosen weekly days without adding to or breaking the streak', () => {
    const options = { planId: '5_2', weeklyDays: [0, 3] };
    expect(
      fastingStreakDays(
        [measured(0, 960, 960, '5_2'), measured(3, 960, 960, '5_2')],
        NOW_KEY,
        options
      )
    ).toBe(2);
    expect(
      fastingStreakDays(
        [measured(0, 960, 960, '5_2'), measured(1, 960, 960, '5_2'), measured(3, 960, 960, '5_2')],
        NOW_KEY,
        options
      )
    ).toBe(2);
    expect(fastingStreakDays([measured(1, 960, 960, '5_2')], NOW_KEY, options)).toBe(0);
    expect(
      fastingStreakDays([measured(0, 960, 960, '5_2'), measured(3, 960, 960, '5_2')], NOW_KEY, {
        planId: '5_2',
        weeklyDays: [],
      })
    ).toBe(0);
  });

  it('keeps a weekly streak alive until the chosen day is over', () => {
    const options = { planId: '5_2', weeklyDays: [0, 3] };
    expect(fastingStreakDays([measured(3, 960, 960, '5_2')], NOW_KEY, options)).toBe(1);
    expect(fastingStreakDays([measured(3, 960, 960, '5_2')], NOW_KEY + DAY, options)).toBe(0);
    expect(
      fastingStreakDays(
        [measured(0, 960, 960, '5_2'), measured(3, 960, 960, '5_2')],
        NOW_KEY + DAY,
        options
      )
    ).toBe(2);
  });

  it('averages finished fasts and ignores open ones', () => {
    expect(fastingAverageMinutes([])).toBeNull();
    expect(
      fastingAverageMinutes([
        { startedAt: 0, endedAt: 960 * MINUTE },
        { startedAt: 0, endedAt: null },
      ])
    ).toBe(960);
  });
});

describe('fasting formatting', () => {
  it('formats elapsed time with hours that keep counting', () => {
    expect(fastingClock(0)).toBe('00:00');
    expect(fastingClock(-5000)).toBe('00:00');
    expect(fastingClock(690 * MINUTE)).toBe('11:30');
    expect(fastingClock(26 * 60 * MINUTE + 5 * MINUTE)).toBe('26:05');
  });

  it('classifies and labels fast moments around today', () => {
    const now = new Date(2026, 0, 10, 18);
    expect(fastDayRelation(new Date(2026, 0, 10, 9).getTime(), now.getTime())).toBe('today');
    expect(fastDayRelation(new Date(2026, 0, 9, 21).getTime(), now.getTime())).toBe('yesterday');
    expect(fastDayRelation(new Date(2026, 0, 11, 9).getTime(), now.getTime())).toBe('tomorrow');
    expect(fastDayRelation(new Date(2026, 0, 4, 9).getTime(), now.getTime())).toBe('other');
    const words = { today: 'today', yesterday: 'yesterday', tomorrow: 'tomorrow' };
    expect(
      formatFastMoment(new Date(2026, 0, 9, 21).getTime(), now.getTime(), 'en-US', words)
    ).toMatch(/^yesterday, .+$/);
    expect(
      formatFastMoment(new Date(2026, 0, 4, 21).getTime(), now.getTime(), 'en-US', words)
    ).not.toMatch(/^(today|yesterday|tomorrow), /);
  });

  it('splits durations into hours and minutes', () => {
    expect(fastingDurationParts(940)).toEqual({ hours: 15, minutes: 40, totalMinutes: 940 });
    expect(fastingDurationParts(960.6)).toEqual({
      hours: 16,
      minutes: 1,
      totalMinutes: 961,
    });
    expect(fastingDurationParts(-5)).toEqual({ hours: 0, minutes: 0, totalMinutes: 0 });
  });
});

describe('fasting food prompt and errors', () => {
  it('asks only for food logged after the fast started and ends at that time', () => {
    const startedAt = 10_000;
    expect(resolveFastingFoodPromptEnd(9_000, { startedAt }, 20_000)).toBeNull();
    expect(resolveFastingFoodPromptEnd(15_000, { startedAt }, 20_000)).toBe(15_000);
    expect(resolveFastingFoodPromptEnd(25_000, { startedAt }, 20_000)).toBe(20_000);
    expect(resolveFastingFoodPromptEnd(Number.NaN, { startedAt }, 20_000)).toBeNull();
  });

  it('publishes the latest logged food time and can be unsubscribed', () => {
    const seen: number[] = [];
    const unsubscribe = subscribeFoodLogged((event) => seen.push(event.logDate));
    notifyFoodLogged([{ date: 10 }, { date: 20 }]);
    unsubscribe();
    notifyFoodLogged([{ date: 30 }]);
    expect(seen).toEqual([20]);
  });

  it('maps fasting error codes to screen messages', () => {
    expect(
      fastingErrorMessageKey(new FastingError('FUTURE_TIME', 'The time cannot be in the future'))
    ).toBe('food.fasting.errors.futureTime');
    expect(fastingErrorMessageKey(new FastingError('OVERLAP', 'overlap'))).toBe(
      'food.fasting.errors.overlap'
    );
    expect(fastingErrorMessageKey(new Error('unknown'))).toBe('food.fasting.errors.generic');
  });
});
