import {
  EMPTY_PRODUCT_NUTRITION,
  microsFromNutrition,
  parseProductNutritionPer100g,
} from '@/utils/externalFoodProduct';
import { rateFood, type FoodRatingResult } from '@/utils/foodRating';
import {
  isDrinkProduct,
  microsFromExternalProductSource,
  ratingInputFromExternalProduct,
  ratingInputFromStoredNutrition,
} from '@/utils/foodRatingSources';

const completeOffProduct = {
  nutriments: {
    'energy-kcal_100g': 100,
    proteins_100g: 5,
    carbohydrates_100g: 20,
    fat_100g: 3,
    fiber_100g: 2,
    'saturated-fat_100g': 1,
    sugars_100g: 4,
    salt_100g: 1,
  },
};

function valueOfSalt(rating: FoodRatingResult): number | undefined {
  if (rating.status !== 'rated' && rating.status !== 'missing') {
    return undefined;
  }

  return rating.figures.saltG;
}

describe('ratingInputFromStoredNutrition', () => {
  it('keeps absent micros undefined and forwards sodium as sodium', () => {
    const input = ratingInputFromStoredNutrition({
      calories: 61,
      protein: 4,
      carbs: 4.7,
      fat: 3.3,
      fiber: 0,
      micros: { saturatedFat: 2.1, sugar: 4.7, sodium: 0.04 },
      hasProteinGoal: true,
    });

    expect(input.saturatedFatG).toBe(2.1);
    expect(input.sugarsG).toBe(4.7);
    expect(input.sodiumG).toBe(0.04);
    expect(input.hasProteinGoal).toBe(true);

    const sparse = ratingInputFromStoredNutrition({
      calories: 100,
      protein: 5,
      carbs: 10,
      fat: 2,
      fiber: 1,
      micros: { sugar: 3 },
    });
    expect(sparse.saturatedFatG).toBeUndefined();
    expect(sparse.sodiumG).toBeUndefined();
  });

  it('marks a per-serving food without a weight as not ratable', () => {
    const input = ratingInputFromStoredNutrition({
      basis: 'per_serving',
      calories: 100,
      protein: 5,
      carbs: 10,
      fat: 2,
      fiber: 1,
      micros: { saturatedFat: 1, sugar: 3, sodium: 0.1 },
    });

    expect(rateFood(input)).toEqual({ status: 'notRatable' });
  });

  it('keeps explicit stored zeros as zeros and treats absent stored micros as missing', () => {
    const base = { calories: 100, protein: 5, carbs: 10, fat: 2, fiber: 1 };
    const zero = rateFood(
      ratingInputFromStoredNutrition({
        ...base,
        micros: { saturatedFat: 0, sugar: 0, sodium: 0 },
      })
    );
    const missing = rateFood(ratingInputFromStoredNutrition({ ...base, micros: {} }));

    expect(zero.status).toBe('rated');
    if (zero.status === 'rated') {
      expect(zero.figures.saturatedFatG).toBe(0);
      expect(zero.figures.sugarsG).toBe(0);
      expect(zero.figures.saltG).toBe(0);
    }

    expect(missing.status).toBe('missing');
    if (missing.status === 'missing') {
      expect(missing.missing).toEqual(['saturatedFat', 'sugars', 'salt']);
    }
  });
});

describe('ratingInputFromExternalProduct', () => {
  it('keeps missing Open Food Facts fields missing instead of zero', () => {
    const product = {
      nutriments: {
        'energy-kcal_100g': 61,
        proteins_100g: 4,
        fat_100g: 3.3,
      },
    };
    const nutrition = parseProductNutritionPer100g('openfood', product);
    const input = ratingInputFromExternalProduct({
      source: 'openfood',
      product,
      nutrition,
      micros: microsFromNutrition(nutrition),
    });

    expect(input.energyKcal).toBe(61);
    expect(input.proteinG).toBe(4);
    expect(input.carbsG).toBeUndefined();
    expect(input.saturatedFatG).toBeUndefined();
    expect(input.sugarsG).toBeUndefined();
    expect(input.sodiumG).toBeUndefined();

    const rating = rateFood(input);
    expect(rating.status).toBe('missing');
    if (rating.status === 'missing') {
      expect(rating.missing).toEqual(['saturatedFat', 'sugars', 'salt']);
    }
  });

  it('treats an Open Food Facts v3 product missing nutrients as missing and not zero', () => {
    const product = {
      nutrition: {
        aggregated_set: {
          'energy-kcal': { value: 100 },
          proteins: { value: 5 },
          carbohydrates: { value: 10 },
          fat: { value: 3 },
        },
      },
    };
    const nutrition = parseProductNutritionPer100g('openfood', product as never);
    const input = ratingInputFromExternalProduct({
      source: 'openfood',
      product,
      nutrition,
      micros: microsFromNutrition(nutrition),
    });

    expect(input.saturatedFatG).toBeUndefined();
    expect(input.sugarsG).toBeUndefined();
    expect(input.sodiumG).toBeUndefined();
    expect(input.saltG).toBeUndefined();

    const rating = rateFood(input);
    expect(rating.status).toBe('missing');
    if (rating.status === 'missing') {
      expect(rating.missing).toEqual(['saturatedFat', 'sugars', 'salt']);
    }
  });

  it('keeps an explicit zero in an Open Food Facts v3 product as zero', () => {
    const product = {
      nutrition: {
        aggregated_set: {
          'energy-kcal': { value: 100 },
          proteins: { value: 5 },
          carbohydrates: { value: 10 },
          fat: { value: 3 },
          'saturated-fat': { value: 0 },
          sugars: { value: 0 },
          sodium: { value: 0 },
        },
      },
    };
    const nutrition = parseProductNutritionPer100g('openfood', product as never);
    const input = ratingInputFromExternalProduct({
      source: 'openfood',
      product,
      nutrition,
      micros: microsFromNutrition(nutrition),
    });

    expect(input.saturatedFatG).toBe(0);
    expect(input.sugarsG).toBe(0);
    expect(input.sodiumG).toBe(0);

    const rating = rateFood(input);
    expect(rating.status).toBe('rated');
    if (rating.status === 'rated') {
      expect(rating.figures.saturatedFatG).toBe(0);
      expect(rating.figures.sugarsG).toBe(0);
      expect(rating.figures.saltG).toBe(0);
    }
  });

  it('saves only the micros the external product actually gives and keeps explicit zeros', () => {
    const missing = {
      nutrition: {
        aggregated_set: {
          'energy-kcal': { value: 100 },
          proteins: { value: 5 },
          carbohydrates: { value: 10 },
          fat: { value: 3 },
        },
      },
    };
    const missingNutrition = parseProductNutritionPer100g('openfood', missing as never);
    const missingMicros = microsFromExternalProductSource(
      {
        source: 'openfood',
        product: missing,
        nutrition: missingNutrition,
        micros: { sugar: 0, saturatedFat: 0, sodium: 0, potassium: 0.4 },
      },
      { sugar: 0, saturatedFat: 0, sodium: 0, potassium: 0.4 }
    );
    expect(missingMicros).toEqual({ potassium: 0.4 });

    const explicit = {
      nutriments: {
        'energy-kcal_100g': 100,
        proteins_100g: 5,
        carbohydrates_100g: 10,
        fat_100g: 3,
        'saturated-fat_100g': 0,
        sugars_100g: 0,
        salt_100g: 1,
      },
    };
    const explicitNutrition = parseProductNutritionPer100g('openfood', explicit);
    const explicitMicros = microsFromExternalProductSource(
      {
        source: 'openfood',
        product: explicit,
        nutrition: explicitNutrition,
        micros: microsFromNutrition(explicitNutrition),
      },
      microsFromNutrition(explicitNutrition)
    );
    expect(explicitMicros.saturatedFat).toBe(0);
    expect(explicitMicros.sugar).toBe(0);
    expect(explicitMicros.sodium).toBeCloseTo(0.4, 10);
  });

  it('keeps Open Food Facts salt as salt and converts sodium with 2.5', () => {
    const saltOnly = parseProductNutritionPer100g('openfood', completeOffProduct);
    const saltInput = ratingInputFromExternalProduct({
      source: 'openfood',
      product: completeOffProduct,
      nutrition: saltOnly,
      micros: microsFromNutrition(saltOnly),
    });
    const saltRating = rateFood(saltInput);

    expect(saltInput.saltG).toBeCloseTo(1, 10);
    expect(saltInput.sodiumG).toBeUndefined();
    expect(saltRating.status).toBe('rated');
    if (saltRating.status === 'rated') {
      expect(saltRating.figures.saltG).toBeCloseTo(1, 10);
    }

    const sodiumProduct = {
      nutriments: {
        ...completeOffProduct.nutriments,
        salt_100g: undefined,
        sodium_100g: 0.4,
      },
    };
    const sodiumOnly = parseProductNutritionPer100g('openfood', sodiumProduct);
    const sodiumInput = ratingInputFromExternalProduct({
      source: 'openfood',
      product: sodiumProduct,
      nutrition: sodiumOnly,
      micros: microsFromNutrition(sodiumOnly),
    });
    const rating = rateFood(sodiumInput);

    expect(sodiumInput.saltG).toBeUndefined();
    expect(sodiumInput.sodiumG).toBeCloseTo(0.4, 10);
    expect(rating.status).toBe('rated');
    if (rating.status === 'rated') {
      expect(rating.figures.saltG).toBeCloseTo(1, 10);
      expect(rating.toWatch).toEqual([
        { nutrient: 'salt', level: 'medium', grams: expect.closeTo(1, 10) },
      ]);
    }
  });

  it('converts USDA sodium from milligrams to grams before making salt', () => {
    const product = {
      foodNutrients: [
        { nutrientNumber: '1008', value: 100 },
        { nutrientNumber: '1003', value: 5 },
        { nutrientNumber: '1258', value: 1 },
        { nutrientNumber: '2000', value: 2 },
        { nutrientNumber: '1093', value: 400 },
      ],
    };
    const nutrition = parseProductNutritionPer100g('usda', product);
    const input = ratingInputFromExternalProduct({
      source: 'usda',
      product,
      nutrition,
      micros: microsFromNutrition(nutrition),
    });
    const rating = rateFood(input);

    expect(input.sodiumG).toBeCloseTo(0.4, 10);
    expect(valueOfSalt(rating)).toBeCloseTo(1, 10);
  });

  it('detects missing USDA and CNF nutrients from their raw records', () => {
    const usda = {
      foodNutrients: [
        { nutrientNumber: '1008', value: 100 },
        { nutrientNumber: '1003', value: 5 },
      ],
    };
    const usdaNutrition = parseProductNutritionPer100g('usda', usda);
    const usdaRating = rateFood(
      ratingInputFromExternalProduct({
        source: 'usda',
        product: usda,
        nutrition: usdaNutrition,
        micros: microsFromNutrition(usdaNutrition),
      })
    );
    expect(usdaRating.status).toBe('missing');
    if (usdaRating.status === 'missing') {
      expect(usdaRating.missing).toEqual(['saturatedFat', 'sugars', 'salt']);
    }

    const cnf = {
      source: 'cnf' as const,
      foodCode: 1,
      name: 'Juice',
      groupName: 'Beverages',
      comment: '',
      nutrition: { calories: 30, protein: 0, saturatedFat: 0.7, sugar: 3, sodium: 0.1 },
      measures: [],
    };
    const cnfNutrition = parseProductNutritionPer100g('cnf', cnf);
    const cnfInput = ratingInputFromExternalProduct({
      source: 'cnf',
      product: cnf,
      nutrition: cnfNutrition,
      micros: microsFromNutrition(cnfNutrition),
    });
    expect(cnfInput.fatG).toBeUndefined();
    expect(cnfInput.fiberG).toBeUndefined();
    expect(cnfInput.isDrink).toBe(true);

    const missingSugar = {
      ...cnf,
      nutrition: { calories: 30, protein: 1, saturatedFat: 0.1, sodium: 0.05 },
    };
    const missingNutrition = parseProductNutritionPer100g('cnf', missingSugar);
    const missingRating = rateFood(
      ratingInputFromExternalProduct({
        source: 'cnf',
        product: missingSugar,
        nutrition: missingNutrition,
        micros: microsFromNutrition(missingNutrition),
      })
    );
    expect(missingRating.status).toBe('missing');
    if (missingRating.status === 'missing') {
      expect(missingRating.missing).toEqual(['sugars']);
    }
  });

  it('reads Musclog optional fields and keeps absent ones missing', () => {
    const musclog = {
      kcal: 100,
      protein: 5,
      carbs: 10,
      fat: 2,
      sugar: 3,
      saturatedFat: 1,
      sodium: 0.1,
    };
    const nutrition = parseProductNutritionPer100g('musclog', musclog);
    const input = ratingInputFromExternalProduct({
      source: 'musclog',
      product: musclog,
      nutrition,
      micros: microsFromNutrition(nutrition),
    });

    expect(input.fiberG).toBeUndefined();
    expect(input.saturatedFatG).toBe(1);
    expect(input.sugarsG).toBe(3);
    expect(rateFood(input).status).toBe('rated');
  });

  it('lets an edited macro or micro supply a missing value', () => {
    const product = { nutriments: { 'energy-kcal_100g': 100 } };
    const nutrition = { ...EMPTY_PRODUCT_NUTRITION, calories: 100, protein: 6, sugar: 4 };
    const input = ratingInputFromExternalProduct({
      source: 'openfood',
      product,
      nutrition,
      micros: { saturatedFat: 1, sugar: 4, sodium: 0.1 },
      overrides: { protein: 6, micros: { saturatedFat: 1, sugar: 4, sodium: 0.1 } },
    });

    expect(input.proteinG).toBe(6);
    expect(input.sugarsG).toBe(4);
    expect(input.saturatedFatG).toBe(1);
    expect(input.sodiumG).toBe(0.1);
    expect(input.fatG).toBeUndefined();
  });

  it('knows a drink from provider metadata and not from broad category strings', () => {
    expect(isDrinkProduct('openfood', { nutrition_score_beverage: 1 })).toBe(true);
    expect(isDrinkProduct('openfood', { categories_tags: ['en:beverages'] })).toBe(true);
    expect(
      isDrinkProduct('openfood', {
        categories_tags: ['en:plant-based-foods-and-beverages', 'en:breads'],
      })
    ).toBe(false);
    expect(isDrinkProduct('usda', { foodCategory: 'Beverages' })).toBe(true);
    expect(isDrinkProduct('usda', { foodCategory: { description: 'Beverages' } })).toBe(true);
    expect(isDrinkProduct('usda', { brandedFoodCategory: 'Candy' })).toBe(false);
    expect(isDrinkProduct('cnf', { groupName: 'Beverages' })).toBe(true);
    expect(isDrinkProduct('cnf', { groupName: 'Boissons' })).toBe(true);
    expect(isDrinkProduct('cnf', { groupName: 'Dairy and Egg Products' })).toBe(false);
    expect(isDrinkProduct('musclog', { name: 'Soda' })).toBe(false);
  });

  it('halves the rating points for a known drink product', () => {
    const product = {
      ...completeOffProduct,
      nutriments: { ...completeOffProduct.nutriments, sugars_100g: 20 },
      nutrition_score_beverage: 1,
    };
    const nutrition = parseProductNutritionPer100g('openfood', product);
    const input = ratingInputFromExternalProduct({
      source: 'openfood',
      product,
      nutrition,
      micros: microsFromNutrition(nutrition),
    });
    const rating = rateFood(input);

    expect(input.isDrink).toBe(true);
    expect(rating.status).toBe('rated');
    if (rating.status === 'rated') {
      expect(rating.toWatch).toContainEqual({
        nutrient: 'sugars',
        level: 'high',
        grams: 20,
      });
    }
  });
});
