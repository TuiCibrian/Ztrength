import { getTimezoneAt } from '@/utils/timezone';
import type {
  StatsExercise,
  StatsMuscleRole,
  StatsSet,
  StatsWorkout,
  StatsWorkoutExercise,
} from '@/utils/trainingStats/types';

export const at = (year: number, month: number, day: number, hour = 12, minute = 0) =>
  new Date(year, month - 1, day, hour, minute).getTime();

export const workout = ({
  id,
  startedAt,
  completedAt = startedAt + 3_600_000,
  pausedMs = null,
  timezone,
  name = 'Session',
  exercises,
}: {
  id: string;
  startedAt: number;
  completedAt?: number | null;
  pausedMs?: number | null;
  timezone?: string | null;
  name?: string;
  exercises: readonly StatsWorkoutExercise[];
}): StatsWorkout => ({
  id,
  name,
  startedAt,
  completedAt,
  pausedMs,
  timezone: timezone === undefined ? getTimezoneAt(startedAt) : timezone,
  exercises,
});

export const exercise = (
  id: string,
  overrides: Partial<Omit<StatsExercise, 'id'>> & { muscles?: readonly StatsMuscleRole[] } = {}
): StatsExercise => ({
  id,
  name: overrides.name ?? id,
  trackingType: overrides.trackingType === undefined ? 'weight_reps' : overrides.trackingType,
  equipmentType: overrides.equipmentType ?? 'barbell',
  muscles: overrides.muscles ?? [],
});

export const block = (
  exerciseRef: StatsExercise,
  sets: readonly Partial<StatsSet>[],
  id = `${exerciseRef.id}-block`
): StatsWorkoutExercise => ({
  id,
  exerciseId: exerciseRef.id,
  exercise: exerciseRef,
  sets: sets.map((set, index) => ({
    id: set.id ?? `${id}-set-${index + 1}`,
    weight: 100,
    reps: 10,
    setOrder: index + 1,
    createdAt: 1 + index,
    setType: 'normal',
    completionStatus: 'performed',
    durationS: null,
    distanceM: null,
    ...set,
  })),
});
