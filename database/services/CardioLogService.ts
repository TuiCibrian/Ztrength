import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import { writeWorkoutToHealthConnect } from '@/services/healthConnectWorkout';
import { replanTrainingNotifications } from '@/services/notificationReplan';
import {
  type ActivityEffort,
  activityRules,
  estimateActivityKcal,
  isActivityDrawing,
  isActivityEffort,
} from '@/utils/activityEnergy';
import {
  type CardioCaloriesSource,
  estimateCardioKcal,
  isCardioRunWalk,
} from '@/utils/cardioEnergy';
import { appExerciseId } from '@/utils/exerciseImage';
import { handleError } from '@/utils/handleError';
import { getTimezoneAt, isTimezoneOffset } from '@/utils/timezone';

import { SettingsService } from './SettingsService';
import { UserMetricService } from './UserMetricService';

export const CARDIO_CATALOGUE_SLUGS = {
  outdoor: { walk: 'Trail_Running_Walking', run: 'Trail_Running_Walking' },
  treadmill: { walk: 'Walking_Treadmill', run: 'Running_Treadmill' },
} as const;
const MAX_CARDIO_DURATION_S = activityRules.maxDurationHours * 60 * 60;

export interface CardioSessionInput {
  activity: string;
  distanceM?: number;
  durationS: number;
  startedAt?: number;
  endedAt?: number;
  workoutName: string;
  treadmill?: boolean;
  caloriesOverride?: number;
  effort?: ActivityEffort;
  timezone?: string;
  /**
   * The per-session switch: `false` keeps this session out of Health Connect / Apple Health, `true`
   * writes it even when the "Export workouts" category is off, and leaving it out follows that
   * category setting.
   */
  exportToHealth?: boolean;
}

export interface UpdateCardioSessionInput {
  distanceM?: number | null;
  durationS: number;
  startedAt: number;
  caloriesOverride?: number;
  effort?: ActivityEffort | null;
  treadmill?: boolean;
}

function validateDuration(durationS: number): void {
  if (!Number.isFinite(durationS) || durationS <= 0 || durationS > MAX_CARDIO_DURATION_S) {
    throw new Error('A cardio log needs a duration between a second and 24 hours');
  }
}

function validateDistance(
  activity: string,
  distanceM: number | undefined | null,
  effort?: ActivityEffort | null
): number {
  if (isCardioRunWalk(activity, effort)) {
    if (typeof distanceM !== 'number' || !Number.isFinite(distanceM) || distanceM <= 0) {
      throw new Error('A cardio log needs a distance greater than zero');
    }

    return distanceM;
  }

  if (distanceM == null) {
    return 0;
  }

  if (!Number.isFinite(distanceM) || distanceM < 0) {
    throw new Error('A cardio log needs a valid distance');
  }

  return distanceM;
}

function validateEffort(effort: ActivityEffort | null | undefined): void {
  if (effort != null && !isActivityEffort(effort)) {
    throw new Error(`Unsupported cardio effort: ${String(effort)}`);
  }
}

function resolveWindow(input: { durationS: number; startedAt?: number; endedAt?: number }): {
  startedAt: number;
  endedAt: number;
} {
  const durationMs = Math.round(input.durationS * 1000);
  if (input.startedAt != null) {
    if (!Number.isFinite(input.startedAt)) {
      throw new Error('A cardio log needs a valid start time');
    }

    const endedAt = input.endedAt ?? input.startedAt + durationMs;
    if (!Number.isFinite(endedAt)) {
      throw new Error('A cardio log needs a valid end time');
    }

    return { startedAt: input.startedAt, endedAt };
  }

  if (input.endedAt == null || !Number.isFinite(input.endedAt)) {
    throw new Error('A cardio log needs a start or end time');
  }

  return { startedAt: input.endedAt - durationMs, endedAt: input.endedAt };
}

function hasCaloriesOverride(value: number | undefined): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function positiveFinite(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

function sameEstimateFacts({
  log,
  activity,
  distanceM,
  durationS,
  effort,
}: {
  log: WorkoutLog;
  activity: string;
  distanceM: number;
  durationS: number;
  effort: ActivityEffort | null;
}): boolean {
  if (typeof log.startedAt !== 'number' || typeof log.completedAt !== 'number') {
    return false;
  }

  const storedDurationS = (log.completedAt - log.startedAt) / 1000;
  if (!Number.isFinite(storedDurationS) || Math.abs(storedDurationS - durationS) > 1e-6) {
    return false;
  }

  if ((log.effort ?? null) !== effort) {
    return false;
  }

  if (!isCardioRunWalk(activity, effort)) {
    return true;
  }

  const storedDistanceM =
    typeof log.distanceM === 'number' && Number.isFinite(log.distanceM) ? log.distanceM : 0;
  const scale = Math.max(1, Math.abs(storedDistanceM), Math.abs(distanceM));
  return Math.abs(storedDistanceM - distanceM) <= 1e-6 * scale;
}

function estimateSessionKcal({
  activity,
  distanceM,
  durationS,
  bodyMassKg,
  caloriesOverride,
  effort,
}: {
  activity: string;
  distanceM: number;
  durationS: number;
  bodyMassKg: number;
  caloriesOverride?: number;
  effort?: ActivityEffort | null;
}): number {
  if (isCardioRunWalk(activity, effort)) {
    return estimateCardioKcal({
      activity,
      distanceM,
      durationS,
      bodyMassKg,
      caloriesOverride,
    });
  }

  return estimateActivityKcal({
    sport: activity,
    effort: effort ?? 'normal',
    weightKg: bodyMassKg,
    durationS,
    caloriesOverride,
  });
}

function exerciseIdFor(
  activity: string,
  treadmill: boolean | undefined,
  effort?: ActivityEffort | null
): string | null {
  if (!isCardioRunWalk(activity, effort)) {
    return null;
  }

  return appExerciseId(CARDIO_CATALOGUE_SLUGS[treadmill ? 'treadmill' : 'outdoor'][activity]);
}

export class CardioLogService {
  static async logCardioSession(input: CardioSessionInput): Promise<WorkoutLog> {
    const { activity, durationS, workoutName } = input;
    if (!isActivityDrawing(activity)) {
      throw new Error(`Unsupported cardio activity: ${String(activity)}`);
    }

    const distanceM = validateDistance(activity, input.distanceM, input.effort);
    validateDuration(durationS);
    validateEffort(input.effort);
    const { startedAt, endedAt } = resolveWindow(input);
    const bodyMassKg = await UserMetricService.getUserBodyWeightKgForVolume();
    const usesOverride = hasCaloriesOverride(input.caloriesOverride);
    const caloriesBurned = estimateSessionKcal({
      activity,
      distanceM,
      durationS,
      bodyMassKg,
      caloriesOverride: input.caloriesOverride,
      effort: input.effort,
    });
    const exerciseId = exerciseIdFor(activity, input.treadmill, input.effort);

    const workoutLog = await database.write(async () => {
      const now = Date.now();
      const logs = database.get<WorkoutLog>('workout_logs');
      const log = logs.prepareCreate((record) => {
        record.workoutName = workoutName;
        record.templateId = undefined;
        record.type = 'cardio';
        record.activity = activity;
        record.effort = input.effort;
        record.caloriesSource = usesOverride ? 'override' : 'app_estimate';
        record.caloriesEstimateWeightKg = !usesOverride && bodyMassKg > 0 ? bodyMassKg : undefined;
        record.distanceM = distanceM > 0 ? distanceM : undefined;
        record.startedAt = startedAt;
        record.completedAt = endedAt;
        record.timezone =
          input.timezone && isTimezoneOffset(input.timezone)
            ? input.timezone
            : getTimezoneAt(startedAt);
        record.totalVolume = 0;
        record.caloriesBurned = caloriesBurned > 0 ? caloriesBurned : undefined;
        record.exhaustionLevel = undefined;
        record.workoutScore = undefined;
        record.createdAt = now;
        record.updatedAt = now;
      });

      if (exerciseId) {
        const logExercise = database
          .get<WorkoutLogExercise>('workout_log_exercises')
          .prepareCreate((record) => {
            record.workoutLogId = log.id;
            record.exerciseId = exerciseId;
            record.exerciseOrder = 0;
            record.createdAt = now;
            record.updatedAt = now;
          });
        await database.batch(log, logExercise);
      } else {
        await database.batch(log);
      }

      return log;
    });

    replanTrainingNotifications();
    if (input.exportToHealth === false) {
      return workoutLog;
    }

    try {
      const units = await SettingsService.getUnits();
      const runWalk = isCardioRunWalk(activity, input.effort);
      const payload = {
        workoutName,
        startedAt,
        completedAt: endedAt,
        caloriesBurned: caloriesBurned > 0 ? caloriesBurned : undefined,
        workoutType: runWalk ? ('cardio' as const) : ('other' as const),
        units,
        ...(runWalk ? { activity } : {}),
        distanceM: distanceM > 0 ? distanceM : undefined,
      };

      const hcRecordId =
        input.exportToHealth === true
          ? await writeWorkoutToHealthConnect(payload, { manual: true })
          : await writeWorkoutToHealthConnect(payload);

      if (hcRecordId) {
        await database.write(async () => {
          await workoutLog.update((record) => {
            record.externalId = hcRecordId;
          });
        });
      }
    } catch (err) {
      console.warn('Health Connect cardio write failed:', err);
      handleError(err, 'CardioLogService.logCardioSession.healthWrite');
    }

    return workoutLog;
  }

  static async updateCardioSession(
    workoutId: string,
    input: UpdateCardioSessionInput
  ): Promise<WorkoutLog> {
    const logs = database.get<WorkoutLog>('workout_logs');
    let log: WorkoutLog;
    try {
      log = await logs.find(workoutId);
    } catch {
      throw new Error('Cardio log not found');
    }

    if (log.deletedAt) {
      throw new Error('Cardio log has been deleted');
    }

    const activity = log.activity ?? '';
    if (!isActivityDrawing(activity)) {
      throw new Error(`Unsupported cardio activity: ${String(activity)}`);
    }

    const effort = input.effort ?? log.effort;
    const distanceM = validateDistance(activity, input.distanceM, effort);
    validateDuration(input.durationS);
    validateEffort(input.effort);
    if (!Number.isFinite(input.startedAt)) {
      throw new Error('A cardio log needs a valid start time');
    }

    const endedAt = input.startedAt + Math.round(input.durationS * 1000);
    const bodyMassKg = await UserMetricService.getUserBodyWeightKgForVolume();
    const usesOverride = hasCaloriesOverride(input.caloriesOverride);
    const storedSource = log.caloriesSource ?? null;
    const factsUnchanged = sameEstimateFacts({
      log,
      activity,
      distanceM,
      durationS: input.durationS,
      effort: effort ?? null,
    });
    const savedCaloriesBurned = positiveFinite(log.caloriesBurned);
    const savedEstimateWeightKg = positiveFinite(log.caloriesEstimateWeightKg);
    let caloriesSource: CardioCaloriesSource = 'app_estimate';
    let caloriesBurned: number | undefined;
    let caloriesEstimateWeightKg: number | undefined;

    if (usesOverride) {
      caloriesSource = 'override';
      const overriddenCalories = estimateSessionKcal({
        activity,
        distanceM,
        durationS: input.durationS,
        bodyMassKg,
        caloriesOverride: input.caloriesOverride,
        effort,
      });
      caloriesBurned = overriddenCalories > 0 ? overriddenCalories : undefined;
    } else if (storedSource === 'app_estimate' && factsUnchanged) {
      caloriesSource = 'app_estimate';
      caloriesBurned = savedCaloriesBurned ?? undefined;
      caloriesEstimateWeightKg = savedEstimateWeightKg ?? undefined;
    } else {
      caloriesSource = 'app_estimate';
      const estimatedCalories = estimateSessionKcal({
        activity,
        distanceM,
        durationS: input.durationS,
        bodyMassKg,
        effort,
      });
      caloriesBurned = estimatedCalories > 0 ? estimatedCalories : undefined;
      caloriesEstimateWeightKg = bodyMassKg > 0 ? bodyMassKg : undefined;
    }

    const exerciseId = exerciseIdFor(activity, input.treadmill, effort);

    await database.write(async () => {
      const now = Date.now();
      await log.update((record) => {
        record.distanceM = distanceM > 0 ? distanceM : undefined;
        record.effort = input.effort ?? undefined;
        record.caloriesSource = caloriesSource;
        record.caloriesEstimateWeightKg = caloriesEstimateWeightKg;
        record.startedAt = input.startedAt;
        record.completedAt = endedAt;
        record.timezone = getTimezoneAt(input.startedAt);
        record.caloriesBurned = caloriesBurned;
        record.updatedAt = now;
      });

      if (exerciseId) {
        const logExercises = await database
          .get<WorkoutLogExercise>('workout_log_exercises')
          .query(
            Q.where('workout_log_id', workoutId),
            Q.where('deleted_at', Q.eq(null)),
            Q.sortBy('exercise_order', Q.asc)
          )
          .fetch();
        const logExercise = logExercises[0];
        if (logExercise) {
          await logExercise.update((record) => {
            record.exerciseId = exerciseId;
            record.updatedAt = now;
          });
        }
      }
    });

    replanTrainingNotifications();
    return log;
  }
}
