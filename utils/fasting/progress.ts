import type { FastingRecord } from '@/utils/fasting/types';

export type FastingProgress = {
  targetMinutes: number;
  elapsedMs: number;
  elapsedMinutes: number;
  remainingMinutes: number;
  progress: number;
  targetReached: boolean;
  expectedEndAt: number;
};

export function fastingProgress(
  fast: Pick<FastingRecord, 'startedAt' | 'endedAt' | 'targetMinutes'>,
  now: number = Date.now()
): FastingProgress {
  const end = fast.endedAt ?? now;
  const elapsedMs = Math.max(0, end - fast.startedAt);
  const targetMs = Math.max(0, fast.targetMinutes) * 60_000;
  const progress = targetMs > 0 ? Math.min(1, elapsedMs / targetMs) : 0;
  return {
    elapsedMs,
    elapsedMinutes: elapsedMs / 60_000,
    expectedEndAt: fast.startedAt + targetMs,
    progress,
    remainingMinutes: Math.max(0, fast.targetMinutes - elapsedMs / 60_000),
    targetMinutes: fast.targetMinutes,
    targetReached: elapsedMs >= targetMs,
  };
}
