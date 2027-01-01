import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { SettingsService } from '@/database/services/SettingsService';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import { NotificationService } from '@/services/NotificationService';
import { inBackground } from '@/utils/inBackground';
import {
  activeWorkoutClock,
  type ActiveWorkoutUpdateSeconds,
  DEFAULT_NOTIFICATION_PREFERENCES,
} from '@/utils/notificationPolicy';

type SessionNotificationLog = {
  id: string;
  workoutName: string;
  startedAt: number;
  completedAt?: number;
  pausedAt?: number;
  pausedMs?: number;
};

type UseWorkoutSessionNotificationsParams = {
  workoutLog: SessionNotificationLog | null | undefined;
  elapsed: { hours: number; minutes: number; seconds: number };
  currentExerciseName: string | undefined;
  resolvedSetCount: number;
};

export function useWorkoutSessionNotifications({
  workoutLog,
  elapsed,
  currentExerciseName,
  resolvedSetCount,
}: UseWorkoutSessionNotificationsParams) {
  const { t } = useTranslation();
  const [updateSeconds, setUpdateSeconds] = useState<ActiveWorkoutUpdateSeconds>(
    DEFAULT_NOTIFICATION_PREFERENCES.activeWorkoutUpdateSeconds
  );
  const workoutName = workoutLog?.workoutName || t('freeTraining.title');
  const logId = workoutLog?.id;
  const startedAt = workoutLog?.startedAt;
  const pausedAt = workoutLog?.pausedAt;
  const pausedMs = workoutLog?.pausedMs ?? 0;
  const isPaused = pausedAt != null;
  const isFinished = Boolean(workoutLog?.completedAt);
  const notificationDuration = activeWorkoutClock(
    elapsed.hours,
    elapsed.minutes,
    elapsed.seconds,
    updateSeconds
  );

  useEffect(() => {
    void SettingsService.getNotificationPreferences()
      .then((prefs) => setUpdateSeconds(prefs.activeWorkoutUpdateSeconds))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (logId && !isFinished) {
      inBackground(
        NotificationService.updateActiveWorkoutNotification(
          workoutName,
          notificationDuration,
          currentExerciseName,
          logId
        ),
        'WorkoutSessionScreen.updateActiveWorkoutNotification'
      );
    }
  }, [logId, isFinished, workoutName, notificationDuration, currentExerciseName]);

  useEffect(() => {
    if (logId && !isFinished && !isPaused && resolvedSetCount > 0) {
      void NotificationService.scheduleUnfinishedWorkoutReminder(workoutName);
    } else if (logId && !isFinished && isPaused) {
      void NotificationService.cancelUnfinishedWorkoutReminder();
    }
  }, [logId, isFinished, isPaused, resolvedSetCount, workoutName]);

  useEffect(() => {
    if (logId && !isFinished && !isPaused && startedAt !== undefined) {
      inBackground(
        NotificationService.scheduleWorkoutDurationWarning(startedAt, pausedMs),
        'WorkoutSessionScreen.scheduleWorkoutDurationWarning'
      );
    } else if (logId && !isFinished && isPaused) {
      inBackground(
        NotificationService.cancelWorkoutDurationWarning(),
        'WorkoutSessionScreen.cancelWorkoutDurationWarning'
      );
    }

    return () => {
      inBackground(
        NotificationService.dismissActiveWorkoutNotification(),
        'WorkoutSessionScreen.dismissActiveWorkoutNotification'
      );
      inBackground(
        NotificationService.cancelWorkoutDurationWarning(),
        'WorkoutSessionScreen.cancelWorkoutDurationWarning'
      );
    };
  }, [logId, isFinished, isPaused, startedAt, pausedMs]);

  useEffect(() => {
    if (!isFinished) {
      return;
    }

    void NotificationService.cancelUnfinishedWorkoutReminder();
    inBackground(refreshAllNotifications(), 'workout-session.refreshNotifications');
  }, [isFinished]);
}
