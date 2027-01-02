import type { FastingRecord } from '@/utils/fasting/types';

export function completedFastMinutes(
  fast: Pick<FastingRecord, 'startedAt' | 'endedAt'>
): number | null {
  if (fast.endedAt == null || !Number.isFinite(fast.endedAt) || !Number.isFinite(fast.startedAt)) {
    return null;
  }

  return Math.max(0, fast.endedAt - fast.startedAt) / 60_000;
}

export function fastingAverageMinutes(
  fasts: readonly Pick<FastingRecord, 'startedAt' | 'endedAt'>[]
): number | null {
  const durations = fasts
    .map(completedFastMinutes)
    .filter((duration): duration is number => duration !== null);
  if (durations.length === 0) {
    return null;
  }

  return durations.reduce((sum, duration) => sum + duration, 0) / durations.length;
}
