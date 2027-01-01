import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { SETTINGS } from '@/constants/settingDefinitions';
import type { Units } from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';
import { WorkoutProgressionService } from '@/database/services/WorkoutProgressionService';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import { WorkoutService } from '@/database/services/WorkoutService';
import {
  type SessionSetValues,
  WorkoutSessionService,
} from '@/database/services/WorkoutSessionService';
import { useKeyedState } from '@/hooks/useKeyedState';
import { NotificationService } from '@/services/NotificationService';
import {
  clearActiveWorkoutLogId,
  clearRestTimerEndAt,
  getRestTimerEndAt,
  setRestTimerEndAt,
} from '@/utils/activeWorkoutStorage';
import { confirmHaptic, lightImpactHaptic, selectionHaptic } from '@/utils/feedbackHaptics';
import { handleError } from '@/utils/handleError';
import { resolveRestSeconds } from '@/utils/restTimer';
import { isPerformedWorkoutSet, nextPlannedSetIsDrop } from '@/utils/workoutSetCompletion';

const DRAFT_PERSIST_DEBOUNCE_MS = 400;
const REST_FROZEN_KEY_PREFIX = 'workout_rest_frozen_';

type FrozenRestTimer = {
  remainingSeconds: number;
  totalSeconds: number;
};

function frozenRestStorageKey(logId: string): string {
  return `${REST_FROZEN_KEY_PREFIX}${logId}`;
}

function parseFrozenRestTimer(raw: string | null | undefined): FrozenRestTimer | null {
  if (!raw) {
    return null;
  }

  try {
    const value = JSON.parse(raw) as Partial<FrozenRestTimer>;
    if (
      typeof value.remainingSeconds !== 'number' ||
      !Number.isFinite(value.remainingSeconds) ||
      value.remainingSeconds <= 0 ||
      typeof value.totalSeconds !== 'number' ||
      !Number.isFinite(value.totalSeconds) ||
      value.totalSeconds <= 0
    ) {
      return null;
    }

    const remainingSeconds = Math.round(value.remainingSeconds);
    const totalSeconds = Math.max(remainingSeconds, Math.round(value.totalSeconds));
    return remainingSeconds > 0 ? { remainingSeconds, totalSeconds } : null;
  } catch {
    return null;
  }
}

export type SessionDraft = {
  weight: string;
  reps: string;
  duration?: string;
  distance?: string;
  rir?: string;
  rpe?: string;
  partials?: string;
  weightUnits?: Units;
  weightLocale?: string;
  distanceUnits?: Units;
  distanceLocale?: string;
};

export function useWorkoutSessionController(
  logId: string | undefined,
  sets: EnrichedWorkoutLogSet[],
  options: {
    autoRest: boolean;
    defaultRest: number;
    refresh: () => Promise<void> | void;
    pausedAt?: number | null;
    pausedMs?: number | null;
  }
) {
  const [view, setView] = useState<'inline' | 'guided'>('inline');
  const [drafts, setDrafts] = useState<Record<string, Partial<SessionDraft>>>({});
  // The latest drafts, readable from a handler without going through a state updater: persisting
  // from inside an updater is a side effect React may run twice.
  const draftsRef = useRef(drafts);
  const [pauseState, setPauseState] = useKeyedState<{
    pausedAt: number | null;
    pausedMs: number;
  }>(
    () => ({ pausedAt: options.pausedAt ?? null, pausedMs: options.pausedMs ?? 0 }),
    [logId, options.pausedAt, options.pausedMs]
  );
  const pauseRef = useRef(pauseState);
  useEffect(() => {
    pauseRef.current = pauseState;
  }, [pauseState]);
  const [restEnd, setRestEnd] = useState<number | null>(null);
  const [restFrozen, setRestFrozen] = useState<FrozenRestTimer | null>(null);
  const [restTotal, setRestTotal] = useState(0);
  const [restId, setRestId] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null | undefined>();
  const lock = useRef(false);
  const writeQueue = useRef(Promise.resolve());
  const key = logId ? `workout_drafts_${logId}` : null;
  const frozenRestKey = logId ? frozenRestStorageKey(logId) : null;
  useEffect(() => {
    let live = true;
    Promise.all([
      SettingsService.get(SETTINGS.workoutView),
      logId ? getRestTimerEndAt(logId) : Promise.resolve(null),
      key ? AsyncStorage.getItem(key) : Promise.resolve(null),
      frozenRestKey ? AsyncStorage.getItem(frozenRestKey) : Promise.resolve(null),
    ])
      .then(([value, timer, raw, frozenRaw]) => {
        if (!live) {
          return;
        }

        setView(value);
        setNow(Date.now());
        const frozen = parseFrozenRestTimer(frozenRaw);
        const pausedAt = pauseRef.current.pausedAt;
        if (!frozen && timer && pausedAt != null) {
          const remaining = Math.max(0, Math.ceil((timer - pausedAt) / 1000));
          if (remaining > 0) {
            const snapshot: FrozenRestTimer = {
              remainingSeconds: remaining,
              totalSeconds: remaining,
            };
            setRestFrozen(snapshot);
            setRestEnd(null);
            setRestTotal(remaining);
            if (logId) {
              void AsyncStorage.setItem(
                frozenRestStorageKey(logId),
                JSON.stringify(snapshot)
              ).catch(() => {});
            }

            void clearRestTimerEndAt();
            void NotificationService.cancelRestTimerNotification().catch(() => {});
          } else {
            setRestFrozen(null);
            setRestEnd(null);
            setRestTotal(0);
          }
        } else {
          setRestFrozen(frozen);
          setRestEnd(frozen ? null : timer);
          let total = 0;
          if (frozen) {
            total = frozen.totalSeconds;
          } else if (timer) {
            total = Math.max(0, Math.ceil((timer - Date.now()) / 1000));
          }

          setRestTotal(total);
        }

        let stored: Record<string, Partial<SessionDraft>> = {};
        if (raw) {
          try {
            stored = JSON.parse(raw);
          } catch {
            stored = {};
          }
        }

        draftsRef.current = stored;
        setDrafts(stored);
        setLoadedKey(key);
      })
      .catch((e) => {
        if (!live) {
          return;
        }

        setError(e);
        setLoadedKey(key);
      });
    return () => {
      live = false;
    };
  }, [logId, key, frozenRestKey]);
  useEffect(() => {
    if (restEnd == null) {
      return;
    }

    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current >= restEnd) {
        clearInterval(timer);
      }
    };

    const timer = setInterval(tick, 1000);
    const subscription = AppState.addEventListener('change', tick);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [restEnd]);

  useEffect(() => {
    NotificationService.setRestCueVisible(true);
    return () => NotificationService.setRestCueVisible(false);
  }, []);

  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persist = (next: Record<string, Partial<SessionDraft>>) => {
    if (persistTimer.current) {
      clearTimeout(persistTimer.current);
      persistTimer.current = null;
    }

    if (key) {
      writeQueue.current = writeQueue.current
        .catch(() => {})
        .then(() => AsyncStorage.setItem(key, JSON.stringify(next)));
    }
  };

  const flushPersist = () => {
    if (persistTimer.current) {
      persist(draftsRef.current);
    }
  };

  const flush = useEffectEvent(flushPersist);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        flush();
      }
    });
    return () => {
      subscription.remove();
      flush();
    };
  }, []);
  const commitDrafts = (next: Record<string, Partial<SessionDraft>>) => {
    draftsRef.current = next;
    setDrafts(next);
    persist(next);
  };

  const edit = (id: string, patch: Partial<SessionDraft>) => {
    const next = { ...draftsRef.current, [id]: { ...draftsRef.current[id], ...patch } };
    draftsRef.current = next;
    setDrafts(next);
    if (persistTimer.current) {
      clearTimeout(persistTimer.current);
    }

    persistTimer.current = setTimeout(() => persist(draftsRef.current), DRAFT_PERSIST_DEBOUNCE_MS);
  };

  const changeView = async (value: 'inline' | 'guided') => {
    setView(value);
    try {
      await SettingsService.set(SETTINGS.workoutView, value);
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
    }
  };

  const safely = async (context: string, action: () => Promise<void>) => {
    try {
      await action();
    } catch (e) {
      handleError(e, `workout-session.${context}`, { showSnackbar: false });
    }
  };

  const applyPauseState = (next: { pausedAt: number | null; pausedMs: number }) => {
    pauseRef.current = next;
    setPauseState(next);
  };

  const freezeRestForPause = async () => {
    if (restFrozen || restEnd == null) {
      return;
    }

    const remaining = Math.max(0, Math.ceil((restEnd - Date.now()) / 1000));
    setRestEnd(null);
    if (remaining <= 0) {
      await clearRestTimerEndAt();
      await NotificationService.cancelRestTimerNotification().catch((e) =>
        handleError(e, 'workout-session.freezeRest', { showSnackbar: false })
      );
      return;
    }

    const snapshot: FrozenRestTimer = {
      remainingSeconds: remaining,
      totalSeconds: Math.max(restTotal, remaining),
    };
    setRestFrozen(snapshot);
    setRestTotal(snapshot.totalSeconds);
    if (logId) {
      await AsyncStorage.setItem(frozenRestStorageKey(logId), JSON.stringify(snapshot)).catch((e) =>
        handleError(e, 'workout-session.freezeRest', { showSnackbar: false })
      );
    }

    await clearRestTimerEndAt();
    await NotificationService.cancelRestTimerNotification().catch((e) =>
      handleError(e, 'workout-session.freezeRest', { showSnackbar: false })
    );
  };

  const restoreFrozenRest = async () => {
    if (!restFrozen) {
      return;
    }

    const snapshot = restFrozen;
    setRestFrozen(null);
    if (logId) {
      await AsyncStorage.removeItem(frozenRestStorageKey(logId)).catch((e) =>
        handleError(e, 'workout-session.restoreRest', { showSnackbar: false })
      );
    }

    if (snapshot.remainingSeconds <= 0) {
      setRestEnd(null);
      return;
    }

    const current = Date.now();
    const end = current + snapshot.remainingSeconds * 1000;
    setNow(current);
    setRestEnd(end);
    setRestTotal(snapshot.totalSeconds);
    if (!logId) {
      return;
    }

    try {
      await setRestTimerEndAt(logId, end);
      await NotificationService.scheduleRestTimerNotification(snapshot.remainingSeconds, logId);
    } catch (e) {
      handleError(e, 'workout-session.restoreRest', { showSnackbar: false });
    }
  };

  const resumePaused = async () => {
    if (!logId) {
      return;
    }

    const current = pauseRef.current;
    if (current.pausedAt == null) {
      return;
    }

    const at = Date.now();
    const resumed = await WorkoutService.resumeWorkout(logId, at);
    const pausedMs =
      typeof resumed?.pausedMs === 'number'
        ? resumed.pausedMs
        : current.pausedMs + Math.max(0, at - current.pausedAt);
    applyPauseState({ pausedAt: null, pausedMs });
    await restoreFrozenRest();
  };

  const startRest = (seconds: number) =>
    safely('startRest', async () => {
      if (!logId) {
        return;
      }

      const wasPaused = pauseRef.current.pausedAt != null;
      if (wasPaused) {
        await resumePaused();
      }

      const end = Date.now() + seconds * 1000;
      setNow(Date.now());
      setRestFrozen(null);
      setRestEnd(end);
      setRestTotal(seconds);
      setRestId((id) => id + 1);
      await AsyncStorage.removeItem(frozenRestStorageKey(logId)).catch((e) =>
        handleError(e, 'workout-session.startRest', { showSnackbar: false })
      );
      await setRestTimerEndAt(logId, end);
      await NotificationService.scheduleRestTimerNotification(seconds, logId);
      if (wasPaused) {
        await options.refresh();
      }
    });

  const adjustRest = (deltaSeconds: number) =>
    safely('adjustRest', async () => {
      if (!logId) {
        return;
      }

      if (restFrozen) {
        const remaining = Math.max(1, restFrozen.remainingSeconds + deltaSeconds);
        const snapshot: FrozenRestTimer = {
          remainingSeconds: remaining,
          totalSeconds: Math.max(remaining, restTotal + deltaSeconds),
        };
        setRestFrozen(snapshot);
        setRestTotal(snapshot.totalSeconds);
        await AsyncStorage.setItem(frozenRestStorageKey(logId), JSON.stringify(snapshot)).catch(
          (e) => handleError(e, 'workout-session.adjustRest', { showSnackbar: false })
        );
        return;
      }

      if (!restEnd) {
        return;
      }

      const remaining = Math.max(1, Math.ceil((restEnd - Date.now()) / 1000) + deltaSeconds);
      const end = Date.now() + remaining * 1000;
      setNow(Date.now());
      setRestEnd(end);
      setRestTotal((total) => Math.max(remaining, total + deltaSeconds));
      await setRestTimerEndAt(logId, end);
      await NotificationService.cancelRestTimerNotification();
      await NotificationService.scheduleRestTimerNotification(remaining, logId);
    });

  const stopRest = () =>
    safely('stopRest', async () => {
      setRestEnd(null);
      setRestFrozen(null);
      if (logId) {
        await AsyncStorage.removeItem(frozenRestStorageKey(logId)).catch(() => {});
      }

      await clearRestTimerEndAt();
      await NotificationService.cancelRestTimerNotification();
    });

  const clearPersistedDrafts = async () => {
    if (persistTimer.current) {
      clearTimeout(persistTimer.current);
      persistTimer.current = null;
    }

    await writeQueue.current;
    if (key) {
      await AsyncStorage.removeItem(key);
    }

    draftsRef.current = {};
    setDrafts({});
  };

  const run = async (
    action: () => Promise<void>,
    { refresh = true }: { refresh?: boolean } = {}
  ): Promise<boolean> => {
    if (!logId || lock.current) {
      return false;
    }

    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
      if (refresh) {
        await options.refresh();
      }

      return true;
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
      handleError(e, 'workout-session.action', { showSnackbar: false });
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const pause = () => {
    if (pauseRef.current.pausedAt != null) {
      return Promise.resolve(true);
    }

    return run(async () => {
      const at = Date.now();
      const paused = await WorkoutService.pauseWorkout(logId!, at);
      applyPauseState({
        pausedAt: typeof paused?.pausedAt === 'number' ? paused.pausedAt : at,
        pausedMs: pauseRef.current.pausedMs,
      });
      await freezeRestForPause();
    });
  };

  const resume = () => {
    if (pauseRef.current.pausedAt == null) {
      return Promise.resolve(true);
    }

    return run(async () => {
      await resumePaused();
    });
  };

  const complete = (
    id: string,
    values: SessionSetValues,
    { autoRest = options.autoRest }: { autoRest?: boolean } = {}
  ) =>
    run(async () => {
      const set = sets.find((s) => s.id === id);
      if (!set) {
        return;
      }

      await resumePaused();
      if (isPerformedWorkoutSet(set)) {
        await WorkoutSessionService.saveSet(logId!, id, 'planned');
        selectionHaptic();
        return;
      }

      await WorkoutSessionService.saveSet(logId!, id, 'performed', values);
      confirmHaptic();
      const next = { ...draftsRef.current };
      delete next[id];
      commitDrafts(next);
      if (autoRest && !nextPlannedSetIsDrop(sets, set)) {
        await startRest(resolveRestSeconds(set.restTimeAfter, options.defaultRest));
      }
    });

  const skip = (id: string) =>
    run(async () => {
      await WorkoutSessionService.saveSet(logId!, id, 'skipped');
      lightImpactHaptic();
    });

  const unskip = (id: string) =>
    run(async () => {
      await WorkoutSessionService.saveSet(logId!, id, 'planned');
      selectionHaptic();
    });

  const clearValueDrafts = (logExerciseId: string) => {
    const affected = new Set(
      sets
        .filter((set) => set.logExerciseId === logExerciseId && set.completionStatus === 'planned')
        .map((set) => set.id)
    );
    const next = { ...draftsRef.current };
    for (const id of affected) {
      if (!next[id]) {
        continue;
      }

      const effort = { ...next[id] };
      delete effort.weight;
      delete effort.reps;
      delete effort.duration;
      delete effort.distance;
      if (Object.keys(effort).length) {
        next[id] = effort;
      } else {
        delete next[id];
      }
    }

    commitDrafts(next);
  };

  const revert = (logExerciseId: string) =>
    run(async () => {
      await WorkoutProgressionService.revertStartAdjustment(logExerciseId);
      clearValueDrafts(logExerciseId);
    });

  const finish = () =>
    run(async () => {
      if (!(await WorkoutService.isWorkoutCompleted(logId!))) {
        await WorkoutService.completeWorkout(logId!);
      }

      await stopRest();
      await clearPersistedDrafts();
    });

  const discard = () =>
    run(
      async () => {
        await WorkoutService.deleteWorkoutLog(logId!);
        await Promise.all([stopRest(), clearActiveWorkoutLogId()]);
        await clearPersistedDrafts();
      },
      { refresh: false }
    );

  return {
    view,
    changeView,
    drafts,
    edit,
    complete,
    skip,
    unskip,
    revert,
    clearValueDrafts,
    finish,
    discard,
    pause,
    resume,
    paused: pauseState.pausedAt != null,
    pausedAt: pauseState.pausedAt,
    pausedMs: pauseState.pausedMs,
    startRest,
    stopRest,
    adjustRest,
    restTotal,
    restId,
    busy: busy || loadedKey !== key,
    error,
    defaultRest: options.defaultRest,
    restSeconds: (() => {
      if (restFrozen) {
        return restFrozen.remainingSeconds;
      }

      return restEnd ? Math.max(0, Math.ceil((restEnd - now) / 1000)) : 0;
    })(),
  };
}
