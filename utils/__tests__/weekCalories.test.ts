import {
  isWeekendDate,
  maxSelectableWeekendExtra,
  maxWeekendExtraForFloor,
  parseWeekendCalorieEnabledFrom,
  planWeekCalories,
  serializeWeekendCalorieEnabledFrom,
  weekCaloriesRules,
  weekendPlanAppliesOn,
} from '@/utils/weekCalories';

describe('weekCalories', () => {
  it('leaves every day at the base when the extra is off', () => {
    const plan = planWeekCalories({ baseCalories: 2400, minimumCalories: 1500 });

    expect(plan.extraKcal).toBe(0);
    expect(plan.days).toEqual([2400, 2400, 2400, 2400, 2400, 2400, 2400]);
    expect(plan.weekTotalCalories).toBe(16800);
    expect(plan.weekdayCalories).toBe(2400);
    expect(plan.weekendCalories).toBe(2400);
    expect(plan.floorReached).toBe(false);
  });

  it('gives the sketch example with the same weekly total', () => {
    const plan = planWeekCalories({
      baseCalories: 2400,
      extraKcal: 300,
      minimumCalories: 1500,
    });

    expect(plan.extraKcal).toBe(300);
    expect(plan.days).toEqual([2280, 2280, 2280, 2280, 2280, 2700, 2700]);
    expect(plan.weekdayCalories).toBe(2280);
    expect(plan.weekendCalories).toBe(2700);
    expect(plan.weekTotalCalories).toBe(16800);
    expect(plan.weekTotalCalories).toBe(7 * 2400);
    expect(plan.floorReached).toBe(false);
  });

  it('stops at the minimum calories and says the floor was reached', () => {
    expect(maxWeekendExtraForFloor(1600, 1500)).toBe(250);
    expect(maxSelectableWeekendExtra(1600, 1500)).toBe(250);

    const plan = planWeekCalories({
      baseCalories: 1600,
      extraKcal: 300,
      minimumCalories: 1500,
    });

    expect(plan.extraKcal).toBe(250);
    expect(plan.days).toEqual([1500, 1500, 1500, 1500, 1500, 1850, 1850]);
    expect(plan.weekTotalCalories).toBe(7 * 1600);
    expect(plan.floorReached).toBe(true);
    expect(plan.maxExtraKcal).toBe(250);
  });

  it('stops at whole steps before a weekday crosses the minimum', () => {
    expect(maxSelectableWeekendExtra(1650, 1500)).toBe(350);

    const plan = planWeekCalories({
      baseCalories: 1650,
      extraKcal: 400,
      minimumCalories: 1500,
    });

    expect(plan.extraKcal).toBe(350);
    expect(plan.days).toEqual([1510, 1510, 1510, 1510, 1510, 2000, 2000]);
    expect(plan.weekTotalCalories).toBe(7 * 1650);
    expect(plan.floorReached).toBe(true);
  });

  it('cannot move anything when a weekday already sits on the minimum', () => {
    const plan = planWeekCalories({
      baseCalories: 1500,
      extraKcal: 300,
      minimumCalories: 1500,
    });

    expect(plan.maxExtraKcal).toBe(0);
    expect(plan.extraKcal).toBe(0);
    expect(plan.days).toEqual([1500, 1500, 1500, 1500, 1500, 1500, 1500]);
    expect(plan.floorReached).toBe(true);
  });

  it('can use the whole extra when the minimum is disabled', () => {
    const plan = planWeekCalories({
      baseCalories: 1500,
      extraKcal: 300,
      minimumCalories: 0,
    });

    expect(plan.days).toEqual([1380, 1380, 1380, 1380, 1380, 1800, 1800]);
    expect(plan.weekTotalCalories).toBe(7 * 1500);
    expect(plan.floorReached).toBe(false);
  });

  it('absorbs rounding in one day and still adds up to the same week', () => {
    const plan = planWeekCalories({
      baseCalories: 2400,
      extraKcal: 333,
      minimumCalories: 1500,
    });

    expect(plan.days).toEqual([2270, 2266, 2266, 2266, 2266, 2733, 2733]);
    expect(plan.weekTotalCalories).toBe(16800);
    expect(plan.days.slice(1, 5).every((value) => value === plan.days[1])).toBe(true);
    expect(plan.days[0]).not.toBe(plan.days[1]);
  });

  it('keeps whole calorie days for a fractional base', () => {
    const plan = planWeekCalories({
      baseCalories: 2400.5,
      extraKcal: 100,
      minimumCalories: 1500,
    });

    expect(plan.days.every((value) => Number.isInteger(value))).toBe(true);
    expect(plan.weekTotalCalories).toBe(Math.round(2400.5 * 7));
    expect(plan.days.reduce((sum, value) => sum + value, 0)).toBe(Math.round(2400.5 * 7));
  });

  it('takes the rest-day cut and rounding into account with training days', () => {
    const training = { baseCarbs: 250, trainingDays: [0, 2, 4] };

    expect(maxWeekendExtraForFloor(1900, 1500, training)).toBe(430);
    expect(maxSelectableWeekendExtra(1900, 1500, training)).toBe(400);

    const plan = planWeekCalories({
      baseCalories: 1900,
      baseCarbs: 250,
      trainingDays: [0, 2, 4],
      extraKcal: 1000,
      minimumCalories: 1500,
    });

    expect(plan.extraKcal).toBe(400);
    expect(plan.maxExtraKcal).toBe(400);
    expect(plan.floorReached).toBe(true);
    expect(plan.weekTotalCalories).toBe(1900 * 7);
    expect(plan.days).toEqual([2040, 1512, 2040, 1516, 2040, 2076, 2076]);
    expect(Math.min(...plan.days)).toBeGreaterThanOrEqual(1500);
  });

  it('keeps every day above the minimum when only weekend days train', () => {
    const training = { baseCarbs: 250, trainingDays: [5, 6] };

    expect(maxWeekendExtraForFloor(1900, 1500, training)).toBe(700);
    expect(maxSelectableWeekendExtra(1900, 1500, training)).toBe(700);

    const plan = planWeekCalories({
      baseCalories: 1900,
      baseCarbs: 250,
      trainingDays: [5, 6],
      extraKcal: 1000,
      minimumCalories: 1500,
    });

    expect(plan.extraKcal).toBe(700);
    expect(plan.floorReached).toBe(true);
    expect(plan.weekTotalCalories).toBe(1900 * 7);
    expect(plan.days).toEqual([1500, 1500, 1500, 1500, 1500, 2900, 2900]);
  });

  it('allows the whole extra with training days when the minimum is disabled', () => {
    const plan = planWeekCalories({
      baseCalories: 1900,
      baseCarbs: 250,
      trainingDays: [0, 2, 4],
      extraKcal: 1000,
      minimumCalories: 0,
    });

    expect(plan.extraKcal).toBe(1000);
    expect(plan.maxExtraKcal).toBe(1500);
    expect(plan.floorReached).toBe(false);
    expect(plan.weekTotalCalories).toBe(1900 * 7);
    expect(plan.days).toEqual([1800, 1272, 1800, 1276, 1800, 2676, 2676]);
  });

  it('never goes past the rule maximum', () => {
    expect(weekCaloriesRules.maxExtraKcal).toBe(1500);
    expect(maxSelectableWeekendExtra(6000, 1500)).toBe(1500);

    const plan = planWeekCalories({
      baseCalories: 6000,
      extraKcal: 2000,
      minimumCalories: 1500,
    });

    expect(plan.extraKcal).toBe(1500);
    expect(plan.floorReached).toBe(false);
    expect(plan.weekTotalCalories).toBe(7 * 6000);
  });

  it('marks weekend dates Monday-first', () => {
    expect(isWeekendDate(new Date(2027, 0, 1))).toBe(false);
    expect(isWeekendDate(new Date(2027, 0, 2))).toBe(true);
    expect(isWeekendDate(new Date(2027, 0, 3))).toBe(true);
    expect(isWeekendDate(new Date(2027, 0, 4))).toBe(false);
  });

  it('applies from the saved day onward and leaves earlier days alone', () => {
    expect(parseWeekendCalorieEnabledFrom('2027-01-01')).toBe('2027-01-01');
    expect(parseWeekendCalorieEnabledFrom('2027-02-30')).toBe('');
    expect(parseWeekendCalorieEnabledFrom('bad')).toBe('');
    expect(serializeWeekendCalorieEnabledFrom('2027-01-01')).toBe('2027-01-01');

    expect(weekendPlanAppliesOn('', new Date(2026, 11, 31))).toBe(true);
    expect(weekendPlanAppliesOn('bad', new Date(2026, 11, 31))).toBe(true);
    expect(weekendPlanAppliesOn('2027-01-01', new Date(2026, 11, 31))).toBe(false);
    expect(weekendPlanAppliesOn('2027-01-01', new Date(2027, 0, 1))).toBe(true);
    expect(weekendPlanAppliesOn('2027-01-01', new Date(2027, 0, 2))).toBe(true);
  });
});
