import { estimated1RMKg } from '@/utils/exerciseTracking';
import { workoutDay } from '@/utils/trainingStats/day';
import { exerciseStats } from '@/utils/trainingStats/exercise';

import { at, block, exercise, workout } from './fixtures';

describe('exerciseStats bests', () => {
  it('summarises the all-time bests for weight and reps', () => {
    const bench = exercise('bench', { trackingType: 'weight_reps' });
    const w1 = workout({
      id: 'w1',
      startedAt: at(2026, 12, 29, 10),
      exercises: [
        block(bench, [
          { id: 'w1a', weight: 70, reps: 10, setOrder: 1 },
          { id: 'w1b', weight: 60, reps: 10, setOrder: 2 },
        ]),
      ],
    });
    const w2 = workout({
      id: 'w2',
      startedAt: at(2026, 12, 31, 10),
      exercises: [
        block(bench, [
          { id: 'warm', weight: 200, reps: 1, setOrder: 0, setType: 'warmup' },
          { id: 'w2a', weight: 85, reps: 3, setOrder: 1 },
          { id: 'w2b', weight: 90, reps: 1, setOrder: 2 },
          { id: 'skipped', weight: 300, reps: 1, setOrder: 3, completionStatus: 'skipped' },
        ]),
      ],
    });
    const w3 = workout({
      id: 'w3',
      startedAt: at(2026, 12, 31, 18),
      exercises: [
        block(
          bench,
          [
            { id: 'w3a', weight: 50, reps: 20, setOrder: 1 },
            { id: 'w3b', weight: 90, reps: 1, setOrder: 2, setType: 'failure' },
          ],
          'w3-block'
        ),
      ],
    });

    const stats = exerciseStats({ exercise: bench, workouts: [w3, w1, w2] });
    const day3 = workoutDay(w3);

    expect(stats.bests.topWeight).toMatchObject({
      weight: 90,
      setId: 'w3b',
      workoutId: 'w3',
      day: day3,
    });
    expect(stats.bests.estimated1RM?.set).toMatchObject({ weight: 85, reps: 3, setId: 'w2a' });
    expect(stats.bests.estimated1RM?.valueKg).toBeCloseTo(
      estimated1RMKg(bench, { weight: 85, reps: 3 })
    );
    expect(stats.bests.bestSetVolume).toMatchObject({
      volumeKg: 1000,
      set: { weight: 50, reps: 20, setId: 'w3a' },
    });
    expect(stats.bests.bestDayVolume).toEqual({
      volumeKg: 345 + 1090,
      day: day3,
      date: w3.startedAt,
    });
    expect(stats.bests.reps).toMatchObject({ reps: 20, set: { setId: 'w3a' } });
    expect(stats.bests.duration).toBeNull();
    expect(stats.bests.distance).toBeNull();
  });

  it('picks the least assistance for assisted exercises', () => {
    const dip = exercise('dip', {
      trackingType: 'bodyweight_assisted',
      equipmentType: 'bodyweight',
    });
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [
        block(dip, [
          { weight: 30, reps: 8, setOrder: 1 },
          { weight: 15, reps: 8, setOrder: 2 },
        ]),
      ],
    });

    const stats = exerciseStats({ exercise: dip, workouts: [w], context: { bodyWeightKg: 80 } });
    expect(stats.bests.topWeight?.weight).toBe(15);
    expect(stats.bests.topWeight?.effectiveLoadKg).toBe(65);
  });

  it('tracks the best time and distance by their own measures', () => {
    const plank = exercise('plank', { trackingType: 'duration' });
    const run = exercise('run', { trackingType: 'distance_duration' });
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [
        block(plank, [
          { weight: 0, reps: 0, durationS: 45 },
          { weight: 0, reps: 0, durationS: 90 },
        ]),
        block(run, [
          { weight: 0, reps: 0, distanceM: 3000, durationS: 1200 },
          { weight: 0, reps: 0, distanceM: 5000, durationS: 1500 },
        ]),
      ],
    });

    const plankStats = exerciseStats({ exercise: plank, workouts: [w] });
    expect(plankStats.bests.duration?.durationS).toBe(90);
    expect(plankStats.bests.topWeight).toBeNull();

    const runStats = exerciseStats({ exercise: run, workouts: [w] });
    expect(runStats.bests.duration?.durationS).toBe(1500);
    expect(runStats.bests.distance?.distanceM).toBe(5000);
  });
});
