import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { SETTINGS } from '@/constants/settingDefinitions';
import { useOptionalAppLock } from '@/context/AppLockContext';
import { useSnackbar } from '@/context/SnackbarContext';
import { waitForDbReady } from '@/database/dbReady';
import { SettingsService } from '@/database/services/SettingsService';
import { ActiveWorkoutExistsError, WorkoutService } from '@/database/services/WorkoutService';
import { handleError } from '@/utils/handleError';
import {
  hasPendingWidgetWorkoutStart,
  peekPendingWidgetWorkoutStart,
  subscribePendingWidgetWorkoutStart,
  takePendingWidgetWorkoutStart,
  type WidgetWorkoutStartRequest,
  workoutWidgetsMayShow,
} from '@/utils/widgetWorkoutStart';

function sessionRoute(workoutLogId: string): string {
  return `/app/workout/workout-session?workoutLogId=${encodeURIComponent(workoutLogId)}`;
}

export function useWidgetWorkoutStart(): void {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const { t } = useTranslation();
  const lock = useOptionalAppLock();
  const lockPending = lock?.pending ?? false;
  const appLocked = lock ? lock.isLocked('app') : false;
  const workoutLocked = lock ? lock.isLocked('workout') : false;
  const shownLock = useRef<string | null>(null);

  useEffect(() => {
    let disposed = false;
    let running = false;

    const handleRequest = async (request: WidgetWorkoutStartRequest) => {
      try {
        await waitForDbReady();
        if (disposed) {
          return;
        }

        const active = await WorkoutService.getActiveWorkout();
        if (disposed) {
          return;
        }

        if (active) {
          router.navigate(sessionRoute(active.id));
          return;
        }

        try {
          const log = await WorkoutService.startWorkoutFromTemplate(
            request.templateId,
            request.planId
          );
          if (!disposed) {
            router.navigate(sessionRoute(log.id));
          }
        } catch (error) {
          if (error instanceof ActiveWorkoutExistsError) {
            const existing = await WorkoutService.getActiveWorkout();
            if (!disposed) {
              router.navigate(existing ? sessionRoute(existing.id) : '/app/workout/workouts');
            }

            return;
          }

          handleError(error, 'widgets.startWorkout', { showSnackbar: false });
          if (!disposed) {
            showSnackbar('error', t('errors.somethingWentWrong'));
            router.navigate('/app/workout/workouts');
          }
        }
      } catch (error) {
        handleError(error, 'widgets.startWorkout', { showSnackbar: false });
      }
    };

    const processPending = async (): Promise<boolean> => {
      while (!disposed) {
        const request = peekPendingWidgetWorkoutStart();
        if (!request) {
          return false;
        }

        if (lockPending) {
          return true;
        }

        if (lock) {
          if (workoutLocked) {
            if (!appLocked) {
              const key = `${request.templateId}|${request.planId ?? ''}`;
              if (shownLock.current !== key) {
                shownLock.current = key;
                router.navigate('/app/workout/workouts');
              }
            }

            return true;
          }
        } else {
          await waitForDbReady();
          if (disposed) {
            return false;
          }

          const lockScopes = await SettingsService.get(SETTINGS.appLockScopes);
          if (disposed) {
            return false;
          }

          if (!workoutWidgetsMayShow(lockScopes)) {
            takePendingWidgetWorkoutStart();
            shownLock.current = null;
            router.navigate('/app/workout/workouts');
            return false;
          }
        }

        takePendingWidgetWorkoutStart();
        shownLock.current = null;
        await handleRequest(request);
      }

      return false;
    };

    const drain = async () => {
      if (disposed || running) {
        return;
      }

      running = true;
      let blocked = false;
      try {
        blocked = await processPending();
      } finally {
        running = false;
        if (!disposed && !blocked && hasPendingWidgetWorkoutStart()) {
          void drain();
        }
      }
    };

    void drain();
    const unsubscribe = subscribePendingWidgetWorkoutStart(() => {
      void drain();
    });

    return () => {
      disposed = true;
      unsubscribe();
    };
  }, [router, showSnackbar, t, lock, lockPending, appLocked, workoutLocked]);
}
