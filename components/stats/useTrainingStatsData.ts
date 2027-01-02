import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';

import { database } from '@/database/database-instance';
import {
  type TrainingStatsDataset,
  TrainingStatsRepository,
} from '@/database/repositories/TrainingStatsRepository';
import { handleError } from '@/utils/handleError';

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

const RELOAD_DEBOUNCE_MS = 400;

export type UseTrainingStatsDataResult = {
  dataset: TrainingStatsDataset | null;
  isLoading: boolean;
  failed: boolean;
  retry: () => void;
};

export function useTrainingStatsData(enabled = true): UseTrainingStatsDataResult {
  const [dataset, setDataset] = useState<TrainingStatsDataset | null>(null);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const requestRef = useRef(0);
  const read = useEffectEvent(async (isNewest: () => boolean) => {
    try {
      const next = await TrainingStatsRepository.loadAll();
      if (isNewest()) {
        setDataset(next);
        setFailed(false);
      }
    } catch (error: unknown) {
      handleError(error, 'useTrainingStatsData', { showSnackbar: false });
      if (isNewest()) {
        setFailed(true);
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
  }, [enabled, revision]);

  const retry = useCallback(() => {
    setFailed(false);
    setRevision((value) => value + 1);
  }, []);

  return {
    dataset,
    isLoading: enabled && dataset === null && !failed,
    failed,
    retry,
  };
}
