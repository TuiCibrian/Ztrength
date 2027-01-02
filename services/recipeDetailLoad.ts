import { database } from '@/database/database-instance';
import type Meal from '@/database/models/Meal';
import { loadRecipeData, resolveRecipeData } from '@/database/services/mealResolution';
import { MealService } from '@/database/services/MealService';
import { parseVolumeUnit } from '@/utils/foodVolume';
import type { RecipeIngredientNode } from '@/utils/recipeDetail';
import type { MealNutrients } from '@/utils/recipeGraph';

export type RecipeDetailStep = {
  id: string;
  text: string;
  timerSeconds: number | null;
};

export type RecipeDetailData = {
  meal: Meal;
  steps: RecipeDetailStep[];
  ingredients: RecipeIngredientNode[];
  nutrients: MealNutrients;
  rawGrams: number;
  referenceGrams: number;
};

export type ResolvedIngredientView = {
  foods: readonly {
    row: {
      id: string;
      enteredUnit?: string | null;
      enteredAmount?: number | null;
    };
    food: { name?: string | null; deletedAt?: number | null } | null;
    referenceGrams: number;
  }[];
  subrecipes: readonly {
    row: { id: string; subrecipeMealId: string; amountG: number };
    meal: { name?: string | null; deletedAt?: number | null } | null;
    isDeleted: boolean;
    referenceGrams: number;
  }[];
};

function collectIngredientNodes(
  mealId: string,
  resolved: ReadonlyMap<string, ResolvedIngredientView>,
  path: ReadonlySet<string>
): RecipeIngredientNode[] {
  if (path.has(mealId)) {
    return [];
  }

  const view = resolved.get(mealId);
  if (!view) {
    return [];
  }

  const nextPath = new Set(path).add(mealId);

  return [
    ...view.foods.map((item): RecipeIngredientNode => ({
      kind: 'food',
      key: `food:${item.row.id}`,
      name: item.food?.name?.trim() ?? '',
      grams: item.referenceGrams,
      enteredUnit: parseVolumeUnit(item.row.enteredUnit),
      enteredAmount:
        typeof item.row.enteredAmount === 'number' && item.row.enteredAmount > 0
          ? item.row.enteredAmount
          : undefined,
      isDeleted: !item.food || Boolean(item.food.deletedAt),
    })),
    ...view.subrecipes.map((item): RecipeIngredientNode => {
      const deleted = item.isDeleted || !item.meal || Boolean(item.meal.deletedAt);

      return {
        kind: 'subrecipe',
        key: `sub:${item.row.id}`,
        name: item.meal?.name?.trim() ?? '',
        grams: item.row.amountG,
        referenceGrams: item.referenceGrams,
        subrecipeMealId: item.row.subrecipeMealId,
        isDeleted: deleted,
        children: deleted
          ? []
          : collectIngredientNodes(item.row.subrecipeMealId, resolved, nextPath),
      };
    }),
  ];
}

export function buildRecipeIngredientNodes(
  rootMealId: string,
  resolved: ReadonlyMap<string, ResolvedIngredientView>
): RecipeIngredientNode[] {
  return collectIngredientNodes(rootMealId, resolved, new Set());
}

export async function loadRecipeDetail(mealId: string): Promise<RecipeDetailData | null> {
  if (!mealId) {
    return null;
  }

  let meal: Meal | null = null;
  try {
    meal = await database.get<Meal>('meals').find(mealId);
  } catch {
    return null;
  }

  if (!meal || meal.deletedAt) {
    return null;
  }

  const [steps, data] = await Promise.all([
    MealService.getMealSteps(mealId),
    loadRecipeData([mealId]),
  ]);
  const ids = [...data.mealsById.keys()];
  const resolved = await resolveRecipeData(data, ids);
  const root = resolved.get(mealId);
  if (!root) {
    return null;
  }

  return {
    meal: root.meal,
    steps: steps.map((step) => ({
      id: step.id,
      text: step.text,
      timerSeconds: step.timerSeconds ?? null,
    })),
    ingredients: buildRecipeIngredientNodes(mealId, resolved),
    nutrients: root.totalNutrients,
    rawGrams: root.rawGrams,
    referenceGrams: root.referenceGrams,
  };
}
