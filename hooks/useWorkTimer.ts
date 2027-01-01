import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState } from 'react-native';

import type { RestHapticStrength } from '@/constants/settings';
import { NotificationService } from '@/services/NotificationService';
import { playRestBeat } from '@/utils/restTimerHaptics';
import {
  clampWorkSeconds,
  WORK_TIMER_DEFAULT_SECONDS,
  WORK_TIMER_STEP_SECONDS,
  workSecondsRemaining,
  workTimerBeat,
} from '@/utils/workTimer';

type Mode = 'closed' | 'ready' | 'running';

type WorkTimerSnapshot = {
  mode: 'ready' | 'running';
  seconds: number;
  remainingSeconds?: number;
  endAt?: number;
};

const WORK_TIMER_KEY_PREFIX = 'workout_work_timer_';

function workTimerStorageKey(workoutLogId: string): string {
  return `${WORK_TIMER_KEY_PREFIX}${workoutLogId}`;
}

function parseWorkTimerSnapshot(raw: string | null): WorkTimerSnapshot | null {
  if (!raw) {
    return null;
  }

  try {
    const value = JSON.parse(raw) as Partial<WorkTimerSnapshot>;
    if (value.mode !== 'ready' && value.mode !== 'running') {
      return null;
    }

    if (typeof value.seconds !== 'number' || !Number.isFinite(value.seconds)) {
      return null;
    }

    const snapshot: WorkTimerSnapshot = {
      mode: value.mode,
      seconds: clampWorkSeconds(value.seconds),
    };
    if (typeof value.remainingSeconds === 'number' && Number.isFinite(value.remainingSeconds)) {
      snapshot.remainingSeconds = Math.max(0, Math.round(value.remainingSeconds));
    } else if (typeof value.endAt === 'number' && Number.isFinite(value.endAt)) {
      snapshot.endAt = value.endAt;
    }

    return snapshot;
  } catch {
    return null;
  }
}

function writeWorkTimerSnapshot(
  workoutLogId: string | undefined,
  snapshot: WorkTimerSnapshot
): void {
  if (!workoutLogId) {
    return;
  }

  void AsyncStorage.setItem(workTimerStorageKey(workoutLogId), JSON.stringify(snapshot)).catch(
    () => {}
  );
}

function clearWorkTimerSnapshot(workoutLogId: string | undefined): void {
  if (!workoutLogId) {
    return;
  }

  void AsyncStorage.removeItem(workTimerStorageKey(workoutLogId)).catch(() => {});
}

export function useWorkTimer({
  hapticsEnabled,
  hapticStrength,
  onFinish,
  paused = false,
  pausedAt,
  workoutLogId,
}: {
  hapticsEnabled: boolean;
  hapticStrength: RestHapticStrength;
  onFinish: () => boolean;
  paused?: boolean;
  pausedAt?: number | null;
  workoutLogId?: string;
}) {
  const [mode, setMode] = useState<Mode>('closed');
  const [seconds, setSeconds] = useState(WORK_TIMER_DEFAULT_SECONDS);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [frozenRemaining, setFrozenRemaining] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const restHandoff = useRef(false);
  const lastRemaining = useRef<number | null>(null);
  const isRunningRef = useRef(false);
  const pausedRef = useRef(paused);
  const readPausedAt = useEffectEvent(() => pausedAt);
  const finish = useEffectEvent(onFinish);
  const haptics = useEffectEvent(() => ({ enabled: hapticsEnabled, strength: hapticStrength }));

  useEffect(() => {
    isRunningRef.current = endAt != null;
  }, [endAt]);

  useEffect(() => {
    if (!workoutLogId) {
      return;
    }

    let live = true;
    AsyncStorage.getItem(workTimerStorageKey(workoutLogId))
      .then((raw) => {
        if (!live) {
          return;
        }

        const snapshot = parseWorkTimerSnapshot(raw);
        if (!snapshot) {
          return;
        }

        const current = Date.now();
        if (snapshot.mode === 'ready') {
          setSeconds(snapshot.seconds);
          setMode('ready');
          return;
        }

        setSeconds(snapshot.seconds);
        setNow(current);
        if (snapshot.remainingSeconds != null) {
          if (snapshot.remainingSeconds <= 0) {
            setMode('ready');
            writeWorkTimerSnapshot(workoutLogId, {
              mode: 'ready',
              seconds: snapshot.seconds,
            });
            return;
          }

          if (pausedRef.current) {
            setFrozenRemaining(snapshot.remainingSeconds);
            setMode('running');
            return;
          }

          const end = current + snapshot.remainingSeconds * 1000;
          lastRemaining.current = snapshot.remainingSeconds;
          isRunningRef.current = true;
          setEndAt(end);
          setMode('running');
          void NotificationService.scheduleWorkTimerNotification(snapshot.remainingSeconds);
          writeWorkTimerSnapshot(workoutLogId, {
            mode: 'running',
            seconds: snapshot.seconds,
            endAt: end,
          });
          return;
        }

        if (snapshot.endAt === undefined) {
          setMode('running');
          return;
        }

        const remaining = workSecondsRemaining(snapshot.endAt, current);
        if (remaining <= 0) {
          setMode('ready');
          writeWorkTimerSnapshot(workoutLogId, {
            mode: 'ready',
            seconds: snapshot.seconds,
          });
          return;
        }

        if (pausedRef.current) {
          const pauseStart = readPausedAt();
          const left =
            pauseStart != null && Number.isFinite(pauseStart)
              ? workSecondsRemaining(snapshot.endAt, pauseStart)
              : remaining;
          if (left <= 0) {
            setMode('ready');
            writeWorkTimerSnapshot(workoutLogId, {
              mode: 'ready',
              seconds: snapshot.seconds,
            });
            return;
          }

          setFrozenRemaining(left);
          setMode('running');
          void NotificationService.cancelWorkTimerNotification();
          writeWorkTimerSnapshot(workoutLogId, {
            mode: 'running',
            seconds: snapshot.seconds,
            remainingSeconds: left,
          });
          return;
        }

        lastRemaining.current = remaining;
        isRunningRef.current = true;
        setEndAt(snapshot.endAt);
        setMode('running');
        void NotificationService.scheduleWorkTimerNotification(remaining);
      })
      .catch(() => {});

    return () => {
      live = false;
    };
  }, [workoutLogId]);

  useEffect(() => {
    return () => {
      if (isRunningRef.current) {
        void NotificationService.cancelWorkTimerNotification();
      }
    };
  }, []);

  useEffect(() => {
    if (endAt == null) {
      return;
    }

    const tick = () => {
      const current = Date.now();
      setNow(current);
      const remaining = workSecondsRemaining(endAt, current);
      const beat = workTimerBeat(lastRemaining.current, remaining);
      lastRemaining.current = remaining;
      if (beat && haptics().enabled) {
        void playRestBeat(beat, haptics().strength);
      }

      if (remaining <= 0) {
        clearInterval(timer);
        isRunningRef.current = false;
        lastRemaining.current = null;
        setEndAt(null);
        setMode('ready');
        void NotificationService.cancelWorkTimerNotification();
        writeWorkTimerSnapshot(workoutLogId, { mode: 'ready', seconds });
        if (finish()) {
          restHandoff.current = true;
        }
      }
    };

    const timer = setInterval(tick, 1000);
    const subscription = AppState.addEventListener('change', tick);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [endAt, seconds, workoutLogId]);

  /* eslint-disable react-hooks/set-state-in-effect, react-you-might-not-need-an-effect/no-chain-state-updates, react-you-might-not-need-an-effect/no-derived-state -- pausing and resuming must freeze or restart the wall-clock countdown at the moment the workout pause changes */
  useEffect(() => {
    if (paused === pausedRef.current) {
      return;
    }

    pausedRef.current = paused;
    if (paused) {
      if (endAt != null) {
        const left = workSecondsRemaining(endAt, Date.now());
        lastRemaining.current = null;
        isRunningRef.current = false;
        setEndAt(null);
        setFrozenRemaining(left);
        setNow(Date.now());
        void NotificationService.cancelWorkTimerNotification();
        writeWorkTimerSnapshot(workoutLogId, {
          mode: 'running',
          seconds,
          remainingSeconds: left,
        });
      } else if (frozenRemaining != null) {
        writeWorkTimerSnapshot(workoutLogId, {
          mode: 'running',
          seconds,
          remainingSeconds: frozenRemaining,
        });
      }

      return;
    }

    if (frozenRemaining == null) {
      return;
    }

    const left = frozenRemaining;
    setFrozenRemaining(null);
    if (left <= 0) {
      lastRemaining.current = null;
      isRunningRef.current = false;
      setEndAt(null);
      setMode('ready');
      writeWorkTimerSnapshot(workoutLogId, { mode: 'ready', seconds });
      return;
    }

    const current = Date.now();
    const end = current + left * 1000;
    lastRemaining.current = left;
    isRunningRef.current = true;
    setNow(current);
    setEndAt(end);
    void NotificationService.scheduleWorkTimerNotification(left);
    writeWorkTimerSnapshot(workoutLogId, { mode: 'running', seconds, endAt: end });
  }, [paused, endAt, frozenRemaining, seconds, workoutLogId]);
  /* eslint-enable react-hooks/set-state-in-effect, react-you-might-not-need-an-effect/no-chain-state-updates, react-you-might-not-need-an-effect/no-derived-state */

  const start = (overrideSeconds?: number) => {
    const current = Date.now();
    const duration =
      typeof overrideSeconds === 'number' && Number.isFinite(overrideSeconds) && overrideSeconds > 0
        ? Math.round(overrideSeconds)
        : seconds;
    if (duration !== seconds && typeof overrideSeconds === 'number') {
      setSeconds(duration);
    }

    if (paused) {
      lastRemaining.current = null;
      isRunningRef.current = false;
      setNow(current);
      setEndAt(null);
      setFrozenRemaining(duration);
      setMode('running');
      void NotificationService.cancelWorkTimerNotification();
      writeWorkTimerSnapshot(workoutLogId, {
        mode: 'running',
        seconds: duration,
        remainingSeconds: duration,
      });
      return;
    }

    lastRemaining.current = duration;
    isRunningRef.current = true;
    setNow(current);
    setEndAt(current + duration * 1000);
    setMode('running');
    void NotificationService.scheduleWorkTimerNotification(duration);
    writeWorkTimerSnapshot(workoutLogId, {
      mode: 'running',
      seconds: duration,
      endAt: current + duration * 1000,
    });
  };

  const stop = () => {
    isRunningRef.current = false;
    lastRemaining.current = null;
    setEndAt(null);
    setFrozenRemaining(null);
    setMode('ready');
    void NotificationService.cancelWorkTimerNotification();
    writeWorkTimerSnapshot(workoutLogId, { mode: 'ready', seconds });
  };

  const close = () => {
    if (mode === 'running') {
      void NotificationService.cancelWorkTimerNotification();
    }

    isRunningRef.current = false;
    lastRemaining.current = null;
    setEndAt(null);
    setFrozenRemaining(null);
    setMode('closed');
    clearWorkTimerSnapshot(workoutLogId);
  };

  const open = () => {
    if (mode !== 'closed') {
      return;
    }

    setMode('ready');
    writeWorkTimerSnapshot(workoutLogId, { mode: 'ready', seconds });
  };

  const adjust = (direction: 1 | -1) => {
    const next = clampWorkSeconds(seconds + direction * WORK_TIMER_STEP_SECONDS);
    setSeconds(next);
    if (mode === 'ready') {
      writeWorkTimerSnapshot(workoutLogId, { mode: 'ready', seconds: next });
    }
  };

  return {
    mode,
    seconds,
    remaining: mode === 'running' ? (frozenRemaining ?? workSecondsRemaining(endAt, now)) : seconds,
    open,
    close,
    start,
    stop,
    adjust,
    consumeRestHandoff: (restRunning: boolean) => {
      const handoff = restHandoff.current && restRunning;
      restHandoff.current = false;
      return handoff;
    },
  };
}
