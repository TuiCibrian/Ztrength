import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { RECIPE_TIMERS_STORAGE_KEY } from '@/constants/misc';
import { useClock } from '@/hooks/useClock';
import { useSettings } from '@/hooks/useSettings';
import {
  cancelRecipeTimerNotification,
  scheduleRecipeTimerNotification,
} from '@/services/RecipeTimerNotificationService';
import {
  addOrReplaceRecipeTimer,
  createRecipeTimer,
  isRecipeTimerFinished,
  isRecipeTimerRunning,
  parseRecipeTimers,
  pruneRecipeTimers,
  RECIPE_TIMER_FINISHED_TTL_MS,
  type RecipeTimer,
  removeRecipeTimer,
  serializeRecipeTimers,
} from '@/utils/recipeTimers';
import { playRestBeat } from '@/utils/restTimerHaptics';

export { RECIPE_TIMERS_STORAGE_KEY };

async function readStoredTimers(): Promise<RecipeTimer[]> {
  try {
    return parseRecipeTimers(await AsyncStorage.getItem(RECIPE_TIMERS_STORAGE_KEY));
  } catch {
    return [];
  }
}

function writeStoredTimers(timers: readonly RecipeTimer[]): Promise<void> {
  return AsyncStorage.setItem(RECIPE_TIMERS_STORAGE_KEY, serializeRecipeTimers(timers)).catch(
    () => undefined
  );
}

export function useRecipeTimers({
  mealId,
  recipeName,
  servings,
  notificationsAvailable = true,
  onNotificationAttempt,
}: {
  mealId: string;
  recipeName: string;
  servings: number;
  notificationsAvailable?: boolean;
  onNotificationAttempt?: () => void | Promise<unknown>;
}) {
  const { restTimerHaptics, restHapticStrength } = useSettings();
  const [allTimers, setAllTimers] = useState<RecipeTimer[]>([]);
  const [loaded, setLoaded] = useState(false);
  const hapticTimers = useRef<Set<string>>(new Set());
  const wasNotificationsAvailable = useRef(notificationsAvailable);
  const now = useClock(500, allTimers.length > 0);

  useEffect(() => {
    let cancelled = false;
    void readStoredTimers().then((stored) => {
      if (cancelled) {
        return;
      }

      const current = Date.now();
      const active = pruneRecipeTimers(stored, current);
      for (const timer of active) {
        if (isRecipeTimerFinished(timer, current)) {
          hapticTimers.current.add(timer.id);
        }
      }

      if (active.length !== stored.length) {
        void writeStoredTimers(active);
      }

      setAllTimers(active);
      setLoaded(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!loaded) {
      return;
    }

    const newlyFinished = allTimers.filter(
      (timer) =>
        isRecipeTimerFinished(timer, now) &&
        now - timer.endAt <= RECIPE_TIMER_FINISHED_TTL_MS &&
        !hapticTimers.current.has(timer.id)
    );
    if (newlyFinished.length === 0) {
      return;
    }

    for (const timer of newlyFinished) {
      hapticTimers.current.add(timer.id);
    }

    if (restTimerHaptics) {
      void playRestBeat('done', restHapticStrength);
    }
  }, [allTimers, loaded, now, restTimerHaptics, restHapticStrength]);

  const runningTimers = useMemo(
    () =>
      allTimers
        .filter((timer) => timer.mealId === mealId && isRecipeTimerRunning(timer, now))
        .sort((a, b) => a.endAt - b.endAt),
    [allTimers, mealId, now]
  );

  const finishedTimers = useMemo(
    () =>
      allTimers
        .filter(
          (timer) =>
            timer.mealId === mealId &&
            isRecipeTimerFinished(timer, now) &&
            now - timer.endAt <= RECIPE_TIMER_FINISHED_TTL_MS
        )
        .sort((a, b) => a.endAt - b.endAt),
    [allTimers, mealId, now]
  );

  const scheduleNotification = useCallback(
    (timer: RecipeTimer) => {
      const safeServings = Number.isFinite(servings) && servings > 0 ? servings : 1;
      void scheduleRecipeTimerNotification({
        timerId: timer.id,
        endAt: timer.endAt,
        recipeName,
        stepNumber: timer.stepIndex + 1,
        mealId,
        step: timer.stepIndex + 1,
        servings: safeServings,
      })
        .catch(() => undefined)
        .then(() => {
          void onNotificationAttempt?.();
        });
    },
    [mealId, recipeName, servings, onNotificationAttempt]
  );

  useEffect(() => {
    const previous = wasNotificationsAvailable.current;
    wasNotificationsAvailable.current = notificationsAvailable;
    if (previous === notificationsAvailable || !loaded) {
      return;
    }

    const current = Date.now();
    for (const timer of allTimers) {
      if (timer.mealId !== mealId || !isRecipeTimerRunning(timer, current)) {
        continue;
      }

      if (notificationsAvailable) {
        scheduleNotification(timer);
      } else {
        void cancelRecipeTimerNotification(timer.id);
      }
    }
  }, [allTimers, loaded, mealId, notificationsAvailable, scheduleNotification]);

  const startTimer = useCallback(
    (stepIndex: number, durationSeconds: number) => {
      if (!loaded || !mealId || !Number.isFinite(durationSeconds) || durationSeconds <= 0) {
        return;
      }

      const current = Date.now();
      const timer = createRecipeTimer({
        id: randomUUID(),
        mealId,
        stepIndex,
        durationSeconds,
        nowMs: current,
      });
      const replaced = allTimers.find(
        (item) => item.mealId === mealId && item.stepIndex === stepIndex
      );
      if (replaced) {
        void cancelRecipeTimerNotification(replaced.id);
      }

      hapticTimers.current.delete(timer.id);

      const next = addOrReplaceRecipeTimer(pruneRecipeTimers(allTimers, current), timer);
      setAllTimers(next);
      void writeStoredTimers(next);
      scheduleNotification(timer);
    },
    [allTimers, loaded, mealId, scheduleNotification]
  );

  const stopTimer = useCallback(
    (timerId: string) => {
      const target = allTimers.find((timer) => timer.id === timerId);
      if (target) {
        void cancelRecipeTimerNotification(timerId);
      }

      hapticTimers.current.delete(timerId);
      const next = removeRecipeTimer(allTimers, timerId);
      setAllTimers(next);
      void writeStoredTimers(next);
    },
    [allTimers]
  );

  return {
    loaded,
    now,
    runningTimers,
    finishedTimers,
    startTimer,
    stopTimer,
  };
}
