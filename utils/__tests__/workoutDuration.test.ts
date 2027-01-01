import { workoutDurationMs } from '@/utils/workoutDuration';

describe('workoutDurationMs', () => {
  it('is completed minus started minus paused', () => {
    expect(workoutDurationMs({ completedAt: 3_600_000, pausedMs: 600_000, startedAt: 0 })).toBe(
      3_000_000
    );
  });

  it('treats a null or missing pause as zero', () => {
    expect(workoutDurationMs({ completedAt: 1000, pausedMs: null, startedAt: 0 })).toBe(1000);
    expect(workoutDurationMs({ completedAt: 1000, startedAt: 0 })).toBe(1000);
    expect(workoutDurationMs({ completedAt: 1000, pausedMs: undefined, startedAt: 0 })).toBe(1000);
  });

  it('never returns a negative duration', () => {
    expect(workoutDurationMs({ completedAt: 1000, pausedMs: 5000, startedAt: 0 })).toBe(0);
    expect(workoutDurationMs({ completedAt: 500, startedAt: 1000 })).toBe(0);
  });

  it('returns zero when the workout has no completion time', () => {
    expect(workoutDurationMs({ completedAt: null, startedAt: 1000 })).toBe(0);
    expect(workoutDurationMs({ completedAt: undefined, startedAt: 1000 })).toBe(0);
  });
});
