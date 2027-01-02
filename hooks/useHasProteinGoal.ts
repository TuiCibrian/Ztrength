import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';

export function useHasProteinGoal(visible: boolean): boolean {
  const { value } = useKeyedAsync(
    visible ? true : null,
    async () => {
      try {
        const goal = await NutritionGoalService.getCurrent();
        return Boolean(
          goal &&
          typeof goal.protein === 'number' &&
          Number.isFinite(goal.protein) &&
          goal.protein > 0
        );
      } catch {
        return false;
      }
    },
    false,
    { scope: 'useHasProteinGoal' }
  );

  return value;
}
