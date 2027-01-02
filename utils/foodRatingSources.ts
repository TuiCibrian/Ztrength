import type { MicrosData } from '@/database/models/Food';
import type { EditedFoodOverrides } from '@/types/foodEditing';
import type { CnfNutrition, CnfProduct } from '@/utils/cnf/cnfTypes';
import type {
  ExternalFoodProductSource,
  ProductNutritionPer100g,
} from '@/utils/externalFoodProduct';
import { type FoodRatingInput, saltGToSodiumG } from '@/utils/foodRating';
import type { MusclogProduct } from '@/utils/musclogProduct';
import {
  getNutrimentsWithFallback,
  getNutrimentValue,
  type OpenFoodFactsNutritionProduct,
} from '@/utils/openFoodFactsMapper';
import { mapUSDANutritient, type USDAFood } from '@/utils/usdaMapper';

export type StoredRatingNutritionSource = {
  basis?: FoodRatingInput['basis'];
  servingWeightG?: number | null;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  micros?: MicrosData;
  hasProteinGoal?: boolean;
  isDrink?: boolean;
};

export type ExternalRatingNutritionSource = {
  source: ExternalFoodProductSource | null;
  product: unknown;
  nutrition: ProductNutritionPer100g;
  micros?: MicrosData;
  overrides?: EditedFoodOverrides | null;
  hasProteinGoal?: boolean;
};

type Presence = {
  energy: boolean;
  protein: boolean;
  carbs: boolean;
  fat: boolean;
  fiber: boolean;
  saturatedFat: boolean;
  sugars: boolean;
  sodium: boolean;
};

export function ratingInputFromStoredNutrition(
  source: StoredRatingNutritionSource
): FoodRatingInput {
  return {
    energyKcal: source.calories,
    proteinG: source.protein,
    carbsG: source.carbs,
    fatG: source.fat,
    fiberG: source.fiber,
    saturatedFatG: source.micros?.saturatedFat,
    sugarsG: source.micros?.sugar,
    sodiumG: source.micros?.sodium,
    basis: source.basis ?? 'per_100g',
    servingWeightG: source.servingWeightG,
    isDrink: source.isDrink === true,
    hasProteinGoal: source.hasProteinGoal === true,
  };
}

function itemLabelKeys(nutrients: unknown): string[] {
  if (!Array.isArray(nutrients)) {
    return [];
  }

  return nutrients.flatMap((entry) => {
    if (typeof entry !== 'string') {
      return [];
    }

    const withoutLanguage = entry.includes(':') ? entry.slice(entry.indexOf(':') + 1) : entry;
    return [withoutLanguage.toLowerCase()];
  });
}

function isBeverageCategoryToken(token: string): boolean {
  return (
    token === 'beverage' ||
    token === 'beverages' ||
    token === 'drink' ||
    token === 'drinks' ||
    token.startsWith('beverages-') ||
    token.startsWith('beverage-') ||
    token.startsWith('drinks-') ||
    token.startsWith('drink-')
  );
}

function isBeverageText(value: unknown): boolean {
  if (typeof value === 'string') {
    return /\b(beverages?|drinks?|boissons?)\b/i.test(value);
  }

  if (value && typeof value === 'object' && 'description' in value) {
    return isBeverageText((value as { description?: unknown }).description);
  }

  return false;
}

function offValue(product: unknown, key: string): number | undefined {
  if (!product || typeof product !== 'object') {
    return undefined;
  }

  const nutriments = getNutrimentsWithFallback(product as OpenFoodFactsNutritionProduct);
  return nutriments ? getNutrimentValue(nutriments, key) : undefined;
}

function usdaValue(product: unknown, ...keys: string[]): number | undefined {
  const nutrients =
    product && typeof product === 'object'
      ? ((product as USDAFood).foodNutrients as unknown as Parameters<typeof mapUSDANutritient>[0])
      : undefined;

  for (const key of keys) {
    const value = mapUSDANutritient(nutrients, key);
    if (value !== undefined) {
      return value;
    }
  }

  return undefined;
}

function musclogNumber(value: unknown): number | undefined {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }

  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
}

function presenceForProduct(source: ExternalFoodProductSource | null, product: unknown): Presence {
  const empty: Presence = {
    energy: false,
    protein: false,
    carbs: false,
    fat: false,
    fiber: false,
    saturatedFat: false,
    sugars: false,
    sodium: false,
  };

  if (!product || typeof product !== 'object') {
    return empty;
  }

  if (source === 'openfood' || source === 'ai' || source === null) {
    const carbs = offValue(product, 'carbohydrates');
    return {
      energy: offValue(product, 'energy-kcal') !== undefined,
      protein: offValue(product, 'proteins') !== undefined,
      carbs: carbs !== undefined,
      fat: offValue(product, 'fat') !== undefined,
      fiber:
        offValue(product, 'fiber') !== undefined ||
        (offValue(product, 'carbohydrates-total') !== undefined && carbs !== undefined),
      saturatedFat: offValue(product, 'saturated-fat') !== undefined,
      sugars: offValue(product, 'sugars') !== undefined,
      sodium: offValue(product, 'salt') !== undefined || offValue(product, 'sodium') !== undefined,
    };
  }

  if (source === 'usda') {
    return {
      energy: usdaValue(product, '1008', '208', 'ENERC_KCAL') !== undefined,
      protein: usdaValue(product, '1003', '203') !== undefined,
      carbs: usdaValue(product, '1005', '205') !== undefined,
      fat: usdaValue(product, '1004', '204') !== undefined,
      fiber: usdaValue(product, '1079', '291') !== undefined,
      saturatedFat: usdaValue(product, '1258', '606') !== undefined,
      sugars: usdaValue(product, '2000', '269', 'sugars') !== undefined,
      sodium: usdaValue(product, '1093', '307') !== undefined,
    };
  }

  if (source === 'cnf') {
    const nutrition = (product as CnfProduct).nutrition as Partial<CnfNutrition> | undefined;
    const has = (key: keyof CnfNutrition) =>
      typeof nutrition?.[key] === 'number' && Number.isFinite(nutrition[key]);
    return {
      energy: has('calories'),
      protein: has('protein'),
      carbs: has('carbs'),
      fat: has('fat'),
      fiber: has('fiber'),
      saturatedFat: has('saturatedFat'),
      sugars: has('sugar'),
      sodium: has('sodium'),
    };
  }

  if (source === 'musclog') {
    const value = product as MusclogProduct;
    const other = value.other_nutrients ?? {};
    return {
      energy: musclogNumber(value.kcal ?? value.calories) !== undefined,
      protein: musclogNumber(value.protein) !== undefined,
      carbs: musclogNumber(value.carbs) !== undefined,
      fat: musclogNumber(value.fat) !== undefined,
      fiber: musclogNumber(value.fiber) !== undefined,
      saturatedFat: musclogNumber(other.saturated_fat ?? value.saturatedFat) !== undefined,
      sugars: musclogNumber(other.sugar ?? value.sugar) !== undefined,
      sodium: musclogNumber(other.sodium ?? value.sodium) !== undefined,
    };
  }

  return empty;
}

export function isDrinkProduct(
  source: ExternalFoodProductSource | null,
  product: unknown
): boolean {
  if (!product || typeof product !== 'object') {
    return false;
  }

  const record = product as Record<string, unknown>;
  if (source === 'openfood' || source === 'ai' || source === null) {
    if (
      record.is_beverage === 1 ||
      record.is_beverage === '1' ||
      record.is_beverage === true ||
      record.nutrition_score_beverage === 1 ||
      record.nutrition_score_beverage === '1' ||
      record.nutrition_score_beverage === true
    ) {
      return true;
    }

    return itemLabelKeys(record.categories_tags).some(isBeverageCategoryToken);
  }

  if (source === 'usda') {
    const wweia = (
      record.wweiaFoodCategory as { wweiaFoodCategoryDescription?: unknown } | undefined
    )?.wweiaFoodCategoryDescription;
    return (
      isBeverageText(record.foodCategory) ||
      isBeverageText(record.brandedFoodCategory) ||
      isBeverageText(wweia)
    );
  }

  if (source === 'cnf') {
    return isBeverageText(record.groupName);
  }

  return false;
}

function overrideNumber(
  overrides: EditedFoodOverrides | null | undefined,
  key: 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber'
): boolean {
  const value = overrides?.[key];
  return typeof value === 'number' && Number.isFinite(value);
}

function overrideMicro(
  overrides: EditedFoodOverrides | null | undefined,
  key: keyof MicrosData
): boolean {
  const value = overrides?.micros?.[key];
  return typeof value === 'number' && Number.isFinite(value);
}

function finiteNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function microsFromExternalProductSource(
  source: ExternalRatingNutritionSource,
  baseMicros: MicrosData = {}
): MicrosData {
  const input = ratingInputFromExternalProduct(source);
  const micros: MicrosData = Object.fromEntries(
    Object.entries(baseMicros).filter(
      ([key]) => key !== 'saturatedFat' && key !== 'sugar' && key !== 'sodium'
    )
  );
  if (finiteNumber(input.saturatedFatG)) {
    micros.saturatedFat = input.saturatedFatG;
  }

  if (finiteNumber(input.sugarsG)) {
    micros.sugar = input.sugarsG;
  }

  if (finiteNumber(input.sodiumG)) {
    micros.sodium = input.sodiumG;
  } else if (finiteNumber(input.saltG)) {
    micros.sodium = saltGToSodiumG(input.saltG);
  }

  return micros;
}

export function ratingInputFromExternalProduct(
  source: ExternalRatingNutritionSource
): FoodRatingInput {
  const presence = presenceForProduct(source.source, source.product);
  const micros = source.micros;

  const hasEnergy = presence.energy || overrideNumber(source.overrides, 'calories');
  const hasProtein = presence.protein || overrideNumber(source.overrides, 'protein');
  const hasCarbs = presence.carbs || overrideNumber(source.overrides, 'carbs');
  const hasFat = presence.fat || overrideNumber(source.overrides, 'fat');
  const hasFiber = presence.fiber || overrideNumber(source.overrides, 'fiber');
  const hasSaturatedFat = presence.saturatedFat || overrideMicro(source.overrides, 'saturatedFat');
  const hasSugars = presence.sugars || overrideMicro(source.overrides, 'sugar');
  const hasSodium = presence.sodium || overrideMicro(source.overrides, 'sodium');

  let saltG: number | undefined;
  let sodiumG: number | undefined;
  if (source.source === 'openfood' || source.source === 'ai' || source.source === null) {
    const rawSalt = offValue(source.product, 'salt');
    const rawSodium = offValue(source.product, 'sodium');
    if (overrideMicro(source.overrides, 'sodium')) {
      sodiumG = micros?.sodium ?? source.nutrition.sodium;
    } else if (rawSalt !== undefined && rawSodium === undefined) {
      saltG = rawSalt;
    } else if (rawSodium !== undefined) {
      sodiumG = rawSodium;
    } else if (hasSodium) {
      sodiumG = micros?.sodium ?? source.nutrition.sodium;
    }
  } else if (hasSodium) {
    sodiumG = micros?.sodium ?? source.nutrition.sodium;
  }

  return {
    energyKcal: hasEnergy ? source.nutrition.calories : undefined,
    proteinG: hasProtein ? source.nutrition.protein : undefined,
    carbsG: hasCarbs ? source.nutrition.carbs : undefined,
    fatG: hasFat ? source.nutrition.fat : undefined,
    fiberG: hasFiber ? source.nutrition.fiber : undefined,
    saturatedFatG: hasSaturatedFat
      ? (micros?.saturatedFat ?? source.nutrition.saturatedFat)
      : undefined,
    sugarsG: hasSugars ? (micros?.sugar ?? source.nutrition.sugar) : undefined,
    saltG,
    sodiumG,
    basis: 'per_100g',
    isDrink: isDrinkProduct(source.source, source.product),
    hasProteinGoal: source.hasProteinGoal === true,
  };
}
