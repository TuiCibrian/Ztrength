export type WorkoutDurationFields = {
  startedAt: number;
  completedAt?: number | null;
  pausedMs?: number | null;
};

export function workoutDurationMs({
  completedAt,
  pausedMs,
  startedAt,
}: WorkoutDurationFields): number {
  if (
    !Number.isFinite(startedAt) ||
    typeof completedAt !== 'number' ||
    !Number.isFinite(completedAt)
  ) {
    return 0;
  }

  const paused =
    typeof pausedMs === 'number' && Number.isFinite(pausedMs) && pausedMs > 0 ? pausedMs : 0;
  return Math.max(0, completedAt - startedAt - paused);
}
