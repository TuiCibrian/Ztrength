import type { RecordKind } from '@/utils/exerciseRecords';
import {
  estimated1RMKg,
  type ExerciseTrackingType,
  parseExerciseTrackingType,
  recordWeightKg,
  resolvedTrackingType,
  type TrackingContext,
  type TrackingExercise,
  trackingFields,
  type TrackingValues,
  type WeightFieldKind,
  weightFieldKind,
} from '@/utils/exerciseTracking';
import { isPerformedWorkoutSet, isWorkingSet } from '@/utils/workoutSetCompletion';

import { isStrengthWorkout, workoutDay } from './day';
import { collectExerciseRecords, type ExerciseRecord } from './records';
import type { StatsExercise, StatsSet, StatsWorkout } from './types';
import { enrichSetsWithExercise, shownVolumeKg } from './volume';

export type ExerciseMeasure =
  'topWeight' | 'estimated1RM' | 'volume' | 'reps' | 'duration' | 'distance';

export const EXERCISE_MEASURE_ORDER: readonly ExerciseMeasure[] = [
  'topWeight',
  'estimated1RM',
  'volume',
  'reps',
  'duration',
  'distance',
];

export type ExerciseSeriesPoint = {
  date: number;
  day: number;
  workoutId: string;
  value: number;
};

export type ExerciseSeries = Partial<Record<ExerciseMeasure, ExerciseSeriesPoint[]>>;

export type ExerciseHistorySet = {
  id: string;
  workoutId: string;
  date: number;
  day: number;
  setOrder: number | null;
  weight: number;
  reps: number;
  durationS: number | null;
  distanceM: number | null;
  setType: string;
  recordKinds: RecordKind[];
};

export type ExerciseHistoryWorkout = {
  workoutId: string;
  date: number;
  sets: ExerciseHistorySet[];
};

export type ExerciseHistoryDay = {
  day: number;
  date: number;
  sets: ExerciseHistorySet[];
  workouts: ExerciseHistoryWorkout[];
};

export type BestRepWeight = {
  reps: number;
  weight: number;
  effectiveLoadKg: number;
  date: number;
  day: number;
  workoutId: string;
  setId: string;
};

export type ExerciseBestSet = {
  weight: number;
  reps: number;
  durationS: number | null;
  distanceM: number | null;
  date: number;
  day: number;
  workoutId: string;
  setId: string;
};

export type ExerciseBestWeight = ExerciseBestSet & {
  effectiveLoadKg: number;
};

export type ExerciseBests = {
  topWeight: ExerciseBestWeight | null;
  estimated1RM: { valueKg: number; set: ExerciseBestSet } | null;
  bestSetVolume: { volumeKg: number; set: ExerciseBestSet } | null;
  bestDayVolume: { volumeKg: number; day: number; date: number } | null;
  reps: { reps: number; set: ExerciseBestSet } | null;
  duration: { durationS: number; set: ExerciseBestSet } | null;
  distance: { distanceM: number; set: ExerciseBestSet } | null;
};

export type ExerciseStats = {
  exerciseId: string;
  exerciseName: string;
  trackingType: ExerciseTrackingType | null;
  weightKind: WeightFieldKind;
  measures: ExerciseMeasure[];
  series: ExerciseSeries;
  records: ExerciseRecord[];
  bestByReps: BestRepWeight[];
  bests: ExerciseBests;
  days: ExerciseHistoryDay[];
  workoutCount: number;
  setCount: number;
};

export type ExerciseStatsInput = {
  exercise: StatsExercise;
  workouts: readonly StatsWorkout[];
  context?: TrackingContext;
};

type Occurrence = {
  workout: StatsWorkout;
  sets: StatsSet[];
};

function finite(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function valuesOf(set: StatsSet): TrackingValues {
  return {
    weight: set.weight,
    reps: set.reps,
    durationS: set.durationS,
    distanceM: set.distanceM,
    repsInReserve: set.repsInReserve,
  };
}

function sortSets(sets: readonly StatsSet[]): StatsSet[] {
  return sets
    .map((set, index) => ({ set, index }))
    .sort(
      (a, b) =>
        finite(a.set.setOrder) - finite(b.set.setOrder) ||
        finite(a.set.createdAt) - finite(b.set.createdAt) ||
        a.index - b.index
    )
    .map(({ set }) => set);
}

function collectOccurrences(
  exerciseId: string,
  workouts: readonly StatsWorkout[],
  include: (set: StatsSet) => boolean
): Occurrence[] {
  const orderedWorkouts = workouts
    .filter(isStrengthWorkout)
    .sort((a, b) => a.startedAt - b.startedAt || a.id.localeCompare(b.id));
  const occurrences: Occurrence[] = [];

  for (const workout of orderedWorkouts) {
    const sets: StatsSet[] = [];
    for (const block of workout.exercises) {
      if (block.exerciseId !== exerciseId) {
        continue;
      }

      for (const set of block.sets) {
        if (include(set)) {
          sets.push(set);
        }
      }
    }

    if (sets.length > 0) {
      occurrences.push({ workout, sets: sortSets(sets) });
    }
  }

  return occurrences;
}

function measuresForExercise(trackingType: TrackingExercise['trackingType']): ExerciseMeasure[] {
  const fields = trackingFields(trackingType);
  const allowed = new Set<ExerciseMeasure>();
  if (fields.includes('weight')) {
    allowed.add('topWeight');
  }

  if (fields.includes('reps')) {
    allowed.add('estimated1RM');
    allowed.add('volume');
    allowed.add('reps');
  }

  if (fields.includes('duration')) {
    allowed.add('duration');
  }

  if (fields.includes('distance')) {
    allowed.add('distance');
  }

  return EXERCISE_MEASURE_ORDER.filter((measure) => allowed.has(measure));
}

function weightScore(exercise: TrackingExercise, set: StatsSet, context: TrackingContext): number {
  const assisted = parseExerciseTrackingType(exercise.trackingType) === 'bodyweight_assisted';
  const bodyWeight = context.bodyWeightKg;
  const knownBodyWeight =
    typeof bodyWeight === 'number' && Number.isFinite(bodyWeight) && bodyWeight > 0;
  if (assisted && !knownBodyWeight) {
    return -finite(set.weight);
  }

  return recordWeightKg(exercise, valuesOf(set), context);
}

export function exerciseStats({
  exercise,
  workouts,
  context = {},
}: ExerciseStatsInput): ExerciseStats {
  const trackingType = parseExerciseTrackingType(exercise.trackingType);
  const measures = measuresForExercise(trackingType);
  const occurrences = collectOccurrences(exercise.id, workouts, isWorkingSet);
  const historyOccurrences = collectOccurrences(exercise.id, workouts, isPerformedWorkoutSet);
  const series: ExerciseSeries = {};
  for (const measure of measures) {
    series[measure] = [];
  }

  const dayVolumes = new Map<number, { volumeKg: number; date: number }>();
  let bestTopWeight: ExerciseBestWeight | null = null;
  let bestEstimated1RM: { valueKg: number; set: ExerciseBestSet } | null = null;
  let bestSetVolume: { volumeKg: number; set: ExerciseBestSet } | null = null;
  let bestReps: { reps: number; set: ExerciseBestSet } | null = null;
  let bestDuration: { durationS: number; set: ExerciseBestSet } | null = null;
  let bestDistance: { distanceM: number; set: ExerciseBestSet } | null = null;

  for (const occurrence of occurrences) {
    const { workout, sets: allSets } = occurrence;
    const sets =
      trackingType === null
        ? allSets
        : allSets.filter((set) => resolvedTrackingType(trackingType, valuesOf(set)) !== null);
    if (sets.length === 0) {
      continue;
    }

    const date = workout.startedAt;
    const day = workoutDay(workout);
    const push = (measure: ExerciseMeasure, value: number) => {
      series[measure]!.push({ date, day, workoutId: workout.id, value });
    };

    const bestSetOf = (set: StatsSet): ExerciseBestSet => ({
      weight: finite(set.weight),
      reps: finite(set.reps),
      durationS:
        typeof set.durationS === 'number' && Number.isFinite(set.durationS) ? set.durationS : null,
      distanceM:
        typeof set.distanceM === 'number' && Number.isFinite(set.distanceM) ? set.distanceM : null,
      date,
      day,
      workoutId: workout.id,
      setId: set.id,
    });

    if (measures.includes('topWeight')) {
      let bestScore = -Infinity;
      let bestWeight = 0;
      let bestWeightSet: StatsSet | null = null;
      for (const set of sets) {
        const score = weightScore(exercise, set, context);
        if (score > bestScore) {
          bestScore = score;
          bestWeight = finite(set.weight);
          bestWeightSet = set;
        }
      }

      if (bestWeightSet && (!bestTopWeight || bestScore >= bestTopWeight.effectiveLoadKg)) {
        bestTopWeight = {
          ...bestSetOf(bestWeightSet),
          effectiveLoadKg: bestScore,
        };
      }

      push('topWeight', bestWeight);
    }

    if (measures.includes('estimated1RM')) {
      let best = 0;
      let bestSet: StatsSet | null = null;
      for (const set of sets) {
        const value = estimated1RMKg(exercise, valuesOf(set), context);
        if (bestSet === null || value > best) {
          best = value;
          bestSet = set;
        }
      }

      if (bestSet && (!bestEstimated1RM || best >= bestEstimated1RM.valueKg)) {
        bestEstimated1RM = { valueKg: best, set: bestSetOf(bestSet) };
      }

      push('estimated1RM', best);
    }

    if (measures.includes('volume')) {
      const occurrenceVolumeKg = shownVolumeKg(enrichSetsWithExercise(exercise, sets), context);
      push('volume', occurrenceVolumeKg);
      const previousDay = dayVolumes.get(day);
      if (previousDay) {
        dayVolumes.set(day, {
          volumeKg: previousDay.volumeKg + occurrenceVolumeKg,
          date: Math.max(previousDay.date, date),
        });
      } else {
        dayVolumes.set(day, { volumeKg: occurrenceVolumeKg, date });
      }

      for (const set of sets) {
        const volumeKg = shownVolumeKg(enrichSetsWithExercise(exercise, [set]), context);
        if (!bestSetVolume || volumeKg >= bestSetVolume.volumeKg) {
          bestSetVolume = { volumeKg, set: bestSetOf(set) };
        }
      }
    }

    if (measures.includes('reps')) {
      let best = 0;
      for (const set of sets) {
        const reps = finite(set.reps);
        if (reps > best) {
          best = reps;
        }

        if (reps > 0 && (!bestReps || reps >= bestReps.reps)) {
          bestReps = { reps, set: bestSetOf(set) };
        }
      }

      push('reps', best);
    }

    if (measures.includes('duration')) {
      let best = 0;
      for (const set of sets) {
        const durationS = finite(set.durationS);
        if (durationS > best) {
          best = durationS;
        }

        if (durationS > 0 && (!bestDuration || durationS >= bestDuration.durationS)) {
          bestDuration = { durationS, set: bestSetOf(set) };
        }
      }

      push('duration', best);
    }

    if (measures.includes('distance')) {
      let best = 0;
      for (const set of sets) {
        const distanceM = finite(set.distanceM);
        if (distanceM > best) {
          best = distanceM;
        }

        if (distanceM > 0 && (!bestDistance || distanceM >= bestDistance.distanceM)) {
          bestDistance = { distanceM, set: bestSetOf(set) };
        }
      }

      push('distance', best);
    }
  }

  let bestDayVolume: ExerciseBests['bestDayVolume'] = null;
  for (const [day, entry] of dayVolumes) {
    if (
      !bestDayVolume ||
      entry.volumeKg > bestDayVolume.volumeKg ||
      (entry.volumeKg === bestDayVolume.volumeKg && day > bestDayVolume.day)
    ) {
      bestDayVolume = { volumeKg: entry.volumeKg, day, date: entry.date };
    }
  }

  const bests: ExerciseBests = {
    topWeight: bestTopWeight,
    estimated1RM: bestEstimated1RM,
    bestSetVolume,
    bestDayVolume,
    reps: bestReps,
    duration: bestDuration,
    distance: bestDistance,
  };

  const records = collectExerciseRecords(workouts, context).get(exercise.id) ?? [];
  const fields = trackingFields(trackingType);
  const bestByReps: BestRepWeight[] = [];
  if (fields.includes('weight') && fields.includes('reps')) {
    const best = new Map<
      number,
      {
        score: number;
        weight: number;
        effectiveLoadKg: number;
        date: number;
        day: number;
        workoutId: string;
        setId: string;
      }
    >();
    for (const occurrence of occurrences) {
      const { workout, sets } = occurrence;
      const day = workoutDay(workout);
      for (const set of sets) {
        const reps = finite(set.reps);
        if (!Number.isInteger(reps) || reps <= 0) {
          continue;
        }

        const score = weightScore(exercise, set, context);
        const existing = best.get(reps);
        if (!existing || score > existing.score) {
          best.set(reps, {
            score,
            weight: finite(set.weight),
            effectiveLoadKg: recordWeightKg(exercise, valuesOf(set), context),
            date: workout.startedAt,
            day,
            workoutId: workout.id,
            setId: set.id,
          });
        }
      }
    }

    for (const [reps, entry] of [...best.entries()].sort((a, b) => a[0] - b[0])) {
      bestByReps.push({
        reps,
        weight: entry.weight,
        effectiveLoadKg: entry.effectiveLoadKg,
        date: entry.date,
        day: entry.day,
        workoutId: entry.workoutId,
        setId: entry.setId,
      });
    }
  }

  const recordKindsBySetId = new Map<string, RecordKind[]>();
  for (const record of records) {
    if (record.setId) {
      recordKindsBySetId.set(record.setId, record.kinds);
    }
  }

  const daysByDay = new Map<number, ExerciseHistoryDay>();
  for (const occurrence of historyOccurrences) {
    const { workout, sets } = occurrence;
    const day = workoutDay(workout);
    let entry = daysByDay.get(day);
    if (!entry) {
      entry = { day, date: workout.startedAt, sets: [], workouts: [] };
      daysByDay.set(day, entry);
    } else if (workout.startedAt > entry.date) {
      entry.date = workout.startedAt;
    }

    const historySets = sets.map((set): ExerciseHistorySet => ({
      id: set.id,
      workoutId: workout.id,
      date: workout.startedAt,
      day,
      setOrder: typeof set.setOrder === 'number' ? set.setOrder : null,
      weight: finite(set.weight),
      reps: finite(set.reps),
      durationS: set.durationS ?? null,
      distanceM: set.distanceM ?? null,
      setType: set.setType ?? 'normal',
      recordKinds: recordKindsBySetId.get(set.id) ?? [],
    }));
    entry.sets.push(...historySets);
    entry.workouts.push({
      workoutId: workout.id,
      date: workout.startedAt,
      sets: historySets,
    });
  }

  const days = [...daysByDay.values()].sort((a, b) => b.day - a.day);

  return {
    exerciseId: exercise.id,
    exerciseName: exercise.name || exercise.id,
    trackingType,
    weightKind: weightFieldKind(trackingType),
    measures,
    series,
    records,
    bestByReps,
    bests,
    days,
    workoutCount: occurrences.length,
    setCount: occurrences.reduce((sum, occurrence) => sum + occurrence.sets.length, 0),
  };
}
