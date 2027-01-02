import {
  deriveExerciseRecordSets,
  type PersonalRecord,
  type RecordKind,
  type RecordSetInput,
  type RecordSetValues,
  toPersonalRecord,
} from '@/utils/exerciseRecords';
import type { ExerciseTrackingType, TrackingContext } from '@/utils/exerciseTracking';

import { isStrengthWorkout, workoutDay } from './day';
import type { StatsExercise, StatsSet, StatsWorkout } from './types';

export type ExerciseRecord = Omit<PersonalRecord, 'trackingType'> & {
  trackingType: ExerciseTrackingType | null;
  workoutId: string;
  date: number;
  day: number;
  workoutName?: string;
  kinds: RecordKind[];
  newSet: RecordSetValues;
  previousSet: RecordSetValues;
};

function finite(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function toRecordSetInput(set: StatsSet, workoutStartedAt: number): RecordSetInput {
  return {
    id: set.id,
    weight: set.weight,
    reps: set.reps,
    durationS: set.durationS,
    distanceM: set.distanceM,
    repsInReserve: set.repsInReserve,
    setType: set.setType,
    completionStatus: set.completionStatus,
    setOrder: set.setOrder,
    createdAt: set.createdAt,
    workoutStartedAt,
  };
}

function compareSetOrder(a: RecordSetInput, b: RecordSetInput): number {
  return finite(a.setOrder) - finite(b.setOrder) || finite(a.createdAt) - finite(b.createdAt);
}

export function collectExerciseRecords(
  workouts: readonly StatsWorkout[],
  context: TrackingContext = {}
): Map<string, ExerciseRecord[]> {
  const orderedWorkouts = workouts
    .filter(isStrengthWorkout)
    .sort((a, b) => a.startedAt - b.startedAt || a.id.localeCompare(b.id));
  const historyByExercise = new Map<string, RecordSetInput[]>();
  const recordsByExercise = new Map<string, ExerciseRecord[]>();

  for (const workout of orderedWorkouts) {
    const setsByExercise = new Map<string, { exercise: StatsExercise; sets: RecordSetInput[] }>();
    for (const block of workout.exercises) {
      const entry = setsByExercise.get(block.exerciseId) ?? {
        exercise: { ...block.exercise, id: block.exerciseId },
        sets: [],
      };
      if (block.exercise.name) {
        entry.exercise.name = block.exercise.name;
      }

      for (const set of block.sets) {
        entry.sets.push(toRecordSetInput(set, workout.startedAt));
      }

      setsByExercise.set(block.exerciseId, entry);
    }

    for (const [exerciseId, { exercise, sets }] of setsByExercise) {
      if (sets.length === 0) {
        continue;
      }

      const history = historyByExercise.get(exerciseId) ?? [];
      const recordContext = {
        bodyWeightKg: context.bodyWeightKg,
        countBoth: context.countBothExerciseIds?.has(exerciseId) === true,
      };
      const records = deriveExerciseRecordSets({
        exercise,
        historySets: history,
        currentSets: sets,
        context: recordContext,
      });

      if (records.size > 0) {
        const ordered = sets
          .map((set, index) => ({ set, index }))
          .sort((a, b) => compareSetOrder(a.set, b.set) || a.index - b.index)
          .map(({ set }) => set);
        const output = recordsByExercise.get(exerciseId) ?? [];
        for (const set of ordered) {
          const record = records.get(set.id);
          if (!record) {
            continue;
          }

          const base = toPersonalRecord({
            record,
            exercise,
            exerciseId,
            exerciseName: exercise.name || exerciseId,
            context: recordContext,
          });
          output.push({
            ...base,
            trackingType: record.trackingType,
            workoutId: workout.id,
            date: workout.startedAt,
            day: workoutDay(workout),
            ...(workout.name ? { workoutName: workout.name } : {}),
            kinds: record.kinds,
            newSet: record.newSet,
            previousSet: record.previousSet,
          });
        }

        recordsByExercise.set(exerciseId, output);
      }

      historyByExercise.set(exerciseId, [...history, ...sets]);
    }
  }

  return recordsByExercise;
}
