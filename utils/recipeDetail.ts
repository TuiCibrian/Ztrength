import type { VolumeUnit } from '@/utils/foodVolume';
import { recipeRules } from '@/utils/recipeMeta';

export const MAX_VIEW_SERVINGS = recipeRules.maxViewServings;

export type RecipeFoodIngredientNode = {
  kind: 'food';
  key: string;
  name: string;
  grams: number;
  enteredUnit?: VolumeUnit;
  enteredAmount?: number;
  isDeleted: boolean;
};

export type RecipeSubrecipeIngredientNode = {
  kind: 'subrecipe';
  key: string;
  name: string;
  grams: number;
  referenceGrams: number;
  subrecipeMealId: string;
  isDeleted: boolean;
  children: RecipeIngredientNode[];
};

export type RecipeIngredientNode = RecipeFoodIngredientNode | RecipeSubrecipeIngredientNode;

export function recipeBaseServings(recipe: { recipeServingsCount?: number | null }): number {
  const count = recipe.recipeServingsCount;
  if (typeof count !== 'number' || !Number.isFinite(count) || count < 1) {
    return 1;
  }

  return Math.round(count);
}

export function recipeScale(baseServings: number, viewServings: number): number {
  if (!Number.isFinite(baseServings) || baseServings <= 0) {
    return 0;
  }

  if (!Number.isFinite(viewServings) || viewServings <= 0) {
    return 0;
  }

  return viewServings / baseServings;
}

export function scaledRecipeAmount(amount: number, scale: number): number {
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(scale) || scale <= 0) {
    return 0;
  }

  return amount * scale;
}

export function recipeKcalPerServing(totalCalories: number, servings: number): number {
  if (!Number.isFinite(totalCalories) || totalCalories <= 0) {
    return 0;
  }

  if (!Number.isFinite(servings) || servings <= 0) {
    return 0;
  }

  return totalCalories / servings;
}

export function adjustRecipeServings(current: number, delta: number): number {
  const base = Number.isFinite(current) ? Math.round(current) : 1;
  const next = base + delta;

  return Math.min(MAX_VIEW_SERVINGS, Math.max(1, next));
}

export function ingredientRowHasDivider(isLast: boolean, hasNestedChildren: boolean): boolean {
  return !isLast || hasNestedChildren;
}

const MATCH_STOPWORDS = new Set([
  'a',
  'al',
  'an',
  'and',
  'au',
  'aux',
  'avec',
  'con',
  'da',
  'das',
  'de',
  'del',
  'della',
  'delle',
  'der',
  'des',
  'di',
  'do',
  'dos',
  'du',
  'e',
  'ein',
  'eine',
  'einem',
  'einen',
  'el',
  'en',
  'et',
  'for',
  'from',
  'fur',
  'für',
  'gli',
  'het',
  'i',
  'il',
  'in',
  'la',
  'las',
  'le',
  'les',
  'lo',
  'los',
  'met',
  'mit',
  'of',
  'og',
  'on',
  'per',
  'pour',
  'the',
  'to',
  'un',
  'una',
  'unas',
  'unos',
  'van',
  'von',
  'with',
]);

export function normalizeRecipeMatchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase();
}

export function recipeMatchWords(value: string): string[] {
  return normalizeRecipeMatchText(value)
    .split(/[^a-z0-9\u00df-\u024f\u0370-\u03ff\u0400-\u04ff\u0530-\u058f]+/)
    .filter(Boolean);
}

export function stepMatchedIngredients<T extends { name: string }>(
  stepText: string,
  ingredients: readonly T[]
): T[] {
  const stepWords = new Set(recipeMatchWords(stepText));
  if (stepWords.size === 0) {
    return [];
  }

  return ingredients.filter((ingredient) => {
    const nameWords = recipeMatchWords(ingredient.name);
    if (nameWords.length === 0) {
      return false;
    }

    return nameWords.some(
      (word) => word.length >= 3 && !MATCH_STOPWORDS.has(word) && stepWords.has(word)
    );
  });
}
