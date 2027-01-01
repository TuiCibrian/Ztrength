import { type Model, Q } from '@nozbe/watermelondb';

import { SETTINGS } from '@/constants/settingDefinitions';
import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import {
  isLegacyTrackingSet,
  parseExerciseTrackingType,
  supportsProgression,
  trackingFields,
  trackingValuesFromSet,
  trackingValuesProblem,
} from '@/utils/exerciseTracking';
import { selectRetargets } from '@/utils/intraSessionRetarget';
import { loadStepFor } from '@/utils/loadIncrement';
import { normalizeNote } from '@/utils/noteText';
import { progressesLoad } from '@/utils/progressionProjection';
import { parseProgressionRule } from '@/utils/progressionRuleSchema';
import { computeIntraSessionAdjustment, parseStartAdjustment } from '@/utils/setAdjustment';
import { writeSetEffort } from '@/utils/setEffort';
import { parseSetPrescription, serializeSetPrescription } from '@/utils/setPrescription';
import {
  assertValidWorkoutSetDifficultyLevel,
  FAILURE_SET_TYPE,
  isPerformedWorkoutSet,
  isWarmupSet,
  isWorkoutSetType,
  type WorkoutSetCompletionStatus,
  type WorkoutSetType,
} from '@/utils/workoutSetCompletion';

import { ExerciseUserSettingsService } from './ExerciseUserSettingsService';
import { GymService } from './GymService';
import { SettingsService } from './SettingsService';
import { UserMetricService } from './UserMetricService';

export type SessionSetValues = {
  weight?: number;
  reps?: number;
  durationS?: number;
  distanceM?: number;
  partials?: number;
  repsInReserve?: number;
  difficultyLevel?: number;
  manual?: boolean;
};

function hasRatedEffort(set: Pick<WorkoutLogSet, 'rirRecorded' | 'completionStatus'>): boolean {
  return set.rirRecorded === true || (set.rirRecorded == null && isPerformedWorkoutSet(set));
}

export class WorkoutSessionService {
  static async saveSetNote(setId: string, note: string): Promise<void> {
    await database.write(async () => {
      const set = await database.get<WorkoutLogSet>('workout_log_sets').find(setId);
      const block = await database
        .get<WorkoutLogExercise>('workout_log_exercises')
        .find(set.logExerciseId);
      const log = await database.get<WorkoutLog>('workout_logs').find(block.workoutLogId);
      if (set.deletedAt || block.deletedAt || log.deletedAt) {
        throw new Error('Workout set is no longer editable');
      }

      const normalized = normalizeNote(note);
      if (normalizeNote(set.setNote) === normalized) {
        return;
      }

      const now = Date.now();
      await commitPrepared(database, [log, set], () => [
        set.prepareUpdate((record) => {
          record.setNote = normalized;
          record.updatedAt = now;
        }),
        log.prepareUpdate((record) => {
          record.updatedAt = now;
        }),
      ]);
    });
  }

  static async saveSet(
    logId: string,
    setId: string,
    status: WorkoutSetCompletionStatus,
    values?: SessionSetValues
  ): Promise<void> {
    if (values) {
      const weight = values.weight ?? 0;
      const reps = values.reps ?? 0;
      if (
        !Number.isFinite(weight) ||
        weight < 0 ||
        !Number.isInteger(reps) ||
        reps < 0 ||
        reps > 999
      ) {
        throw new Error('Invalid set values');
      }
    }

    if (values?.durationS != null && (!Number.isFinite(values.durationS) || values.durationS < 0)) {
      throw new Error('Invalid set duration');
    }

    if (values?.distanceM != null && (!Number.isFinite(values.distanceM) || values.distanceM < 0)) {
      throw new Error('Invalid set distance');
    }

    if (
      values?.partials != null &&
      (!Number.isInteger(values.partials) || values.partials < 0 || values.partials > 999)
    ) {
      throw new Error('Invalid partial reps');
    }

    if (
      values?.repsInReserve != null &&
      (!Number.isFinite(values.repsInReserve) ||
        values.repsInReserve < 0 ||
        values.repsInReserve > 10)
    ) {
      throw new Error('Invalid effort');
    }

    if (values?.difficultyLevel != null) {
      assertValidWorkoutSetDifficultyLevel(values.difficultyLevel);
    }

    const [gym, mode, autonomy, bodyWeightKg] = await Promise.all([
      GymService.getActiveGym().catch(() => null),
      SettingsService.getProgressionMode(),
      SettingsService.get(SETTINGS.workoutAutonomy),
      UserMetricService.getUserBodyWeightKgForVolume(),
    ]);
    const unitsFor = await ExerciseUserSettingsService.getWeightUnitsResolver(gym);
    await database.write(async () => {
      const log = await database.get<WorkoutLog>('workout_logs').find(logId);
      const set = await database.get<WorkoutLogSet>('workout_log_sets').find(setId);
      const block = await database
        .get<WorkoutLogExercise>('workout_log_exercises')
        .find(set.logExerciseId);
      if (log.completedAt || log.deletedAt || set.deletedAt || block.workoutLogId !== logId) {
        throw new Error('Session is no longer editable');
      }

      const siblings = (
        await database
          .get<WorkoutLogSet>('workout_log_sets')
          .query(
            Q.where('log_exercise_id', block.id),
            Q.where('deleted_at', Q.eq(null)),
            Q.sortBy('set_order', Q.asc)
          )
          .fetch()
      ).filter((row) => !isWarmupSet(row));
      const exercise = await database.get<Exercise>('exercises').find(block.exerciseId);
      const trackingType = parseExerciseTrackingType(exercise.trackingType);
      const normalizedValues = values
        ? { ...values, weight: values.weight ?? 0, reps: values.reps ?? 0 }
        : undefined;
      const legacyV8Save =
        trackingType !== null &&
        normalizedValues !== undefined &&
        isPerformedWorkoutSet(set) &&
        isLegacyTrackingSet(trackingType, trackingValuesFromSet(set)) &&
        trackingValuesProblem(trackingType, normalizedValues) !== null;
      if (normalizedValues && trackingType && !legacyV8Save) {
        const problem = trackingValuesProblem(trackingType, normalizedValues);
        if (problem === 'duration') {
          throw new Error('Invalid set duration');
        }

        if (problem === 'distance') {
          throw new Error('Invalid set distance');
        }

        if (problem) {
          throw new Error('Invalid set values');
        }
      }

      const fields = trackingType && !legacyV8Save ? trackingFields(trackingType) : null;
      const rule = parseProgressionRule(block.progressionJson);
      const previousPrescription = parseSetPrescription(set.prescriptionJson);
      const start = parseStartAdjustment(set.adjustmentJson);
      const prescription = previousPrescription ?? {
        established: true,
        plan: start?.plan ?? { weightKg: set.weight, reps: set.reps },
        recommendation: start?.now ?? { weightKg: set.weight, reps: set.reps },
        explanation: start ?? undefined,
      };
      await commitPrepared(database, [log, ...siblings, ...(isWarmupSet(set) ? [set] : [])], () => {
        const operations: Model[] = [
          set.prepareUpdate((record) => {
            if (values && normalizedValues) {
              record.weight = fields && !fields.includes('weight') ? 0 : normalizedValues.weight;
              record.reps = fields && !fields.includes('reps') ? 0 : normalizedValues.reps;
              if (fields) {
                record.durationS = fields.includes('duration') ? (values.durationS ?? 0) : 0;
                record.distanceM = fields.includes('distance') ? (values.distanceM ?? 0) : 0;
              } else if (!legacyV8Save) {
                if (values.durationS !== undefined) {
                  record.durationS = values.durationS;
                }

                if (values.distanceM !== undefined) {
                  record.distanceM = values.distanceM;
                }
              }

              record.partials = values.partials ?? record.partials;
              const autoFailure = set.setType === FAILURE_SET_TYPE && values.repsInReserve == null;
              writeSetEffort(record, autoFailure ? 0 : values.repsInReserve);
              record.difficultyLevel = values.difficultyLevel;
              if (values.manual) {
                prescription.override = 'manual';
              }

              if (autoFailure) {
                prescription.failureRir = true;
              } else {
                delete prescription.failureRir;
              }
            }

            record.prescriptionJson = serializeSetPrescription(prescription);
            record.completionStatus = status;
            record.updatedAt = Date.now();
          }),
          log.prepareUpdate((record) => {
            record.updatedAt = Date.now();
          }),
        ];
        const retarget =
          progressesLoad(exercise.mechanicType) && supportsProgression(exercise.trackingType)
            ? selectRetargets({ set, status, siblings, rule, autonomy })
            : null;
        for (const target of retarget?.targets ?? []) {
          const adjusted = computeIntraSessionAdjustment({
            previousSet: retarget!.previous,
            plannedSet: target,
            rule,
            previousIsTopSet: retarget!.previousIsTopSet,
            progressionMode: mode,
            isBodyweight: exercise.equipmentType === 'bodyweight',
            bodyWeightKg,
            roundLoad: loadStepFor(exercise.equipmentType, gym, unitsFor(exercise.id)).roundLoad,
          });
          const original = parseSetPrescription(target.prescriptionJson) ?? {
            plan: { weightKg: target.weight, reps: target.reps },
            recommendation: { weightKg: target.weight, reps: target.reps },
          };
          operations.push(
            target.prepareUpdate((record) => {
              record.weight = adjusted.weight;
              record.reps = adjusted.reps;
              record.prescriptionJson = serializeSetPrescription({
                ...original,
                established: true,
                intraAdjustment: adjusted.adjustment ?? undefined,
              });
              record.updatedAt = Date.now();
            })
          );
        }

        return operations;
      });
    });
  }

  static async setSetType(setId: string, setType: WorkoutSetType): Promise<void> {
    if (!isWorkoutSetType(setType)) {
      throw new Error('Invalid set type');
    }

    await database.write(async () => {
      const set = await database.get<WorkoutLogSet>('workout_log_sets').find(setId);
      const block = await database
        .get<WorkoutLogExercise>('workout_log_exercises')
        .find(set.logExerciseId);
      const log = await database.get<WorkoutLog>('workout_logs').find(block.workoutLogId);
      if (log.completedAt || log.deletedAt || set.deletedAt || block.deletedAt) {
        throw new Error('Session is no longer editable');
      }

      if (set.setType === setType) {
        return;
      }

      const previous = parseSetPrescription(set.prescriptionJson);
      let prescription = previous;
      let effort: number | null | undefined;
      if (setType === FAILURE_SET_TYPE) {
        if (!hasRatedEffort(set)) {
          effort = 0;
          prescription = {
            ...(previous ?? {
              plan: { weightKg: set.weight, reps: set.reps },
              recommendation: { weightKg: set.weight, reps: set.reps },
            }),
            failureRir: true,
          };
        }
      } else if (previous?.failureRir) {
        effort = null;
        const { failureRir: _cleared, ...rest } = previous;
        prescription = rest;
      }

      const now = Date.now();
      await commitPrepared(database, [log, set], () => [
        set.prepareUpdate((record) => {
          record.setType = setType;
          if (effort !== undefined) {
            writeSetEffort(record, effort);
          }

          if (prescription !== previous && prescription) {
            record.prescriptionJson = serializeSetPrescription(prescription);
          }

          record.updatedAt = now;
        }),
        log.prepareUpdate((record) => {
          record.updatedAt = now;
        }),
      ]);
    });
  }
}
