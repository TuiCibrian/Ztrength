import { useMemo } from 'react';

import type NutritionGoal from '@/database/models/NutritionGoal';
import {
  NutritionTargetService,
  type ResolvedNutritionTargets,
} from '@/database/services/NutritionTargetService';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';

type ResolveRequest = {
  goal: NutritionGoal;
  asOfDayMs: number | null;
  version: number;
  forTrainingDay: boolean;
};

export function useResolvedNutritionTargets(
  goal: NutritionGoal | null,
  asOfDayMs: number | null,
  version: number,
  forTrainingDay = false
): ResolvedNutritionTargets | null {
  const request = useMemo<ResolveRequest | null>(
    () => (goal ? { goal, asOfDayMs, version, forTrainingDay } : null),
    [goal, asOfDayMs, version, forTrainingDay]
  );

  const { value, previous, isLoading } = useKeyedAsync<
    ResolveRequest,
    ResolvedNutritionTargets | null
  >(
    request,
    ({ goal: requestedGoal, asOfDayMs: dayMs, forTrainingDay: isDayTarget }) => {
      const day = dayMs === null ? new Date() : new Date(dayMs);
      return isDayTarget
        ? NutritionTargetService.resolveForDay(requestedGoal, day)
        : NutritionTargetService.resolve(requestedGoal, day);
    },
    null,
    { scope: 'useResolvedNutritionTargets' }
  );

  if (!goal) {
    return null;
  }

  return isLoading ? previous : value;
}
