import rawRules from '@/data/rules/nutrition.json';
import type { MealType } from '@/database/models/NutritionLog';
import { parseNutritionRules } from '@/utils/rules/nutrition';
import {
  findTogetherSets,
  pickRecentFoods,
  pickUsualAmount,
  rankUsualFoods,
  USUAL_FOOD_RULES,
  type UsualFoodChoice,
  type UsualFoodLog,
  visibleRecentFoods,
} from '@/utils/usualFoods';

const TARGET = new Date(2027, 0, 7, 19, 0);

function at(daysAgo: number, hour = 19, minute = 0): Date {
  const date = new Date(TARGET);
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, minute, 0, 0);
  return date;
}

function log(
  foodId: string,
  options: {
    mealType?: MealType;
    daysAgo?: number;
    hour?: number;
    minute?: number;
    amount?: number;
    portionId?: string;
    id?: string;
    createdAt?: number;
  } = {}
): UsualFoodLog {
  const date = at(options.daysAgo ?? 0, options.hour ?? 19, options.minute ?? 0);
  return {
    id: options.id ?? `${foodId}-${date.getTime()}`,
    foodId,
    date: date.getTime(),
    timezone: null,
    mealType: options.mealType ?? 'dinner',
    amount: options.amount ?? 100,
    portionId: options.portionId ?? null,
    createdAt: options.createdAt ?? date.getTime(),
  };
}

const target = { mealType: 'dinner' as const, date: TARGET };

describe('pickUsualAmount', () => {
  it('picks the most repeated amount over the last one', () => {
    const logs = [
      log('a', { daysAgo: 3, amount: 100 }),
      log('a', { daysAgo: 2, amount: 150 }),
      log('a', { daysAgo: 1, amount: 100 }),
    ];

    expect(pickUsualAmount(logs)).toMatchObject({ amount: 100, occurrences: 2 });
  });

  it('falls back to the last amount when none repeats', () => {
    const logs = [
      log('a', { daysAgo: 3, amount: 80 }),
      log('a', { daysAgo: 2, amount: 90 }),
      log('a', { daysAgo: 1, amount: 120 }),
    ];

    expect(pickUsualAmount(logs)).toMatchObject({ amount: 120, occurrences: 1 });
  });

  it('breaks repeated ties by the most recent log and keeps the portion', () => {
    const logs = [
      log('a', { daysAgo: 4, amount: 100, portionId: 'slice' }),
      log('a', { daysAgo: 3, amount: 150 }),
      log('a', { daysAgo: 2, amount: 100, portionId: 'slice' }),
      log('a', { daysAgo: 1, amount: 150 }),
    ];

    expect(pickUsualAmount(logs)).toMatchObject({
      amount: 150,
      portionId: undefined,
      occurrences: 2,
    });
  });
});

describe('rankUsualFoods', () => {
  it('weights a matching meal above everything else', () => {
    const logs = [
      log('same-meal-extra', { mealType: 'dinner', daysAgo: 7, hour: 19 }),
      log('same-meal-extra', { mealType: 'dinner', daysAgo: 8, hour: 19 }),
      log('other-meal-extra', { mealType: 'dinner', daysAgo: 7, hour: 19 }),
      log('other-meal-extra', { mealType: 'lunch', daysAgo: 8, hour: 19 }),
    ];

    const ranking = rankUsualFoods(logs, target);

    expect(ranking.items.map((item) => item.foodId)).toEqual([
      'same-meal-extra',
      'other-meal-extra',
    ]);
    expect(ranking.items[0].score - ranking.items[1].score).toBeCloseTo(6);
  });

  it('ranks a matching weekday above another day of the same meal and hour', () => {
    const logs = [
      log('thursday', { mealType: 'dinner', daysAgo: 7, hour: 19 }),
      log('monday', { mealType: 'dinner', daysAgo: 4, hour: 19 }),
    ];

    expect(rankUsualFoods(logs, target).items.map((item) => item.foodId)).toEqual([
      'thursday',
      'monday',
    ]);
  });

  it('ranks a similar hour above a distant one', () => {
    const logs = [
      log('near', { mealType: 'dinner', daysAgo: 7, hour: 18, minute: 45 }),
      log('far', { mealType: 'dinner', daysAgo: 7, hour: 3, minute: 0 }),
    ];

    expect(rankUsualFoods(logs, target).items.map((item) => item.foodId)).toEqual(['near', 'far']);
  });

  it('favours a recent day a little over an older one', () => {
    const logs = [
      log('recent', { mealType: 'dinner', daysAgo: 0, hour: 19 }),
      log('older', { mealType: 'dinner', daysAgo: 7, hour: 19 }),
    ];

    const items = rankUsualFoods(logs, target).items;
    expect(items.map((item) => item.foodId)).toEqual(['recent', 'older']);
    expect(items[0].score - items[1].score).toBeLessThan(1);
  });

  it('never suggests an off-meal food as the usual food of the meal', () => {
    const logs = [
      ...Array.from({ length: 10 }, (_, index) =>
        log('lunch-only', { mealType: 'lunch', daysAgo: index, hour: 19 })
      ),
      log('dinner-one', { mealType: 'dinner', daysAgo: 3, hour: 19 }),
    ];

    expect(rankUsualFoods(logs, target).items.map((item) => item.foodId)).toEqual(['dinner-one']);
  });

  it('names the weekday only when it changes which food comes first', () => {
    const deciding = [
      log('weekday', { mealType: 'dinner', daysAgo: 7, hour: 19 }),
      log('other-day', { mealType: 'dinner', daysAgo: 5, hour: 19 }),
    ];
    expect(rankUsualFoods(deciding, target).weekdayDecides).toBe(true);

    const notDeciding = [
      log('a', { mealType: 'dinner', daysAgo: 7, hour: 19 }),
      log('a', { mealType: 'dinner', daysAgo: 14, hour: 19 }),
      log('b', { mealType: 'dinner', daysAgo: 7, hour: 19 }),
    ];
    expect(rankUsualFoods(notDeciding, target).weekdayDecides).toBe(false);
  });

  it('waits until there are enough days of the same meal before drawing the section', () => {
    const twoDays = [
      log('a', { mealType: 'dinner', daysAgo: 0 }),
      log('a', { mealType: 'dinner', daysAgo: 1 }),
      log('a', { mealType: 'lunch', daysAgo: 2 }),
    ];
    const twoDayResult = rankUsualFoods(twoDays, target);
    expect(twoDayResult.historyDays).toBe(2);
    expect(twoDayResult.hasEnoughHistory).toBe(false);

    const threeDays = [...twoDays, log('a', { mealType: 'dinner', daysAgo: 2 })];
    const threeDayResult = rankUsualFoods(threeDays, target);
    expect(threeDayResult.historyDays).toBe(3);
    expect(threeDayResult.hasEnoughHistory).toBe(true);
  });

  it('ignores logs older than the lookback window', () => {
    const old = log('old', { mealType: 'dinner', daysAgo: 100 });
    const current = log('current', { mealType: 'dinner', daysAgo: 1 });

    expect(rankUsualFoods([old, current], target).items.map((item) => item.foodId)).toEqual([
      'current',
    ]);
  });

  it('pins the usual-foods rules and rejects inverted weights', () => {
    expect(USUAL_FOOD_RULES).toMatchObject({
      lookbackDays: 90,
      minHistoryDays: 3,
      mealWeight: 6,
      weekdayWeight: 3,
      hourWeight: 1.5,
      recentWeight: 0.5,
      togetherMinDays: 3,
      togetherMinFoods: 2,
      togetherMaxFoods: 4,
    });
    const mutated = structuredClone(rawRules) as any;
    mutated.usualFoods.weekdayWeight = 10;
    expect(() => parseNutritionRules(mutated)).toThrow();

    const badTogether = structuredClone(rawRules) as any;
    badTogether.usualFoods.togetherMinFoods = 4;
    badTogether.usualFoods.togetherMaxFoods = 2;
    expect(() => parseNutritionRules(badTogether)).toThrow();
  });
});

describe('findTogetherSets', () => {
  it('finds foods logged in the same meal on at least three days', () => {
    const logs = [
      log('a', { daysAgo: 0 }),
      log('b', { daysAgo: 0 }),
      log('a', { daysAgo: 1 }),
      log('b', { daysAgo: 1 }),
      log('a', { daysAgo: 2 }),
      log('b', { daysAgo: 2 }),
    ];

    expect(findTogetherSets(logs, target)).toEqual([
      { foodIds: ['a', 'b'], days: 3, lastDay: expect.any(Number) },
    ]);
  });

  it('counts distinct days, not duplicate logs on one day', () => {
    const logs = [
      log('a', { daysAgo: 0 }),
      log('b', { daysAgo: 0 }),
      log('a', { daysAgo: 0, id: 'dup-a' }),
      log('b', { daysAgo: 0, id: 'dup-b' }),
      log('a', { daysAgo: 1 }),
      log('b', { daysAgo: 1 }),
    ];

    expect(findTogetherSets(logs, target)).toEqual([]);
  });

  it('suppresses a set contained in a larger one shown', () => {
    const logs = [
      ...Array.from({ length: 4 }, (_, index) => [
        log('a', { daysAgo: index }),
        log('b', { daysAgo: index }),
        ...(index < 3 ? [log('c', { daysAgo: index })] : []),
      ]).flat(),
    ];

    expect(findTogetherSets(logs, target).map((set) => set.foodIds)).toEqual([['a', 'b', 'c']]);
  });

  it('keeps separate maximal sets together', () => {
    const logs = [
      ...[0, 1, 2].flatMap((daysAgo) => [
        log('a', { daysAgo }),
        log('b', { daysAgo }),
        log('c', { daysAgo }),
        log('d', { daysAgo }),
      ]),
    ];

    expect(findTogetherSets(logs, target).map((set) => set.foodIds)).toEqual([
      ['a', 'b', 'c', 'd'],
    ]);
  });

  it('only looks at the meal being added to', () => {
    const logs = [0, 1, 2].flatMap((daysAgo) => [
      log('a', { mealType: 'lunch', daysAgo }),
      log('b', { mealType: 'lunch', daysAgo }),
    ]);

    expect(findTogetherSets(logs, target)).toEqual([]);
  });

  it('ignores days outside the lookback window', () => {
    const logs = [88, 89, 90].flatMap((daysAgo) => [log('a', { daysAgo }), log('b', { daysAgo })]);

    expect(findTogetherSets(logs, target)).toEqual([]);
  });
});

function usualChoice(foodId: string, key = `usual:${foodId}`): UsualFoodChoice {
  return {
    key,
    kind: 'food',
    foodId,
    name: foodId,
    amount: 100,
    perServing: false,
    gramWeight: 100,
    calories: 100,
  };
}

describe('visibleRecentFoods', () => {
  it('drops recent foods already shown in usual or together blocks', () => {
    const recent = [
      usualChoice('chicken', 'recent:chicken'),
      usualChoice('rice', 'recent:rice'),
      usualChoice('banana', 'recent:banana'),
    ];
    expect(
      visibleRecentFoods({
        usual: [usualChoice('chicken')],
        together: [
          {
            key: 'together:set:rice|oil',
            kind: 'foods',
            foodIds: ['rice', 'oil'],
            names: ['Rice', 'Oil'],
            entries: [],
            foodCount: 2,
            calories: 300,
          },
        ],
        recent,
      }).map((item) => item.foodId)
    ).toEqual(['banana']);
  });
});

describe('pickRecentFoods', () => {
  it('lists the most recent foods of the meal with their usual amounts', () => {
    const logs = [
      log('older', { daysAgo: 2, amount: 100 }),
      log('newest', { daysAgo: 0, amount: 50 }),
      log('newest', { daysAgo: 1, amount: 120 }),
      log('newest', { daysAgo: 3, amount: 120 }),
      log('other-meal', { mealType: 'lunch', daysAgo: 0 }),
    ];

    const recent = pickRecentFoods(logs, target);

    expect(recent.map((item) => item.foodId)).toEqual(['newest', 'older']);
    expect(recent[0].amount).toMatchObject({ amount: 120, occurrences: 2 });
  });
});
