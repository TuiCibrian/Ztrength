import type { MealType } from '@/database/models/NutritionLog';
import { NutritionService } from '@/database/services/NutritionService';
import { useTableQuery } from '@/hooks/useTableQuery';
import { EMPTY_USUAL_FOOD_CHOICES, type UsualFoodChoices } from '@/utils/usualFoods';

const USUAL_FOOD_TABLES = [
  'nutrition_logs',
  'foods',
  'food_portions',
  'meals',
  'meal_foods',
  'meal_subrecipes',
];

export function useUsualFoodChoices(params: {
  mealType: MealType;
  logDate?: Date;
  enabled: boolean;
}): { choices: UsualFoodChoices; isLoading: boolean } {
  const dateKey = params.logDate ? params.logDate.getTime() : '';
  const { data, isLoading } = useTableQuery<UsualFoodChoices>({
    tables: USUAL_FOOD_TABLES,
    load: () =>
      NutritionService.getUsualFoodChoices({
        mealType: params.mealType,
        date: params.logDate,
      }),
    empty: EMPTY_USUAL_FOOD_CHOICES,
    scope: 'useUsualFoodChoices.load',
    key: `${params.mealType}|${dateKey}`,
    enabled: params.enabled,
  });

  return { choices: data, isLoading };
}
