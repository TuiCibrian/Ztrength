import type { BenchSegments } from '@/utils/restGame/restGameEngine';

export const BENCH_SEGMENTS: BenchSegments = { downEnd: 1176, holdEnd: 1400, upEnd: 2240 };

export function barbellDrop(clockMs: number, { downEnd, holdEnd, upEnd }: BenchSegments): number {
  'worklet';
  if (clockMs <= downEnd) {
    return Math.max(0, clockMs / downEnd);
  }

  if (clockMs <= holdEnd) {
    return 1;
  }

  return Math.max(0, 1 - (clockMs - holdEnd) / (upEnd - holdEnd));
}
