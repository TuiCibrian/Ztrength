import type { EquipmentType, Gender } from '@/database/models';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';

import {
  calculate1RM,
  calculateAverage1RM,
  estimated1RMKg,
  type ExerciseTrackingType,
  type FormulaType,
  storedVolumeKg,
  type TrackingValues,
} from './exerciseTracking';
import { roundToDecimalPlaces } from './roundDecimal';
import {
  isPerformedWorkoutSet,
  isWarmupSet,
  type WorkoutSetCompletionStatus,
} from './workoutSetCompletion';

export { calculate1RM, calculateAverage1RM };
export type { FormulaType };

export type WorkoutSetInput = Pick<WorkoutLogSet, 'weight' | 'reps' | 'repsInReserve'> & {
  durationS?: number | null;
  distanceM?: number | null;
};

export type ExerciseVolumeData = {
  equipmentType?: EquipmentType | string;
  trackingType?: ExerciseTrackingType | null;
};

export interface ExerciseWithSets {
  exercise: ExerciseVolumeData;
  sets: WorkoutSetInput[];
}

export type TrackedSetValues = {
  weight?: number | null;
  reps?: number | null;
  repsInReserve?: number | null;
  durationS?: number | null;
  distanceM?: number | null;
};

export function calculateSetVolume(
  weight: number,
  reps: number,
  repsInReserve: number | undefined,
  equipmentType: string | undefined,
  bodyWeightKg: number,
  trackingType: ExerciseTrackingType | null = null
): number {
  return roundToDecimalPlaces(
    storedVolumeKg(
      { equipmentType, trackingType },
      { weight, reps, repsInReserve },
      { bodyWeightKg }
    )
  );
}

export function calculateTrackedSetVolume(
  set: TrackedSetValues,
  exercise: ExerciseVolumeData,
  bodyWeightKg: number
): number {
  return roundToDecimalPlaces(storedVolumeKg(exercise, set as TrackingValues, { bodyWeightKg }));
}

export function calculateExerciseVolume(
  sets: WorkoutSetInput[],
  exercise: ExerciseVolumeData,
  bodyWeightKg: number
): number {
  let total = 0;
  for (const set of sets) {
    total += storedVolumeKg(exercise, set as TrackingValues, { bodyWeightKg });
  }

  return roundToDecimalPlaces(total);
}

export function calculateWorkoutVolume(
  exercises: ExerciseWithSets[],
  bodyWeightKg: number = 0
): number {
  let totalVolume = 0;

  for (const { exercise, sets } of exercises) {
    const exerciseData = {
      equipmentType: exercise?.equipmentType,
      trackingType: exercise?.trackingType,
    };

    for (const set of sets) {
      totalVolume += storedVolumeKg(exerciseData, set as TrackingValues, { bodyWeightKg });
    }
  }

  return roundToDecimalPlaces(totalVolume);
}

export function calculateSessionVolumeFromSets(
  sets: {
    exerciseId?: string;
    weight?: number;
    reps?: number;
    repsInReserve?: number;
    durationS?: number | null;
    distanceM?: number | null;
    completionStatus?: WorkoutSetCompletionStatus | null;
    setType?: string | null;
  }[],
  exerciseById: Map<string, ExerciseVolumeData>,
  bodyWeightKg: number,
  options?: { onlyCompletedSets?: boolean }
): number {
  const working = sets.filter((s) => !isWarmupSet(s));
  const list = options?.onlyCompletedSets ? working.filter(isPerformedWorkoutSet) : working;
  const byExercise = new Map<string, typeof list>();
  for (const s of list) {
    const id = s.exerciseId ?? '';
    if (!byExercise.has(id)) {
      byExercise.set(id, []);
    }

    byExercise.get(id)!.push(s);
  }

  const parts: ExerciseWithSets[] = [];
  for (const [exerciseId, exerciseSets] of byExercise) {
    const ex = exerciseById.get(exerciseId);
    parts.push({
      exercise: { equipmentType: ex?.equipmentType, trackingType: ex?.trackingType },
      sets: exerciseSets.map((s) => ({
        weight: s.weight ?? 0,
        reps: s.reps ?? 0,
        repsInReserve: s.repsInReserve ?? 0,
        durationS: s.durationS,
        distanceM: s.distanceM,
      })),
    });
  }

  return calculateWorkoutVolume(parts, bodyWeightKg);
}

export function calculatePreviewVolumeFromTemplateSets(
  templateSets: {
    exerciseId?: string;
    targetReps?: number;
    targetWeight?: number;
    targetDurationS?: number | null;
    targetDistanceM?: number | null;
    setType?: string | null;
  }[],
  exerciseById: Map<string, ExerciseVolumeData>,
  bodyWeightKg: number
): number {
  const byExercise = new Map<string, typeof templateSets>();
  for (const s of templateSets.filter((set) => !isWarmupSet(set))) {
    const id = s.exerciseId ?? '';
    if (!byExercise.has(id)) {
      byExercise.set(id, []);
    }

    byExercise.get(id)!.push(s);
  }

  const parts: ExerciseWithSets[] = [];
  for (const [exerciseId, exerciseSets] of byExercise) {
    const ex = exerciseById.get(exerciseId);
    parts.push({
      exercise: { equipmentType: ex?.equipmentType, trackingType: ex?.trackingType },
      sets: exerciseSets.map((s) => ({
        weight: s.targetWeight ?? 0,
        reps: s.targetReps ?? 0,
        repsInReserve: 0,
        durationS: s.targetDurationS,
        distanceM: s.targetDistanceM,
      })),
    });
  }

  return calculateWorkoutVolume(parts, bodyWeightKg);
}

export function calculateEstimated1RMForSet(
  weight: number,
  reps: number,
  repsInReserve: number | undefined,
  equipmentType: string | undefined,
  bodyWeightKg: number,
  trackingType: ExerciseTrackingType | null = null,
  values?: { durationS?: number | null; distanceM?: number | null }
): number {
  return estimated1RMKg(
    { equipmentType, trackingType },
    { weight, reps, repsInReserve, durationS: values?.durationS, distanceM: values?.distanceM },
    { bodyWeightKg }
  );
}

export function calculateTracked1RM(
  set: TrackedSetValues,
  exercise: ExerciseVolumeData,
  bodyWeightKg: number
): number {
  return estimated1RMKg(exercise, set as TrackingValues, { bodyWeightKg });
}

export function calculateWeightForTargetRIR(
  oneRM: number,
  targetReps: number,
  targetRIR: number
): number {
  const multiplier = calculateAverage1RM(1, targetReps, targetRIR);
  if (multiplier === 0) {
    return 0;
  }

  return oneRM / multiplier;
}

export function calculateRepsForTargetRIR(
  oneRM: number,
  targetWeight: number,
  targetRIR: number
): number {
  if (targetWeight <= 0 || oneRM <= 0 || targetWeight >= oneRM) {
    return 1;
  }

  let lo = 1;
  let hi = 50;

  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (calculateAverage1RM(targetWeight, mid, 0) < oneRM) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }

  return Math.max(1, lo - targetRIR);
}

/**
 * Estimates NET calories burned from daily steps.
 *
 * Updates from previous version:
 * 1. Converts to Net Energy Expenditure (NEE) instead of Gross Energy (GEE)
 *    to prevent double-counting calories if the user also tracks Basal Metabolic Rate (BMR).
 * 2. Eliminates the "Cadence Paradox": By isolating the horizontal work component of the
 *    ACSM equation (0.1 * speed), the 'duration' mathematically cancels out.
 *    Net Calories = (0.1 * distance * weight) / 200. This removes the need to guess cadence.
 *
 * Key Sources:
 * - Stride Length Estimation (0.415 / 0.413 ratios):
 *   Pratama et al. (2012) & Hoover et al. (2017)
 *   https://www.mdpi.com/2072-4292/11/1/55
 *   https://pmc.ncbi.nlm.nih.gov/articles/PMC9646807/
 * - ACSM Metabolic Equations (Net Energy calculation):
 *   American College of Sports Medicine Guidelines
 *   https://www.scribd.com/document/811373428/ecuaciones-acsm
 */
export function calculateCaloriesBurnedBySteps(
  steps: number,
  gender: Gender,
  weightKg: number,
  heightCm: number
): number {
  if (steps <= 0 || weightKg <= 0 || heightCm <= 0) {
    return 0;
  }

  let strideFactor = 0.414;
  if (gender === 'male') {
    strideFactor = 0.415;
  } else if (gender === 'female') {
    strideFactor = 0.413;
  }

  const strideLengthMeters = (heightCm * strideFactor) / 100;
  const distanceMeters = steps * strideLengthMeters;

  const netCalories = (0.1 * distanceMeters * weightKg) / 200;

  return roundToDecimalPlaces(netCalories);
}
