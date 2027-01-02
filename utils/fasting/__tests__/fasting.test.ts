import { fastingAverageMinutes } from '@/utils/fasting/average';
import {
  DEFAULT_FASTING_PLAN_ID,
  FASTING_PLANS,
  getFastingPlan,
  isFastingPlanId,
  parseFastingPlanId,
  parseFastingWeeklyDays,
  serializeFastingWeeklyDays,
  toggleFastingWeeklyDay,
} from '@/utils/fasting/plans';
import { fastingProgress } from '@/utils/fasting/progress';
import { fastingStreakDays } from '@/utils/fasting/streak';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

describe('fasting plans', () => {
  it('exposes the daily and weekly plans from the rules', () => {
    expect(FASTING_PLANS.map((plan) => plan.id)).toEqual([
      '12_12',
      '14_10',
      '16_8',
      '20_4',
      '23_1',
      '5_2',
      '6_1',
    ]);
    expect(getFastingPlan('16_8')).toMatchObject({
      kind: 'daily',
      fastingMinutes: 960,
      eatingMinutes: 480,
      warning: false,
    });
    expect(getFastingPlan('5_2')).toMatchObject({
      kind: 'weekly',
      lowCalorieDays: 2,
      warning: true,
    });
    expect(DEFAULT_FASTING_PLAN_ID).toBe('16_8');
    expect(isFastingPlanId('20_4')).toBe(true);
    expect(isFastingPlanId('19_5')).toBe(false);
    expect(parseFastingPlanId('unknown')).toBe(DEFAULT_FASTING_PLAN_ID);
  });

  it('reads and toggles weekly fasting days as weekday indexes', () => {
    expect(parseFastingWeeklyDays('4,1,1,9')).toEqual([1, 4]);
    expect(serializeFastingWeeklyDays([4, 1, 1, 9])).toBe('1,4');
    expect(toggleFastingWeeklyDay([1, 4], 4)).toEqual([1]);
    expect(toggleFastingWeeklyDay([1, 4], 2)).toEqual([1, 2, 4]);
  });
});

describe('fasting progress', () => {
  it('measures an open fast against its target and never passes 100 percent', () => {
    const progress = fastingProgress(
      { startedAt: 0, endedAt: null, targetMinutes: 16 * 60 },
      11.5 * 60 * MINUTE
    );

    expect(progress).toMatchObject({
      elapsedMinutes: 690,
      remainingMinutes: 270,
      progress: 690 / 960,
      targetMinutes: 960,
      targetReached: false,
      expectedEndAt: 960 * MINUTE,
    });

    expect(
      fastingProgress({ startedAt: 0, endedAt: null, targetMinutes: 60 }, 90 * MINUTE)
    ).toMatchObject({
      progress: 1,
      remainingMinutes: 0,
      targetReached: true,
    });
  });

  it('uses the end time of a finished fast and handles finishing early', () => {
    const progress = fastingProgress(
      { startedAt: 0, endedAt: 8 * 60 * MINUTE, targetMinutes: 16 * 60 },
      50 * 60 * MINUTE
    );

    expect(progress).toMatchObject({
      elapsedMinutes: 480,
      remainingMinutes: 480,
      progress: 0.5,
      targetReached: false,
    });
  });
});

describe('fasting streak and average', () => {
  it('counts consecutive days with a finished fast, through today or yesterday', () => {
    const today = Date.UTC(2026, 0, 10, 18);
    const fastOn = (day: number) => ({
      startedAt: today - day * DAY - 16 * 60 * MINUTE,
      endedAt: today - day * DAY,
      targetMinutes: 16 * 60,
      timezone: '+00:00',
    });

    expect(fastingStreakDays([fastOn(0), fastOn(1), fastOn(2)], today)).toBe(3);
    expect(fastingStreakDays([fastOn(1), fastOn(2)], today)).toBe(2);
    expect(fastingStreakDays([fastOn(0), fastOn(2)], today)).toBe(1);
    expect(fastingStreakDays([fastOn(3)], today)).toBe(0);
    expect(
      fastingStreakDays(
        [
          {
            startedAt: today - 16 * 60 * MINUTE,
            endedAt: null,
            targetMinutes: 16 * 60,
            timezone: '+00:00',
          },
        ],
        today
      )
    ).toBe(0);
  });

  it('averages only finished fasts and returns nothing when there are none', () => {
    expect(fastingAverageMinutes([])).toBeNull();
    expect(
      fastingAverageMinutes([
        { startedAt: 0, endedAt: 960 * MINUTE },
        { startedAt: 0, endedAt: 720 * MINUTE },
        { startedAt: 0, endedAt: null },
      ])
    ).toBe(840);
  });
});
