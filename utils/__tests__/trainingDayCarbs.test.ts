import {
  parseTrainingCarbDays,
  planTrainingDayCarbs,
  serializeTrainingCarbDays,
  toggleTrainingCarbDay,
  trainingDayKind,
} from '@/utils/trainingDayCarbs';

const base = { totalCalories: 2200, carbs: 250 };

describe('planTrainingDayCarbs', () => {
  it.each([[[0]], [[0, 3]], [[0, 2, 4]], [[0, 1, 3, 4]], [[0, 1, 2, 3, 4]], [[0, 1, 2, 3, 4, 5]]])(
    'keeps the weekly total for %j',
    (days) => {
      const plan = planTrainingDayCarbs(base, days, 1500)!;
      const week = (key: 'carbs' | 'totalCalories') =>
        plan.training[key] * days.length + plan.rest[key] * (7 - days.length);

      expect(plan.training.carbs).toBeGreaterThan(base.carbs);
      expect(plan.rest.carbs).toBeLessThan(base.carbs);
      expect(Math.abs(week('carbs') - base.carbs * 7)).toBeLessThanOrEqual(days.length / 2);
      expect(Math.abs(week('totalCalories') - base.totalCalories * 7)).toBeLessThanOrEqual(
        days.length * 2
      );
      expect(plan.training.carbs).toBeLessThanOrEqual(base.carbs * 1.3 + 0.5);
      expect(plan.rest.carbs).toBeGreaterThanOrEqual(base.carbs * 0.75);
    }
  );

  it('pins a three-day week', () => {
    expect(planTrainingDayCarbs(base, [0, 2, 4], 1500)).toEqual({
      training: { carbs: 325, totalCalories: 2500 },
      rest: { carbs: 194, totalCalories: 1976 },
    });
  });

  it('never takes a rest day below the calorie minimum', () => {
    const plan = planTrainingDayCarbs({ totalCalories: 1600, carbs: 200 }, [0, 2, 4], 1500)!;

    expect(plan.rest.totalCalories).toBe(1500);
    expect(plan.training.carbs).toBe(233);
  });

  it.each([
    ['no training days', base, [], 1500],
    ['every day is a training day', base, [0, 1, 2, 3, 4, 5, 6], 1500],
    ['the goal is already at the minimum', { totalCalories: 1500, carbs: 200 }, [0], 1500],
    ['the goal is below the minimum', { totalCalories: 1300, carbs: 200 }, [0], 1500],
    ['there are no carbs to move', { totalCalories: 2200, carbs: 0 }, [0], 1500],
  ])('changes nothing when %s', (_reason, targets, days, minimum) => {
    expect(planTrainingDayCarbs(targets, days, minimum)).toBeNull();
  });
});

describe('training carb days', () => {
  it('drops anything that is not a weekday and keeps the days in order', () => {
    expect(parseTrainingCarbDays('4,0,x,7,-1,1.5,,4')).toEqual([0, 4]);
    expect(parseTrainingCarbDays('')).toEqual([]);
    expect(serializeTrainingCarbDays([4, 0, 4])).toBe('0,4');
  });

  it('toggles one day', () => {
    expect(toggleTrainingCarbDay([0, 4], 2)).toEqual([0, 2, 4]);
    expect(toggleTrainingCarbDay([0, 2, 4], 2)).toEqual([0, 4]);
  });

  it('counts the week from Monday', () => {
    expect(trainingDayKind(new Date(2026, 11, 21, 23, 30), [0])).toBe('training');
    expect(trainingDayKind(new Date(2026, 11, 27), [6])).toBe('training');
    expect(trainingDayKind(new Date(2026, 11, 22), [0])).toBe('rest');
  });
});
