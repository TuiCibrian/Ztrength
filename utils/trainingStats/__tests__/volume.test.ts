import type { TrackingContext } from '@/utils/exerciseTracking';
import {
  shownExerciseVolumeKg,
  shownVolumeByWorkoutId,
  shownVolumeKg,
  shownWorkoutVolumeKg,
} from '@/utils/trainingStats/volume';

import { at, block, exercise, workout } from './fixtures';

const BODY = { bodyWeightKg: 80 } satisfies TrackingContext;

describe('shownVolumeKg', () => {
  it('counts performed working sets, including drop and failure sets, never warm-ups, planned or skipped', () => {
    const bench = exercise('bench', { trackingType: 'weight_reps' });
    const sets = [
      { id: 'w', setType: 'warmup', completionStatus: 'performed' as const, weight: 40, reps: 10 },
      { id: 'a', setType: 'normal', completionStatus: 'performed' as const, weight: 100, reps: 10 },
      { id: 'd', setType: 'drop_set', completionStatus: 'performed' as const, weight: 60, reps: 8 },
      { id: 'f', setType: 'failure', completionStatus: 'performed' as const, weight: 80, reps: 5 },
      { id: 'p', setType: 'normal', completionStatus: 'planned' as const, weight: 100, reps: 10 },
      { id: 's', setType: 'normal', completionStatus: 'skipped' as const, weight: 100, reps: 10 },
    ];

    expect(shownVolumeKg(sets.map((set) => ({ ...set, ...bench })))).toBe(
      100 * 10 + 60 * 8 + 80 * 5
    );
  });

  it('uses live weight x reps for legacy sets without a tracking type', () => {
    const legacy = exercise('squat', { trackingType: null });
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [
        block(legacy, [
          { weight: 100, reps: 5 },
          { weight: 90, reps: 8 },
        ]),
      ],
    });

    expect(shownWorkoutVolumeKg(w)).toBe(100 * 5 + 90 * 8);
  });

  it('adds body weight for weighted bodyweight exercises and subtracts assistance', () => {
    const weighted = exercise('pullup', {
      trackingType: 'bodyweight_weighted',
      equipmentType: 'bodyweight',
    });
    const assisted = exercise('dip', {
      trackingType: 'bodyweight_assisted',
      equipmentType: 'bodyweight',
    });
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [
        block(weighted, [{ weight: 10, reps: 8 }]),
        block(assisted, [{ weight: 20, reps: 10 }]),
      ],
    });

    expect(shownWorkoutVolumeKg(w, BODY)).toBe(90 * 8 + 60 * 10);
  });

  it('gives no volume to time and distance exercises', () => {
    const plank = exercise('plank', { trackingType: 'duration', equipmentType: 'bodyweight' });
    const run = exercise('run', { trackingType: 'distance_duration' });
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [
        block(plank, [{ reps: 0, durationS: 60, weight: 0 }]),
        block(run, [{ reps: 0, distanceM: 1000, durationS: 300, weight: 0 }]),
      ],
    });

    expect(shownWorkoutVolumeKg(w, BODY)).toBe(0);
  });

  it('computes one exercise volume over its sets with the same function', () => {
    const bench = exercise('bench');
    const sets = [
      { id: 'a', weight: 100, reps: 10, completionStatus: 'performed' as const },
      { id: 'b', weight: 50, reps: 10, completionStatus: 'performed' as const, setType: 'warmup' },
    ];

    expect(shownExerciseVolumeKg(bench, sets)).toBe(1000);
  });

  it('doubles the shown volume only for dumbbell and kettlebell weight and reps exercises with count both', () => {
    const dumbbell = exercise('db-press', {
      trackingType: 'weight_reps',
      equipmentType: 'dumbbell',
    });
    const kettlebell = exercise('kb-press', {
      trackingType: 'weight_reps',
      equipmentType: 'kettlebell',
    });
    const barbell = exercise('bb-press', {
      trackingType: 'weight_reps',
      equipmentType: 'barbell',
    });
    const weightedBodyweight = exercise('bw-press', {
      trackingType: 'bodyweight_weighted',
      equipmentType: 'dumbbell',
    });
    const sets = [dumbbell, kettlebell, barbell, weightedBodyweight].map((ex) => ({
      id: ex.id,
      exerciseId: ex.id,
      weight: 20,
      reps: 10,
      completionStatus: 'performed' as const,
      equipmentType: ex.equipmentType,
      trackingType: ex.trackingType,
    }));
    const countBothExerciseIds = new Set(['db-press', 'kb-press', 'bb-press', 'bw-press']);

    expect(shownVolumeKg(sets, { countBothExerciseIds })).toBe(
      20 * 10 * 2 + 20 * 10 * 2 + 20 * 10 + 20 * 10
    );
    expect(shownVolumeKg(sets, { countBothExerciseIds: new Set(['bb-press']) })).toBe(20 * 10 * 4);
    expect(shownVolumeKg(sets, { countBothExerciseIds: new Set(['db-press']) })).toBe(
      20 * 10 * 2 + 20 * 10 * 3
    );
  });

  it('doubles workout volume for a dumbbell exercise with count both and keeps other exercises unchanged', () => {
    const dumbbell = exercise('db-press', {
      trackingType: 'weight_reps',
      equipmentType: 'dumbbell',
    });
    const barbell = exercise('bb-press', {
      trackingType: 'weight_reps',
      equipmentType: 'barbell',
    });
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [
        block(dumbbell, [{ weight: 20, reps: 10 }]),
        block(barbell, [{ weight: 50, reps: 5 }]),
      ],
    });

    expect(shownWorkoutVolumeKg(w, { countBothExerciseIds: new Set(['db-press']) })).toBe(
      20 * 10 * 2 + 50 * 5
    );
  });
});

describe('shownVolumeByWorkoutId', () => {
  it('computes every workout of a page in one pass using tracking types and body weight', () => {
    const volumes = shownVolumeByWorkoutId({
      logs: [{ id: 'w1' }, { id: 'w2' }, { id: 'w3' }, { id: 'w4' }],
      logExercises: [
        { id: 'le1', workoutLogId: 'w1', exerciseId: 'bench' },
        { id: 'le2', workoutLogId: 'w2', exerciseId: 'pullup' },
        { id: 'le3', workoutLogId: 'w3', exerciseId: 'dip' },
        { id: 'le4', workoutLogId: 'w4', exerciseId: 'run' },
      ],
      sets: [
        {
          id: 's1',
          logExerciseId: 'le1',
          exerciseId: 'bench',
          weight: 90,
          reps: 10,
          setType: 'normal',
          completionStatus: 'performed',
        },
        {
          id: 's2',
          logExerciseId: 'le1',
          exerciseId: 'bench',
          weight: 82.5,
          reps: 6,
          setType: 'normal',
          completionStatus: 'performed',
        },
        {
          id: 's3',
          logExerciseId: 'le1',
          exerciseId: 'bench',
          weight: 40,
          reps: 10,
          setType: 'warmup',
          completionStatus: 'performed',
        },
        {
          id: 's4',
          logExerciseId: 'le2',
          exerciseId: 'pullup',
          weight: 10,
          reps: 8,
          setType: 'drop_set',
          completionStatus: 'performed',
        },
        {
          id: 's5',
          logExerciseId: 'le3',
          exerciseId: 'dip',
          weight: 20,
          reps: 10,
          setType: 'failure',
          completionStatus: 'performed',
        },
        {
          id: 's6',
          logExerciseId: 'le4',
          exerciseId: 'run',
          weight: 40,
          reps: 10,
          distanceM: 1000,
          durationS: 300,
          setType: 'normal',
          completionStatus: 'performed',
        },
        {
          id: 's7',
          logExerciseId: 'le1',
          exerciseId: 'bench',
          weight: 100,
          reps: 10,
          setType: 'normal',
          completionStatus: 'planned',
        },
      ],
      exercises: [
        { id: 'bench', trackingType: 'weight_reps', equipmentType: 'barbell' },
        { id: 'pullup', trackingType: 'bodyweight_weighted', equipmentType: 'bodyweight' },
        { id: 'dip', trackingType: 'bodyweight_assisted', equipmentType: 'bodyweight' },
        { id: 'run', trackingType: 'distance_duration', equipmentType: 'cardio' },
      ],
      context: BODY,
    });

    expect(volumes.get('w1')).toBe(90 * 10 + 82.5 * 6);
    expect(volumes.get('w2')).toBe(90 * 8);
    expect(volumes.get('w3')).toBe(60 * 10);
    expect(volumes.get('w4')).toBe(0);
  });

  it('keeps legacy weight times reps for a batch row without a tracking type', () => {
    const volumes = shownVolumeByWorkoutId({
      logs: [{ id: 'legacy' }],
      logExercises: [{ id: 'le', workoutLogId: 'legacy', exerciseId: 'squat' }],
      sets: [
        {
          id: 's1',
          logExerciseId: 'le',
          exerciseId: 'squat',
          weight: 100,
          reps: 5,
          completionStatus: 'performed',
        },
      ],
      exercises: [{ id: 'squat', trackingType: null, equipmentType: 'barbell' }],
      context: BODY,
    });

    expect(volumes.get('legacy')).toBe(100 * 5);
  });

  it('doubles a counted dumbbell exercise in the batch history volume', () => {
    const volumes = shownVolumeByWorkoutId({
      logs: [{ id: 'dumbbell' }],
      logExercises: [{ id: 'le', workoutLogId: 'dumbbell', exerciseId: 'db-press' }],
      sets: [
        {
          id: 's1',
          logExerciseId: 'le',
          exerciseId: 'db-press',
          weight: 20,
          reps: 10,
          completionStatus: 'performed',
        },
      ],
      exercises: [{ id: 'db-press', trackingType: 'weight_reps', equipmentType: 'dumbbell' }],
      context: { bodyWeightKg: 0, countBothExerciseIds: new Set(['db-press']) },
    });

    expect(volumes.get('dumbbell')).toBe(20 * 10 * 2);
  });
});
