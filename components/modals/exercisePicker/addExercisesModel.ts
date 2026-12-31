import type { EquipmentType, MuscleGroup } from '@/database/models/Exercise';
import type { MuscleGroupFilterId } from '@/database/models/muscleGroupFamily';

export const RECENT_EXERCISE_LIMIT = 5;

export const MUSCLE_LABEL_KEYS: Record<MuscleGroup, string> = {
  abdomen: 'workout.muscleGroups.abdomen',
  abs: 'workout.muscleGroups.abs',
  arms: 'workout.muscleGroups.arms',
  back: 'workout.muscleGroups.back',
  biceps: 'workout.muscleGroups.biceps',
  calves: 'workout.muscleGroups.calves',
  cardio: 'workout.muscleGroups.cardio',
  chest: 'workout.muscleGroups.chest',
  core: 'workout.muscleGroups.core',
  forearms: 'workout.muscleGroups.forearms',
  full_body: 'workout.muscleGroups.fullBody',
  glutes: 'workout.muscleGroups.glutes',
  hamstrings: 'workout.muscleGroups.hamstrings',
  legs: 'workout.muscleGroups.legs',
  other: 'workout.muscleGroups.other',
  quads: 'workout.muscleGroups.quads',
  shoulders: 'workout.muscleGroups.shoulders',
  triceps: 'workout.muscleGroups.triceps',
};

export const MUSCLE_FILTER_KEYS: Record<MuscleGroupFilterId, string> = {
  chest: 'workout.muscleGroups.chest',
  back: 'workout.muscleGroups.back',
  shoulders: 'workout.muscleGroups.shoulders',
  arms: 'workout.muscleGroups.arms',
  core: 'workout.muscleGroups.core',
  legs: 'workout.muscleGroups.legs',
  glutes: 'workout.muscleGroups.glutes',
  full_body: 'workout.muscleGroups.fullBody',
  cardio: 'workout.muscleGroups.cardio',
  other: 'workout.muscleGroups.other',
};

export const EQUIPMENT_FILTER_IDS = [
  'barbell',
  'dumbbell',
  'plate_machine',
  'cable',
  'smith_machine',
  'bodyweight',
  'kettlebell',
  'resistance_band',
  'medicine_ball',
  'cardio',
  'other',
] as const satisfies readonly EquipmentType[];

export type EquipmentFilterId = (typeof EQUIPMENT_FILTER_IDS)[number];

export const EQUIPMENT_FILTER_KEYS: Record<EquipmentFilterId, string> = {
  barbell: 'exercises.equipmentTypes.barbell',
  dumbbell: 'exercises.equipmentTypes.dumbbell',
  plate_machine: 'exercises.equipmentTypes.plate_machine',
  cable: 'exercises.equipmentTypes.cable',
  smith_machine: 'exercises.equipmentTypes.smith_machine',
  bodyweight: 'exercises.equipmentTypes.bodyweight',
  kettlebell: 'exercises.equipmentTypes.kettlebell',
  resistance_band: 'exercises.equipmentTypes.resistance_band',
  medicine_ball: 'exercises.equipmentTypes.medicine_ball',
  cardio: 'exercises.equipmentTypes.cardio',
  other: 'exercises.equipmentTypes.other',
};
