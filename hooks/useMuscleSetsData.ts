import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';

import { database } from '@/database/database-instance';
import {
  type TrainingStatsDataset,
  TrainingStatsRepository,
} from '@/database/repositories/TrainingStatsRepository';
import { handleError } from '@/utils/handleError';

const RELOAD_DEBOUNCE_MS = 300;

const TABLES = [
  'workout_logs',
  'workout_log_exercises',
  'workout_log_sets',
  'exercises',
  'exercise_muscles',
  'muscles',
  'user_metrics',
  'exercise_user_settings',
  'exercise_goals',
] as const;

const EMPTY_DATA: TrainingStatsDataset = { workouts: [], bodyWeightKg: 0 };

export type UseMuscleSetsDataResult = {
  data: TrainingStatsDataset;
  isLoading: boolean;
  hasError: boolean;
  retry: () => void;
};

export function useMuscleSetsData(enabled = true): UseMuscleSetsDataResult {
  const [data, setData] = useState<TrainingStatsDataset>(EMPTY_DATA);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const requestRef = useRef(0);
  const read = useEffectEvent(async (isNewest: () => boolean) => {
    try {
      const next = await TrainingStatsRepository.loadAll();
      if (isNewest()) {
        setData(next);
        setHasError(false);
      }
    } catch (error) {
      handleError(error, 'useMuscleSetsData', { showSnackbar: false });
      if (isNewest()) {
        setData(EMPTY_DATA);
        setHasError(true);
      }
    } finally {
      if (isNewest()) {
        setIsLoading(false);
      }
    }
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const schedule = (delayMs: number) => {
      if (timer) {
        clearTimeout(timer);
      }

      timer = setTimeout(() => {
        timer = undefined;
        const request = ++requestRef.current;
        void read(() => !cancelled && request === requestRef.current);
      }, delayMs);
    };

    schedule(0);
    const subscription = database
      .withChangesForTables([...TABLES])
      .subscribe(() => schedule(RELOAD_DEBOUNCE_MS));

    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }

      subscription.unsubscribe();
    };
  }, [enabled, attempt]);

  const retry = useCallback(() => {
    setIsLoading(true);
    setHasError(false);
    setAttempt((value) => value + 1);
  }, []);

  if (!enabled) {
    return { data: EMPTY_DATA, isLoading: false, hasError: false, retry };
  }

  return { data, isLoading, hasError, retry };
}
