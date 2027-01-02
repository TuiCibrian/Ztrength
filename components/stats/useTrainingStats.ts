import { useEffect, useEffectEvent, useRef, useState } from 'react';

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
];
const EMPTY: TrainingStatsDataset = { workouts: [], bodyWeightKg: 0 };

export type TrainingStatsQuery = {
  data: TrainingStatsDataset;
  isLoading: boolean;
  failed: boolean;
  retry: () => void;
};

const noop = () => undefined;

export function useTrainingStats(enabled = true): TrainingStatsQuery {
  const [data, setData] = useState<TrainingStatsDataset>(EMPTY);
  const [isLoading, setIsLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const requestRef = useRef(0);
  const read = useEffectEvent(async (isNewest: () => boolean) => {
    try {
      const next = await TrainingStatsRepository.loadAll();
      if (isNewest()) {
        setData(next);
        setFailed(false);
      }
    } catch (error) {
      handleError(error, 'useTrainingStats', { showSnackbar: false });
      if (isNewest()) {
        setData(EMPTY);
        setFailed(true);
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
      .withChangesForTables(TABLES)
      .subscribe(() => schedule(RELOAD_DEBOUNCE_MS));

    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }

      subscription.unsubscribe();
    };
  }, [enabled, attempt]);

  if (!enabled) {
    return { data: EMPTY, isLoading: false, failed: false, retry: noop };
  }

  return {
    data,
    isLoading,
    failed,
    retry: () => {
      setIsLoading(true);
      setFailed(false);
      setAttempt((current) => current + 1);
    },
  };
}
