import type { MuscleGroupKey } from '@/utils/trainingStats/muscles';
import type { StatsPeriod } from '@/utils/trainingStats/periods';

export const MUSCLE_GROUP_LABEL_KEYS: Record<MuscleGroupKey, string> = {
  chest: 'workout.muscleGroups.chest',
  back: 'workout.muscleGroups.back',
  shoulders: 'workout.muscleGroups.shoulders',
  legs: 'workout.muscleGroups.legs',
  arms: 'workout.muscleGroups.arms',
  abs: 'workout.muscleGroups.abs',
};

export const MUSCLE_PERIOD_LABEL_KEYS: Record<StatsPeriod, string> = {
  '30d': 'muscleSets.period.30d',
  '3m': 'muscleSets.period.3m',
  '1y': 'muscleSets.period.1y',
  all: 'muscleSets.period.all',
};
