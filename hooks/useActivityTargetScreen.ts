import { Q } from '@nozbe/watermelondb';
import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';

import { database } from '@/database';
import NutritionGoal from '@/database/models/NutritionGoal';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import type {
  ResolvedDayDetails,
  ResolvedNutritionTargets,
} from '@/database/services/NutritionTargetService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import {
  subscribeToActivityTargetInputs,
  subscribeToDynamicTargetInputs,
  subscribeToTargetPeriods,
  subscribeToTrainingDayInputs,
} from '@/hooks/nutritionGoalObservers';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useKeyedState } from '@/hooks/useKeyedState';
import { localCalendarDayDate } from '@/utils/calendarDate';

export type UseActivityTargetScreenResult = {
  goal: NutritionGoal | null;
  base: ResolvedNutritionTargets | null;
  resolved: ResolvedNutritionTargets | null;
  isLoading: boolean;
  failed: boolean;
  retry: () => void;
};

type ResolveRequest = {
  goal: NutritionGoal;
  dayMs: number;
  version: number;
};

export function useActivityTargetScreen(date: Date, visible = true): UseActivityTargetScreenResult {
  const asOfDayMs = localCalendarDayDate(date).getTime();
  const [goal, setGoal] = useState<NutritionGoal | null>(null);
  const [isLoadingGoal, setIsLoadingGoal] = useKeyedState<boolean>(
    () => true,
    [asOfDayMs, visible]
  );
  const [goalFailed, setGoalFailed] = useState(false);
  const [goalRevision, bumpGoalRevision] = useReducer((count: number) => count + 1, 0);
  const [version, bumpVersion] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    let cancelled = false;

    const fetchGoal = () => {
      NutritionGoalService.getGoalForDate(new Date(asOfDayMs))
        .then((fetched) => {
          if (cancelled) {
            return;
          }

          setGoal(fetched);
          setGoalFailed(false);
          setIsLoadingGoal(false);
        })
        .catch(() => {
          if (cancelled) {
            return;
          }

          setGoal(null);
          setGoalFailed(true);
          setIsLoadingGoal(false);
        });
    };

    // eslint-disable-next-line react-you-might-not-need-an-effect/no-external-store-subscription -- the effect fetches the goal and subscribes to the nutrition_goals observable; that is async I/O, not a value derivable in render
    fetchGoal();

    if (!visible) {
      return () => {
        cancelled = true;
      };
    }

    const subscription = database
      .get<NutritionGoal>('nutrition_goals')
      .query(Q.where('deleted_at', Q.eq(null)))
      .observeWithColumns(['target_mode', 'is_dynamic', 'effective_until', 'updated_at'])
      .subscribe({
        next: () => {
          fetchGoal();
          bumpVersion();
        },
        error: () => {
          setGoal(null);
          setGoalFailed(true);
          setIsLoadingGoal(false);
        },
      });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [asOfDayMs, visible, goalRevision, setIsLoadingGoal]);

  const isDynamic = goal?.isDynamic ?? false;

  useEffect(() => {
    if (!visible) {
      return;
    }

    const unsubscribers = [
      subscribeToTargetPeriods(bumpVersion),
      subscribeToTrainingDayInputs(bumpVersion),
      subscribeToActivityTargetInputs(new Date(asOfDayMs), bumpVersion),
      ...(isDynamic ? [subscribeToDynamicTargetInputs(new Date(asOfDayMs), bumpVersion)] : []),
    ];

    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [asOfDayMs, visible, isDynamic]);

  const request = useMemo<ResolveRequest | null>(
    () => (goal ? { goal, dayMs: asOfDayMs, version } : null),
    [goal, asOfDayMs, version]
  );
  const {
    value: details,
    isLoading: isResolving,
    failed: resolveFailed,
    reload,
  } = useKeyedAsync<ResolveRequest, ResolvedDayDetails | null>(
    request,
    ({ goal: requestedGoal, dayMs }) =>
      NutritionTargetService.resolveForDayDetails(requestedGoal, new Date(dayMs)),
    null,
    { scope: 'ActivityTargetScreen.resolve' }
  );

  const retry = useCallback(() => {
    if (goalFailed) {
      setGoalFailed(false);
      setIsLoadingGoal(true);
      bumpGoalRevision();
    }

    void reload();
  }, [goalFailed, reload, setIsLoadingGoal]);

  return useMemo(
    () => ({
      goal,
      base: details?.base ?? null,
      resolved: details?.resolved ?? null,
      isLoading: isLoadingGoal || (goal !== null && isResolving),
      failed: goalFailed || resolveFailed,
      retry,
    }),
    [goal, details, isLoadingGoal, isResolving, goalFailed, resolveFailed, retry]
  );
}
