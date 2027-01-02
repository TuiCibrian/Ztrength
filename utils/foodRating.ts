import { nutritionRules } from '@/utils/rules/nutrition';

export type FoodRatingLevel = 'low' | 'medium' | 'high';
export type FoodRatingWatchNutrient = 'fat' | 'saturatedFat' | 'sugars' | 'salt';
export type FoodRatingNutrient = 'protein' | 'fiber' | FoodRatingWatchNutrient;
export type FoodRatingMissing = 'energy' | 'protein' | 'saturatedFat' | 'sugars' | 'salt';
export type FoodRatingBasis = 'per_100g' | 'per_serving';
export type FoodRatingVerdict = 'good' | 'moderation' | 'watch';

export type FoodRatingInput = {
  energyKcal?: number | null;
  proteinG?: number | null;
  carbsG?: number | null;
  fatG?: number | null;
  saturatedFatG?: number | null;
  sugarsG?: number | null;
  fiberG?: number | null;
  saltG?: number | null;
  sodiumG?: number | null;
  sodiumMg?: number | null;
  basis?: FoodRatingBasis;
  servingWeightG?: number | null;
  isDrink?: boolean;
  hasProteinGoal?: boolean;
};

export type FoodRatingItem = {
  nutrient: FoodRatingNutrient;
  level: FoodRatingLevel;
  grams: number;
  percentOfEnergy?: number;
};

export type FoodRatingFigures = {
  energyKcal?: number;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  saturatedFatG?: number;
  sugarsG?: number;
  saltG?: number;
  fiberG?: number;
};

export type FoodRatingReason =
  | { kind: 'proteinGoal' }
  | { kind: 'highIn'; nutrient: FoodRatingNutrient }
  | { kind: 'lowInWatch' }
  | { kind: 'noHigh' };

export type FoodRatingResult =
  | {
      status: 'rated';
      verdict: FoodRatingVerdict;
      reason: FoodRatingReason;
      inFavour: FoodRatingItem[];
      toWatch: FoodRatingItem[];
      figures: FoodRatingFigures;
    }
  | {
      status: 'missing';
      missing: FoodRatingMissing[];
      inFavour: FoodRatingItem[];
      toWatch: FoodRatingItem[];
      figures: FoodRatingFigures;
    }
  | { status: 'notRatable' };

const REQUIRED_NUTRIENTS: readonly FoodRatingMissing[] = [
  'energy',
  'protein',
  'saturatedFat',
  'sugars',
  'salt',
];

const REQUIRED_WATCH_NUTRIENTS: readonly FoodRatingWatchNutrient[] = [
  'saturatedFat',
  'sugars',
  'salt',
];

const WATCH_PRIORITY: readonly FoodRatingWatchNutrient[] = [
  'saturatedFat',
  'sugars',
  'salt',
  'fat',
];

const NUTRIENT_ORDER: readonly FoodRatingNutrient[] = [
  'protein',
  'fiber',
  'fat',
  'saturatedFat',
  'sugars',
  'salt',
];

type CutPoints = { lowMax: number; highAbove: number };

function validAmount(value: number | null | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
}

function scaleAmount(value: number | undefined, factor: number): number | undefined {
  return value === undefined ? undefined : value * factor;
}

function classifyCutPoints(value: number, points: CutPoints, factor: number): FoodRatingLevel {
  if (value <= points.lowMax * factor) {
    return 'low';
  }

  if (value > points.highAbove * factor) {
    return 'high';
  }

  return 'medium';
}

function classifyProtein(percentOfEnergy: number): FoodRatingLevel {
  const rules = nutritionRules.foodRating.protein;
  if (percentOfEnergy >= rules.highMinPercent) {
    return 'high';
  }

  if (percentOfEnergy >= rules.sourceMinPercent) {
    return 'medium';
  }

  return 'low';
}

function classifyFiber(grams: number): FoodRatingLevel {
  const rules = nutritionRules.foodRating.fiber;
  if (grams >= rules.highMin) {
    return 'high';
  }

  if (grams >= rules.sourceMin) {
    return 'medium';
  }

  return 'low';
}

export function sodiumGToSaltG(sodiumG: number): number {
  return sodiumG * nutritionRules.foodRating.sodiumToSaltFactor;
}

export function saltGToSodiumG(saltG: number): number {
  return saltG / nutritionRules.foodRating.sodiumToSaltFactor;
}

function resolveSalt(
  salt: number | undefined,
  sodium: number | undefined,
  sodiumMg: number | undefined
): number | undefined {
  if (salt !== undefined) {
    return salt;
  }

  const rules = nutritionRules.foodRating;
  if (sodium !== undefined) {
    return sodiumGToSaltG(sodium);
  }

  if (sodiumMg !== undefined) {
    return sodiumGToSaltG(sodiumMg / rules.milligramsPerGram);
  }

  return undefined;
}

function pushFavour(items: FoodRatingItem[], item: FoodRatingItem): void {
  if (item.level !== 'low') {
    items.push(item);
  }
}

export function rateFood(input: FoodRatingInput): FoodRatingResult {
  let factor = 1;
  if ((input.basis ?? 'per_100g') === 'per_serving') {
    const weight = validAmount(input.servingWeightG);
    if (weight === undefined || weight <= 0) {
      return { status: 'notRatable' };
    }

    factor = 100 / weight;
  }

  const energy = scaleAmount(validAmount(input.energyKcal), factor);
  const protein = scaleAmount(validAmount(input.proteinG), factor);
  const carbs = scaleAmount(validAmount(input.carbsG), factor);
  const fat = scaleAmount(validAmount(input.fatG), factor);
  const saturatedFat = scaleAmount(validAmount(input.saturatedFatG), factor);
  const sugars = scaleAmount(validAmount(input.sugarsG), factor);
  const fiber = scaleAmount(validAmount(input.fiberG), factor);
  const salt = scaleAmount(
    resolveSalt(validAmount(input.saltG), validAmount(input.sodiumG), validAmount(input.sodiumMg)),
    factor
  );

  const figures: FoodRatingFigures = {
    ...(energy !== undefined ? { energyKcal: energy } : {}),
    ...(protein !== undefined ? { proteinG: protein } : {}),
    ...(carbs !== undefined ? { carbsG: carbs } : {}),
    ...(fat !== undefined ? { fatG: fat } : {}),
    ...(saturatedFat !== undefined ? { saturatedFatG: saturatedFat } : {}),
    ...(sugars !== undefined ? { sugarsG: sugars } : {}),
    ...(salt !== undefined ? { saltG: salt } : {}),
    ...(fiber !== undefined ? { fiberG: fiber } : {}),
  };

  const missing = REQUIRED_NUTRIENTS.filter((nutrient) => {
    const amounts: Record<FoodRatingMissing, number | undefined> = {
      energy,
      protein,
      saturatedFat,
      sugars,
      salt,
    };
    return amounts[nutrient] === undefined;
  });

  const drinkFactor = input.isDrink === true ? nutritionRules.foodRating.drinkFactor : 1;
  const rules = nutritionRules.foodRating;
  const inFavour: FoodRatingItem[] = [];
  const toWatch: FoodRatingItem[] = [];

  let proteinLevel: FoodRatingLevel | undefined;
  let proteinPercent: number | undefined;
  if (protein !== undefined && energy !== undefined) {
    proteinPercent = energy > 0 ? (protein * rules.protein.kcalPerG * 100) / energy : 0;
    proteinLevel = classifyProtein(proteinPercent);
    pushFavour(inFavour, {
      nutrient: 'protein',
      level: proteinLevel,
      grams: protein,
      percentOfEnergy: proteinPercent,
    });
  }

  let fiberLevel: FoodRatingLevel | undefined;
  if (fiber !== undefined) {
    fiberLevel = classifyFiber(fiber);
    pushFavour(inFavour, {
      nutrient: 'fiber',
      level: fiberLevel,
      grams: fiber,
    });
  }

  const watchAmounts: Record<FoodRatingWatchNutrient, number | undefined> = {
    fat,
    saturatedFat,
    sugars,
    salt,
  };
  const watchLevels: Partial<Record<FoodRatingWatchNutrient, FoodRatingLevel>> = {};
  for (const nutrient of WATCH_PRIORITY) {
    const amount = watchAmounts[nutrient];
    if (amount === undefined) {
      continue;
    }

    const level = classifyCutPoints(amount, rules[nutrient], drinkFactor);
    watchLevels[nutrient] = level;
    const item: FoodRatingItem = { nutrient, level, grams: amount };
    if (level === 'low') {
      inFavour.push(item);
    } else {
      toWatch.push(item);
    }
  }

  inFavour.sort(
    (left, right) => NUTRIENT_ORDER.indexOf(left.nutrient) - NUTRIENT_ORDER.indexOf(right.nutrient)
  );

  if (missing.length > 0) {
    return { status: 'missing', missing, inFavour, toWatch, figures };
  }

  const highWatch = WATCH_PRIORITY.find((nutrient) => watchLevels[nutrient] === 'high');
  if (highWatch) {
    return {
      status: 'rated',
      verdict: 'watch',
      reason: { kind: 'highIn', nutrient: highWatch },
      inFavour,
      toWatch,
      figures,
    };
  }

  const allRequiredWatchLow = REQUIRED_WATCH_NUTRIENTS.every(
    (nutrient) => watchLevels[nutrient] === 'low'
  );
  const mediumRequiredWatch = REQUIRED_WATCH_NUTRIENTS.filter(
    (nutrient) => watchLevels[nutrient] === 'medium'
  ).length;
  const hasFavour = proteinLevel === 'high' || fiberLevel === 'high' || allRequiredWatchLow;

  if (mediumRequiredWatch <= 1 && hasFavour) {
    let reason: FoodRatingReason;
    if (proteinLevel === 'high') {
      reason =
        input.hasProteinGoal === true
          ? { kind: 'proteinGoal' }
          : { kind: 'highIn', nutrient: 'protein' };
    } else if (fiberLevel === 'high') {
      reason = { kind: 'highIn', nutrient: 'fiber' };
    } else {
      reason = { kind: 'lowInWatch' };
    }

    return {
      status: 'rated',
      verdict: 'good',
      reason,
      inFavour,
      toWatch,
      figures,
    };
  }

  return {
    status: 'rated',
    verdict: 'moderation',
    reason: { kind: 'noHigh' },
    inFavour,
    toWatch,
    figures,
  };
}
