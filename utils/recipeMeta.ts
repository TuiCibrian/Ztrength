import { nutritionRules } from '@/utils/rules/nutrition';

export const MEAL_DIFFICULTIES = ['easy', 'medium', 'hard'] as const;

export type MealDifficulty = (typeof MEAL_DIFFICULTIES)[number];

export const recipeRules = nutritionRules.recipe;

export function isMealDifficulty(value: unknown): value is MealDifficulty {
  return typeof value === 'string' && (MEAL_DIFFICULTIES as readonly string[]).includes(value);
}

export function normalizeTotalMinutes(value: number | null | undefined): number | null {
  if (value == null) {
    return null;
  }

  if (
    !Number.isFinite(value) ||
    !Number.isInteger(value) ||
    value < recipeRules.minTotalMinutes ||
    value > recipeRules.maxTotalMinutes
  ) {
    throw new Error('Enter a valid recipe time');
  }

  return value;
}

export function normalizeDifficulty(
  value: MealDifficulty | null | undefined
): MealDifficulty | null {
  if (value == null) {
    return null;
  }

  if (!isMealDifficulty(value)) {
    throw new Error('Choose a valid recipe difficulty');
  }

  return value;
}

export function normalizeStepText(value: string): string {
  const text = value.trim();
  if (!text || text.length > recipeRules.maxStepTextLength) {
    throw new Error('Enter a valid step');
  }

  return text;
}

export function normalizeStepTimerSeconds(value: number | null | undefined): number | null {
  if (value == null) {
    return null;
  }

  if (
    !Number.isFinite(value) ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > recipeRules.maxTimerSeconds
  ) {
    throw new Error('Enter a valid step timer');
  }

  return value;
}
