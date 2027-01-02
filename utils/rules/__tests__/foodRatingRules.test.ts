import rawJson from '@/data/rules/nutrition.json';
import { nutritionRules, parseNutritionRules } from '@/utils/rules/nutrition';

const mutate = (change: (raw: any) => void) => {
  const raw = structuredClone(rawJson) as any;
  change(raw);
  return raw;
};

describe('food rating rules', () => {
  it('pins the public cut points and unit conversions', () => {
    expect(nutritionRules.foodRating).toEqual({
      drinkFactor: 0.5,
      fat: { lowMax: 3, highAbove: 17.5 },
      saturatedFat: { lowMax: 1.5, highAbove: 5 },
      sugars: { lowMax: 5, highAbove: 22.5 },
      salt: { lowMax: 0.3, highAbove: 1.5 },
      protein: { sourceMinPercent: 12, highMinPercent: 20, kcalPerG: 4 },
      fiber: { sourceMin: 3, highMin: 6 },
      sodiumToSaltFactor: 2.5,
      milligramsPerGram: 1000,
    });
  });

  it('rejects unordered cut points and a drink factor above one', () => {
    expect(() =>
      parseNutritionRules(
        mutate((raw) => {
          raw.foodRating.fat.highAbove = 3;
        })
      )
    ).toThrow();
    expect(() =>
      parseNutritionRules(
        mutate((raw) => {
          raw.foodRating.protein.highMinPercent = 12;
        })
      )
    ).toThrow();
    expect(() =>
      parseNutritionRules(
        mutate((raw) => {
          raw.foodRating.fiber.highMin = 2;
        })
      )
    ).toThrow();
    expect(() =>
      parseNutritionRules(
        mutate((raw) => {
          raw.foodRating.drinkFactor = 1.5;
        })
      )
    ).toThrow();
    expect(() =>
      parseNutritionRules(
        mutate((raw) => {
          raw.foodRating.milligramsPerGram = 100;
        })
      )
    ).toThrow();
  });
});
