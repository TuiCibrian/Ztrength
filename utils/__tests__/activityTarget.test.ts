import rawRules from '@/data/rules/nutrition.json';
import {
  activityLogContribution,
  activityTargetRules,
  buildActivityDay,
  computeActivityTarget,
  displayActivityEnergyAmounts,
  estimateAverageActivity,
  netCardioKcal,
} from '@/utils/activityTarget';
import { estimateCardioKcal } from '@/utils/cardioEnergy';
import { parseNutritionRules } from '@/utils/rules/nutrition';

const mutateRules = (change: (raw: any) => void) => {
  const raw = structuredClone(rawRules) as any;
  change(raw);
  return raw;
};

const base = {
  totalCalories: 2400,
  protein: 165,
  carbs: 266,
  fats: 75,
  fiber: 30,
};

const historyWithAverage = (average: number, recordedDays = 28) => ({
  dayTotalsKcal: Array.from({ length: 28 }, () => average),
  recordedDays,
});

describe('activity target rules', () => {
  it('pins the lookback, record threshold and profile estimates', () => {
    expect(activityTargetRules).toEqual({
      lookbackDays: 28,
      minRecordDays: 14,
      estimatedDailyKcalByLevel: { '1': 200, '2': 300, '3': 400, '4': 550, '5': 700 },
    });
    expect(estimateAverageActivity(1)).toBe(200);
    expect(estimateAverageActivity(3)).toBe(400);
    expect(estimateAverageActivity(5)).toBe(700);
  });

  it.each([
    ['record threshold above lookback', (raw: any) => (raw.activityTarget.minRecordDays = 40)],
    ['unknown level', (raw: any) => delete raw.activityTarget.estimatedDailyKcalByLevel['5']],
    ['out-of-range window', (raw: any) => (raw.activityTarget.lookbackDays = 3)],
    ['unknown key', (raw: any) => (raw.activityTarget.extra = 1)],
  ])('rejects activity target rules: %s', (_label, change) => {
    expect(() => parseNutritionRules(mutateRules(change))).toThrow();
  });
});

describe('netCardioKcal', () => {
  const run = { activity: 'run' as const, distanceM: 5000, durationS: 1800, bodyMassKg: 70 };
  const appEstimate = {
    caloriesSource: 'app_estimate' as const,
    caloriesEstimateWeightKg: 70,
  };

  it('turns the app gross estimate into net of rest from its stored estimate weight', () => {
    const gross = estimateCardioKcal(run);
    expect(gross).toBe(387);
    expect(netCardioKcal({ ...run, storedKcal: gross, ...appEstimate })).toBe(350);
  });

  it('keeps an app estimate net after the current weight changed', () => {
    expect(
      netCardioKcal({
        ...run,
        bodyMassKg: 80,
        storedKcal: 387,
        ...appEstimate,
      })
    ).toBe(350);
  });

  it('uses the stored estimate weight for a past-day gross estimate', () => {
    expect(
      netCardioKcal({
        ...run,
        bodyMassKg: 70,
        storedKcal: 443,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 80,
      })
    ).toBe(400);
  });

  it('keeps a typed, watch or legacy number as it is even when it equals the estimate', () => {
    expect(netCardioKcal({ ...run, storedKcal: 387 })).toBe(387);
    expect(netCardioKcal({ ...run, storedKcal: 387, caloriesSource: 'override' })).toBe(387);
    expect(netCardioKcal({ ...run, storedKcal: 450, caloriesSource: 'override' })).toBe(450);
  });

  it('estimates net calories when no number was stored', () => {
    expect(netCardioKcal(run)).toBe(350);
    expect(netCardioKcal({ ...run, bodyMassKg: 0 })).toBe(0);
  });

  it('leaves a stored number alone when body mass is unknown', () => {
    expect(netCardioKcal({ ...run, storedKcal: 387, bodyMassKg: null })).toBe(387);
  });

  it('does not turn a legacy stored number into net without provenance', () => {
    expect(netCardioKcal({ ...run, storedKcal: 387, bodyMassKg: 70 })).toBe(387);
  });

  it('leaves an app estimate alone when its stored weight fact is missing', () => {
    expect(
      netCardioKcal({
        ...run,
        storedKcal: 387,
        caloriesSource: 'app_estimate',
        bodyMassKg: 70,
      })
    ).toBe(387);
  });
});

describe('activityLogContribution', () => {
  const start = new Date(2026, 11, 10, 10, 0).getTime();

  it('keeps a strength workout calories and duration', () => {
    expect(
      activityLogContribution({
        id: 'w1',
        name: 'Push A',
        startedAt: start,
        completedAt: start + 60 * 60 * 1000,
        caloriesBurned: 310,
      })
    ).toMatchObject({
      kind: 'workout',
      name: 'Push A',
      durationMinutes: 60,
      calories: 310,
      estimatedSteps: 0,
    });
  });

  it('reads a sport with its effort and subtracts its step estimate later', () => {
    const contribution = activityLogContribution({
      id: 's1',
      name: 'Padel',
      startedAt: start,
      completedAt: start + 90 * 60 * 1000,
      activity: 'padel',
      effort: 'normal',
      caloriesBurned: 620,
    });
    expect(contribution).toMatchObject({
      kind: 'sport',
      name: 'Padel',
      durationMinutes: 90,
      calories: 620,
      estimatedSteps: 9000,
    });
  });

  it('estimates a sport without stored calories from effort, time and weight', () => {
    const contribution = activityLogContribution({
      id: 's2',
      name: 'Walk',
      startedAt: start,
      completedAt: start + 60 * 60 * 1000,
      activity: 'walk',
      effort: 'normal',
      bodyMassKg: 70,
    });
    expect(contribution).toMatchObject({ calories: 184, estimatedSteps: 5700 });
  });

  it('applies net cardio to an app-estimated cardio log even after a weight change', () => {
    const contribution = activityLogContribution({
      id: 'c1',
      name: 'Run',
      startedAt: start,
      completedAt: start + 30 * 60 * 1000,
      activity: 'run',
      distanceM: 5000,
      caloriesBurned: 387,
      caloriesSource: 'app_estimate',
      caloriesEstimateWeightKg: 70,
      bodyMassKg: 80,
    });
    expect(contribution).toMatchObject({ kind: 'sport', calories: 350, estimatedSteps: 4500 });
  });

  it('keeps a manual or watch cardio number as supplied even when it equals the estimate', () => {
    const manual = activityLogContribution({
      id: 'c2',
      name: 'Run',
      startedAt: start,
      completedAt: start + 30 * 60 * 1000,
      activity: 'run',
      distanceM: 5000,
      caloriesBurned: 387,
      caloriesSource: 'override',
      bodyMassKg: 70,
    });
    const legacy = activityLogContribution({
      id: 'c3',
      name: 'Run',
      startedAt: start,
      completedAt: start + 30 * 60 * 1000,
      activity: 'run',
      distanceM: 5000,
      caloriesBurned: 387,
      bodyMassKg: 70,
    });
    expect(manual).toMatchObject({ calories: 387 });
    expect(legacy).toMatchObject({ calories: 387 });
  });

  it('uses the sport MET model for a run or walk with effort, even without stored calories', () => {
    const contribution = activityLogContribution({
      id: 'c4',
      name: 'Walk with effort',
      startedAt: start,
      completedAt: start + 30 * 60 * 1000,
      activity: 'walk',
      effort: 'normal',
      distanceM: 5000,
      bodyMassKg: 70,
    });
    expect(contribution).toMatchObject({ kind: 'sport', calories: 92, estimatedSteps: 2850 });
  });
});

describe('buildActivityDay', () => {
  const start = new Date(2026, 11, 10, 10, 0).getTime();
  const walk = activityLogContribution({
    id: 'w1',
    name: 'Walk',
    startedAt: start,
    completedAt: start + 60 * 60 * 1000,
    activity: 'walk',
    effort: 'normal',
    caloriesBurned: 184,
  })!;

  it('takes steps done during a sport out of the day step count', () => {
    const day = buildActivityDay({ contributions: [walk], rawSteps: 10000, countSteps: true });
    expect(day.estimatedStepsDuringActivities).toBe(5700);
    expect(day.countedSteps).toBe(4300);
    expect(day.stepsKcal).toBe(172);
    expect(day.stepsRow).toEqual({ steps: 4300, kcal: 172 });
    expect(day.totalKcal).toBe(356);
    expect(day.hasRecord).toBe(true);
  });

  it('ignores steps when counting steps is off', () => {
    const day = buildActivityDay({ contributions: [walk], rawSteps: 10000, countSteps: false });
    expect(day.countedSteps).toBe(0);
    expect(day.stepsRow).toBeNull();
    expect(day.totalKcal).toBe(184);
    expect(day.hasRecord).toBe(true);
  });

  it('shows no zero rows and keeps failed estimates out', () => {
    const zero = activityLogContribution({
      id: 'z1',
      name: 'Push A',
      startedAt: start,
      completedAt: start + 1000,
      caloriesBurned: 0,
    })!;
    const day = buildActivityDay({ contributions: [zero], rawSteps: 0, countSteps: true });
    expect(day.rows).toEqual([]);
    expect(day.stepsRow).toBeNull();
    expect(day.totalKcal).toBe(0);
    expect(day.hasRecord).toBe(true);
  });
});

describe('computeActivityTarget', () => {
  const sketchToday = buildActivityDay({
    contributions: [
      activityLogContribution({
        id: 'w1',
        name: 'Push A',
        startedAt: new Date(2026, 11, 10, 10, 0).getTime(),
        completedAt: new Date(2026, 11, 10, 11, 0).getTime(),
        caloriesBurned: 310,
      })!,
    ],
    rawSteps: 4750,
    countSteps: true,
  });

  it('adds the sketch example: 2140 + 310 + 190 = 2640 and +125 g of carbs', () => {
    const result = computeActivityTarget({
      base,
      activityLevel: 2,
      today: sketchToday,
      history: historyWithAverage(260, 28),
      minimumCalories: 1500,
      minimumDisabled: false,
    });

    expect(result).toMatchObject({
      idleCalories: 2140,
      averageActivity: 260,
      averageActivityEstimated: false,
      todayActivity: 500,
      totalCalories: 2640,
      protein: 165,
      carbs: 326,
      fats: 75,
      fiber: 30,
      deltaCalories: 240,
      deltaCarbs: 60,
      deltaFromIdleCalories: 500,
      deltaFromIdleCarbs: 125,
      limit: null,
      limitAdjustmentCalories: 0,
    });
    expect(result.rows).toEqual([
      { kind: 'idle', calories: 2140 },
      { kind: 'workout', id: 'w1', name: 'Push A', minutes: 60, calories: 310 },
      { kind: 'steps', steps: 4750, calories: 190 },
    ]);
    const rowsSum = result.rows.reduce(
      (sum, row) => sum + (row.kind === 'limit' ? row.adjustment : row.calories),
      0
    );
    expect(rowsSum).toBe(result.totalCalories);
  });

  it('lowers the target on a rest day with only steps', () => {
    const restDay = buildActivityDay({ contributions: [], rawSteps: 2500, countSteps: true });
    const result = computeActivityTarget({
      base,
      activityLevel: 2,
      today: restDay,
      history: historyWithAverage(260, 28),
      minimumCalories: 1500,
      minimumDisabled: false,
    });

    expect(result).toMatchObject({
      idleCalories: 2140,
      todayActivity: 100,
      totalCalories: 2240,
      carbs: 226,
      deltaFromIdleCalories: 100,
      deltaFromIdleCarbs: 25,
    });
    expect(result.rows).toEqual([
      { kind: 'idle', calories: 2140 },
      { kind: 'steps', steps: 2500, calories: 100 },
    ]);
  });

  it('estimates the average from the profile with under 14 days of records', () => {
    const empty = buildActivityDay({ contributions: [], rawSteps: null, countSteps: true });
    const estimated = computeActivityTarget({
      base,
      activityLevel: 3,
      today: empty,
      history: { dayTotalsKcal: Array.from({ length: 28 }, () => 500), recordedDays: 13 },
      minimumCalories: 1500,
      minimumDisabled: false,
    });

    expect(estimated.averageActivityEstimated).toBe(true);
    expect(estimated.averageActivity).toBe(400);
    expect(estimated.idleCalories).toBe(2000);
    expect(estimated.totalCalories).toBe(2000);
  });

  it('uses the measured 28-day average including empty days once records reach 14 days', () => {
    const empty = buildActivityDay({ contributions: [], rawSteps: null, countSteps: true });
    const result = computeActivityTarget({
      base,
      activityLevel: 5,
      today: empty,
      history: { dayTotalsKcal: [2800, ...Array.from({ length: 27 }, () => 0)], recordedDays: 14 },
      minimumCalories: 1500,
      minimumDisabled: false,
    });

    expect(result.averageActivityEstimated).toBe(false);
    expect(result.averageActivity).toBe(100);
    expect(result.totalCalories).toBe(2300);
  });

  it('never goes below the minimum calories and says so', () => {
    const empty = buildActivityDay({ contributions: [], rawSteps: null, countSteps: true });
    const result = computeActivityTarget({
      base: { totalCalories: 2000, protein: 150, carbs: 200, fats: 62, fiber: 30 },
      activityLevel: 2,
      today: empty,
      history: historyWithAverage(900, 28),
      minimumCalories: 1500,
      minimumDisabled: false,
    });

    expect(result.idleCalories).toBe(1100);
    expect(result.totalCalories).toBe(1500);
    expect(result.limit).toBe('minimumCalories');
    expect(result.limitAdjustmentCalories).toBe(400);
    expect(result.carbs).toBe(75);
    expect(result.rows).toEqual([
      { kind: 'idle', calories: 1100 },
      { kind: 'limit', limit: 'minimumCalories', adjustment: 400 },
    ]);
    expect(
      result.rows.reduce(
        (sum, row) => sum + (row.kind === 'limit' ? row.adjustment : row.calories),
        0
      )
    ).toBe(1500);
  });

  it('never goes below zero carbs even when the minimum is off, and says so', () => {
    const empty = buildActivityDay({ contributions: [], rawSteps: null, countSteps: true });
    const result = computeActivityTarget({
      base: { totalCalories: 2000, protein: 165, carbs: 100, fats: 75, fiber: 30 },
      activityLevel: 2,
      today: empty,
      history: historyWithAverage(900, 28),
      minimumCalories: 1500,
      minimumDisabled: true,
    });

    expect(result.idleCalories).toBe(1100);
    expect(result.totalCalories).toBe(1600);
    expect(result.limit).toBe('zeroCarbs');
    expect(result.carbs).toBe(0);
    expect(result.rows).toEqual([
      { kind: 'idle', calories: 1100 },
      { kind: 'limit', limit: 'zeroCarbs', adjustment: 500 },
    ]);
  });
});

describe('displayActivityEnergyAmounts', () => {
  it('keeps kcal values exact and sums the kJ rows to the kJ total', () => {
    expect(displayActivityEnergyAmounts([2140, 310, 190, 2640], 'kcal')).toEqual([
      2140, 310, 190, 2640,
    ]);
    const kj = displayActivityEnergyAmounts([2140, 310, 190, 2640], 'kj');
    expect(kj[3]).toBe(Math.round(2640 * 4.184));
    expect(kj.slice(0, 3).reduce((sum, value) => sum + value, 0)).toBe(kj[3]);
  });

  it('absorbs rounding drift in the first row so rows equal the total', () => {
    const kj = displayActivityEnergyAmounts([1, 1, 1, 3], 'kj');
    expect(kj).toHaveLength(4);
    expect(kj[3]).toBe(Math.round(3 * 4.184));
    expect(kj.slice(0, 3).reduce((sum, value) => sum + value, 0)).toBe(kj[3]);
  });
});
