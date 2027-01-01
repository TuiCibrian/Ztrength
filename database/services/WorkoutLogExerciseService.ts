import { type Model, Q } from '@nozbe/watermelondb';

import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import type WorkoutTemplateExercise from '@/database/models/WorkoutTemplateExercise';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
import { fetchByIds } from '@/database/queryByIds';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import type { SubstitutionReason } from '@/utils/exerciseSubstitution';
import { parseExerciseTrackingType, trackingFields } from '@/utils/exerciseTracking';
import { handleError } from '@/utils/handleError';
import { normalizeNote } from '@/utils/noteText';
import { clampRestSeconds } from '@/utils/restTimer';
import { writeSetEffort } from '@/utils/setEffort';
import { parseSetPrescription, serializeSetPrescription } from '@/utils/setPrescription';
import {
  isDropSet,
  isFailureSet,
  isPlannedWorkoutSet,
  isWarmupSet,
  WARMUP_SET_TYPE,
} from '@/utils/workoutSetCompletion';

async function fetchSetsOfSameWorkout(logExerciseId: string): Promise<WorkoutLogSet[]> {
  const collection = database.get<WorkoutLogExercise>('workout_log_exercises');
  const logExercise = await collection.find(logExerciseId);
  const siblings = await collection
    .query(Q.where('workout_log_id', logExercise.workoutLogId), Q.where('deleted_at', Q.eq(null)))
    .fetch();

  return fetchByIds<WorkoutLogSet>(
    'workout_log_sets',
    'log_exercise_id',
    siblings.map((exercise) => exercise.id),
    Q.where('deleted_at', Q.eq(null))
  );
}

function prepareInsertedSets(
  allSets: WorkoutLogSet[],
  insertAt: number,
  now: number,
  fills: ((record: WorkoutLogSet) => void)[]
): Model[] {
  const shifted = allSets.filter((set) => set.setOrder >= insertAt);
  const baseOrders = shifted.map((set) => set.setOrder);
  const collection = database.get<WorkoutLogSet>('workout_log_sets');

  return [
    ...shifted.map((set, index) =>
      set.prepareUpdate((record) => {
        record.setOrder = baseOrders[index] + fills.length;
        record.updatedAt = now;
      })
    ),
    ...fills.map((fill, index) =>
      collection.prepareCreate((record) => {
        fill(record);
        record.setOrder = insertAt + index;
        record.createdAt = now;
        record.updatedAt = now;
      })
    ),
  ];
}

function startingSetValues(
  exerciseId: string,
  weightKg: number,
  reps: number,
  trackingType: string | null | undefined
) {
  const fields = trackingFields(parseExerciseTrackingType(trackingType));
  return {
    exerciseId,
    weightKg: fields.includes('weight') ? weightKg : 0,
    reps: fields.includes('reps') ? reps : 0,
  };
}

async function suggestStartingSet(exerciseId: string, exercise?: Exercise | null) {
  try {
    const { weightKg, reps } =
      await WorkoutTemplateService.getSuggestedWeightAndRepsForExercise(exerciseId);

    return startingSetValues(exerciseId, weightKg, reps, exercise?.trackingType);
  } catch (error) {
    handleError(error, 'WorkoutLogExerciseService.addExercises', { showSnackbar: false });

    return startingSetValues(exerciseId, 0, 10, exercise?.trackingType);
  }
}

async function trackingTypeOfExercise(
  exerciseId: string | null | undefined
): Promise<ReturnType<typeof parseExerciseTrackingType>> {
  if (!exerciseId) {
    return null;
  }

  try {
    const exercise = await database.get<Exercise>('exercises').find(exerciseId);
    return parseExerciseTrackingType(exercise?.trackingType);
  } catch {
    return null;
  }
}

export class WorkoutLogExerciseService {
  static async addExercises(workoutLogId: string, exerciseIds: string[]): Promise<void> {
    const exercises =
      exerciseIds.length > 0
        ? await database
            .get<Exercise>('exercises')
            .query(Q.where('id', Q.oneOf(exerciseIds)))
            .fetch()
        : [];
    const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
    const entries = await Promise.all(
      exerciseIds.map((exerciseId) => suggestStartingSet(exerciseId, exerciseById.get(exerciseId)))
    );
    const log = await database.get<WorkoutLog>('workout_logs').find(workoutLogId);
    await log.addAdHocExercises(entries);
  }

  static async replaceLogExercise(
    logExerciseId: string,
    newExerciseId: string,
    options: { reason: SubstitutionReason; plannedWeightKg?: number }
  ): Promise<string> {
    return database.write(async () => {
      const collection = database.get<WorkoutLogExercise>('workout_log_exercises');
      const original = await collection.find(logExerciseId);
      if (original.exerciseId === newExerciseId) {
        return original.id;
      }

      const replacementTrackingType = await trackingTypeOfExercise(newExerciseId);
      const replacementFields = replacementTrackingType
        ? trackingFields(replacementTrackingType)
        : null;

      const sets = await database
        .get<WorkoutLogSet>('workout_log_sets')
        .query(Q.where('log_exercise_id', logExerciseId), Q.where('deleted_at', Q.eq(null)))
        .fetch();
      const planned = sets.filter(isPlannedWorkoutSet);
      const hasHistory = sets.some((set) => !isPlannedWorkoutSet(set));
      if (hasHistory && !planned.length) {
        return original.id;
      }

      const siblings = hasHistory
        ? await collection
            .query(
              Q.where('workout_log_id', original.workoutLogId),
              Q.where('deleted_at', Q.eq(null)),
              Q.where('exercise_order', Q.gt(original.exerciseOrder))
            )
            .fetch()
        : [];
      const now = Date.now();
      let replacementId = original.id;
      await commitPrepared(database, [original, ...sets, ...siblings], () => {
        const operations: Model[] = [];
        const replace = (record: WorkoutLogExercise) => {
          record.exerciseId = newExerciseId;
          record.replacedExerciseId = original.replacedExerciseId ?? original.exerciseId;
          record.substitutionReason = options.reason;
          record.progressionJson = undefined;
          record.updatedAt = now;
        };

        if (hasHistory) {
          const workingSetCount = sets.filter((set) => !isWarmupSet(set)).length;
          for (const set of sets.filter((row) => !isPlannedWorkoutSet(row) && !isWarmupSet(row))) {
            const prescription = parseSetPrescription(set.prescriptionJson);
            if ((prescription?.workingSetCount ?? 0) >= workingSetCount) {
              continue;
            }

            operations.push(
              set.prepareUpdate((record) => {
                record.prescriptionJson = serializeSetPrescription({
                  ...(prescription ?? {
                    established: true,
                    plan: { weightKg: set.weight, reps: set.reps },
                    recommendation: { weightKg: set.weight, reps: set.reps },
                  }),
                  workingSetCount,
                });
                record.updatedAt = now;
              })
            );
          }

          const replacement = collection.prepareCreate((record) => {
            record.workoutLogId = original.workoutLogId;
            record.templateExerciseId = original.templateExerciseId;
            record.exerciseOrder = original.exerciseOrder + 1;
            record.groupId = original.groupId;
            record.supersetSlotId = original.supersetSlotId ?? original.id;
            record.notes = original.notes;
            record.createdAt = now;
            replace(record);
          });
          replacementId = replacement.id;
          operations.push(
            replacement,
            ...siblings.map((row) =>
              row.prepareUpdate((record) => {
                record.exerciseOrder = row.exerciseOrder + 1;
                record.updatedAt = now;
              })
            )
          );
        } else {
          // Capture the original ID before prepareUpdate mutates the cached model.
          const replacedId = original.replacedExerciseId ?? original.exerciseId;
          operations.push(
            original.prepareUpdate((record) => {
              replace(record);
              record.replacedExerciseId = replacedId;
            })
          );
        }

        operations.push(
          ...planned.map((set) =>
            set.prepareUpdate((record) => {
              record.logExerciseId = replacementId;
              if (options.plannedWeightKg !== undefined) {
                record.weight = Math.max(0, options.plannedWeightKg);
              }

              record.durationS = undefined;
              record.distanceM = undefined;
              if (replacementFields) {
                if (!replacementFields.includes('weight')) {
                  record.weight = 0;
                }

                if (!replacementFields.includes('reps')) {
                  record.reps = 0;
                }
              }

              record.prescriptionJson = undefined;
              record.adjustmentJson = undefined;
              record.updatedAt = now;
            })
          )
        );
        return operations;
      });
      return replacementId;
    });
  }

  static async saveLogExerciseNote(
    logExerciseId: string,
    note: string | null,
    options: { alsoSaveToTemplate?: boolean } = {}
  ): Promise<{ savedToTemplate: boolean }> {
    return await database.write(async () => {
      const logExercise = await database
        .get<WorkoutLogExercise>('workout_log_exercises')
        .find(logExerciseId);
      const normalized = normalizeNote(note);
      const now = Date.now();

      let templateExercise: WorkoutTemplateExercise | null = null;
      if (options.alsoSaveToTemplate && logExercise.templateExerciseId) {
        const found = await database
          .get<WorkoutTemplateExercise>('workout_template_exercises')
          .find(logExercise.templateExerciseId)
          .catch(() => null);
        templateExercise = found && !found.deletedAt ? found : null;
      }

      await database.batch(
        logExercise.prepareUpdate((record) => {
          record.notes = normalized;
          record.updatedAt = now;
        }),
        ...(templateExercise
          ? [
              templateExercise.prepareUpdate((record) => {
                record.notes = normalized;
                record.updatedAt = now;
              }),
            ]
          : [])
      );

      return { savedToTemplate: templateExercise !== null };
    });
  }

  static async addWarmupSets(
    logExerciseId: string,
    warmups: readonly { weightKg: number; reps: number }[],
    options: { restTimeAfter?: number } = {}
  ): Promise<number> {
    if (warmups.length === 0) {
      return 0;
    }

    return await database.write(async () => {
      const allSets = await fetchSetsOfSameWorkout(logExerciseId);
      const own = allSets.filter((set) => set.logExerciseId === logExerciseId);
      if (own.some(isWarmupSet)) {
        return 0;
      }

      const anchor = own
        .filter((set) => isPlannedWorkoutSet(set) && !isWarmupSet(set))
        .sort((a, b) => a.setOrder - b.setOrder)[0];
      if (!anchor) {
        return 0;
      }

      const count = warmups.length;
      const anchorOrder = anchor.setOrder;
      const anchorRestTimeAfter = anchor.restTimeAfter;
      const now = Date.now();

      await commitPrepared(
        database,
        allSets.filter((set) => set.setOrder >= anchorOrder),
        () =>
          prepareInsertedSets(
            allSets,
            anchorOrder,
            now,
            warmups.map((warmup) => (record: WorkoutLogSet) => {
              record.logExerciseId = logExerciseId;
              record.reps = warmup.reps;
              record.weight = warmup.weightKg;
              record.partials = 0;
              record.restTimeAfter = options.restTimeAfter ?? anchorRestTimeAfter;
              writeSetEffort(record, null);
              record.completionStatus = 'planned';
              record.setType = WARMUP_SET_TYPE;
              record.prescriptionJson = serializeSetPrescription({
                plan: { weightKg: warmup.weightKg, reps: warmup.reps },
                recommendation: { weightKg: warmup.weightKg, reps: warmup.reps },
                warmupButton: true,
              });
            })
          )
      );

      return count;
    });
  }

  static async addSet(logExerciseId: string): Promise<boolean> {
    return await database.write(async () => {
      const allSets = await fetchSetsOfSameWorkout(logExerciseId);
      const own = allSets
        .filter((set) => set.logExerciseId === logExerciseId)
        .sort((a, b) => a.setOrder - b.setOrder);
      const source = own.filter((set) => !isWarmupSet(set)).at(-1) ?? own.at(-1);
      if (!source) {
        return false;
      }

      const logExercise = await database
        .get<WorkoutLogExercise>('workout_log_exercises')
        .find(logExerciseId)
        .catch(() => null);
      const trackingType = await trackingTypeOfExercise(logExercise?.exerciseId);
      const fields = trackingType ? trackingFields(trackingType) : null;
      const now = Date.now();
      const insertAt = own[own.length - 1].setOrder + 1;
      const { durationS, distanceM, reps, weight, restTimeAfter, repsInReserve, rirRecorded } =
        source;
      const nextWeight = fields && !fields.includes('weight') ? 0 : weight;
      const nextReps = fields && !fields.includes('reps') ? 0 : reps;
      const nextDurationS = fields && !fields.includes('duration') ? undefined : durationS;
      const nextDistanceM = fields && !fields.includes('distance') ? undefined : distanceM;
      const setType =
        isWarmupSet(source) || isDropSet(source) || isFailureSet(source)
          ? 'normal'
          : source.setType;
      const isUntouched = isPlannedWorkoutSet(source);
      const prescription = parseSetPrescription(source.prescriptionJson);
      const values = { weightKg: nextWeight, reps: nextReps };
      const typed = (value: { weightKg: number; reps: number }) =>
        fields
          ? {
              weightKg: fields.includes('weight') ? value.weightKg : 0,
              reps: fields.includes('reps') ? value.reps : 0,
            }
          : value;

      await commitPrepared(
        database,
        allSets.filter((set) => set.setOrder >= insertAt),
        () =>
          prepareInsertedSets(allSets, insertAt, now, [
            (record) => {
              record.logExerciseId = logExerciseId;
              record.reps = nextReps;
              record.weight = nextWeight;
              record.durationS = nextDurationS;
              record.distanceM = nextDistanceM;
              record.partials = 0;
              record.restTimeAfter = restTimeAfter;
              if (isUntouched) {
                record.repsInReserve = repsInReserve;
                record.rirRecorded = rirRecorded;
              } else {
                writeSetEffort(record, null);
              }

              record.completionStatus = 'planned';
              record.setType = setType;
              record.prescriptionJson = serializeSetPrescription({
                plan: typed(prescription?.plan ?? values),
                recommendation: typed(prescription?.recommendation ?? values),
                planRepsInReserve:
                  fields && !fields.includes('reps') ? undefined : prescription?.planRepsInReserve,
                extra: true,
              });
            },
          ])
      );

      return true;
    });
  }

  static async setPendingRest(logExerciseId: string, seconds: number): Promise<number> {
    const restTimeAfter = clampRestSeconds(seconds);
    return await database.write(async () => {
      const sets = await database
        .get<WorkoutLogSet>('workout_log_sets')
        .query(Q.where('log_exercise_id', logExerciseId), Q.where('deleted_at', Q.eq(null)))
        .fetch();
      const pending = sets.filter((set) => isPlannedWorkoutSet(set) && !isWarmupSet(set));
      const now = Date.now();
      await commitPrepared(database, pending, () =>
        pending.map((set) =>
          set.prepareUpdate((record) => {
            record.restTimeAfter = restTimeAfter;
            record.updatedAt = now;
          })
        )
      );

      return pending.length;
    });
  }

  static async removeSet(setId: string): Promise<boolean> {
    return await database.write(async () => {
      const collection = database.get<WorkoutLogSet>('workout_log_sets');
      const set = await collection.find(setId);
      if (set.deletedAt) {
        return false;
      }

      const siblings = await collection
        .query(Q.where('log_exercise_id', set.logExerciseId), Q.where('deleted_at', Q.eq(null)))
        .fetch();
      if (siblings.length <= 1) {
        return false;
      }

      const now = Date.now();
      const removedPrescription = parseSetPrescription(set.prescriptionJson);
      const adjustsPrescription =
        isPlannedWorkoutSet(set) && !isWarmupSet(set) && !removedPrescription?.extra;
      await commitPrepared(database, [set, ...siblings], () => {
        const operations: Model[] = [prepareSoftDelete(set, now)];
        if (adjustsPrescription) {
          for (const sibling of siblings) {
            if (sibling.id === set.id) {
              continue;
            }

            const prescription = parseSetPrescription(sibling.prescriptionJson);
            if (!prescription || prescription.workingSetCount === undefined) {
              continue;
            }

            const remaining = prescription.workingSetCount - 1;
            const { workingSetCount: _dropped, ...rest } = prescription;
            operations.push(
              sibling.prepareUpdate((record) => {
                record.prescriptionJson =
                  remaining > 0
                    ? serializeSetPrescription({ ...rest, workingSetCount: remaining })
                    : serializeSetPrescription(rest);
                record.updatedAt = now;
              })
            );
          }
        }

        return operations;
      });
      return true;
    });
  }

  static async removePlannedWarmupSets(logExerciseId: string): Promise<number> {
    return await database.write(async () => {
      const sets = await database
        .get<WorkoutLogSet>('workout_log_sets')
        .query(Q.where('log_exercise_id', logExerciseId), Q.where('deleted_at', Q.eq(null)))
        .fetch();
      const planned = sets.filter((set) => isWarmupSet(set) && isPlannedWorkoutSet(set));
      if (planned.length === 0) {
        return 0;
      }

      const now = Date.now();
      await database.batch(...planned.map((set) => prepareSoftDelete(set, now)));
      return planned.length;
    });
  }
}
