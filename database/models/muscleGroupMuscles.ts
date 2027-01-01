import type { MuscleGroup } from './Exercise';

export const MUSCLE_GROUP_MUSCLES: Record<MuscleGroup, readonly string[]> = {
  abdomen: ['abs'],
  abs: ['abs'],
  arms: ['biceps', 'triceps'],
  back: ['back'],
  biceps: ['biceps'],
  calves: ['calves'],
  cardio: [],
  chest: ['chest'],
  core: ['abs'],
  forearms: ['forearms'],
  full_body: [],
  glutes: ['glutes'],
  hamstrings: ['hamstrings'],
  legs: ['quadriceps', 'hamstrings', 'glutes'],
  other: [],
  quads: ['quadriceps'],
  shoulders: ['shoulders'],
  triceps: ['triceps'],
};
