import {
  muscleExerciseBreakdown,
  muscleSlugSets,
  muscleSlugStats,
  muscleSlugValuesForSet,
} from '@/utils/trainingStats/muscles';
import { weeklyLevelRanges, weeklyTargetSets } from '@/utils/trainingStats/weeklyAverage';

import { at, block, exercise, workout } from './fixtures';

const squat = exercise('squat', {
  name: 'Squat',
  muscles: [
    { name: 'quadriceps', role: 'primary' },
    { name: 'glutes', role: 'primary' },
    { name: 'hamstrings', role: 'secondary' },
  ],
});
const bench = exercise('bench', {
  name: 'Bench',
  muscles: [
    { name: 'pectoralis_major', role: 'primary' },
    { name: 'triceps', role: 'secondary' },
    { name: 'anterior_deltoid', role: 'secondary' },
  ],
});
const row = exercise('row', {
  name: 'Row',
  muscles: [
    { name: 'lats', role: 'primary' },
    { name: 'biceps', role: 'secondary' },
  ],
});

describe('muscle slug stats', () => {
  it('gives every slug its own value and the highest role when a muscle repeats', () => {
    expect(muscleSlugValuesForSet(bench.muscles!)).toEqual({
      chest: 1,
      triceps: 0.5,
      deltoids: 0.5,
    });
    expect(
      muscleSlugValuesForSet([
        { name: 'quadriceps', role: 'primary' },
        { name: 'quadriceps', role: 'secondary' },
        { name: 'calves', role: 'secondary' },
      ])
    ).toEqual({ quadriceps: 1, calves: 0.5 });
  });

  it('counts finished working sets only, warm-ups excluded and half for secondary muscles', () => {
    const finished = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [
        block(bench, [{}, {}, { setType: 'warmup' }, { completionStatus: 'skipped' }]),
        block(row, [{}]),
      ],
    });
    const unfinished = workout({
      id: 'w2',
      startedAt: at(2026, 12, 2),
      completedAt: null,
      exercises: [block(squat, [{}, {}])],
    });

    const sets = muscleSlugSets([finished, unfinished]);

    expect(sets.chest).toBe(2);
    expect(sets.triceps).toBe(1);
    expect(sets.deltoids).toBe(1);
    expect(sets['upper-back']).toBe(1);
    expect(sets.biceps).toBe(0.5);
    expect(sets.quadriceps).toBe(0);
  });

  it('shows rounded weekly averages and levels per slug over the period', () => {
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 2),
      exercises: [
        block(
          bench,
          Array.from({ length: 8 }, () => ({})),
          'bench-1'
        ),
      ],
    });

    const stats = muscleSlugStats({
      workouts: [w],
      period: '30d',
      today: at(2026, 12, 31, 0, 0),
    });

    expect(stats.weeks).toBe(30 / 7);
    expect(stats.sets.chest).toBe(8);
    expect(stats.weeklyAverage.chest).toBeCloseTo(8 / (30 / 7));
    expect(stats.shown.chest).toEqual({ value: 2, level: 'blue' });
    expect(stats.shown.triceps).toEqual({ value: 1, level: 'blue' });
    expect(stats.sets.abs).toBe(0);
    expect(stats.shown.abs).toEqual({ value: 0, level: 'none' });
  });
});

describe('muscle exercise breakdown', () => {
  it('lists the exercises that add sets to a group or slug, sorted by sets', () => {
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 2),
      exercises: [
        block(bench, [{}, {}, { setType: 'warmup' }, { completionStatus: 'planned' }], 'bench-1'),
        block(squat, [{}, {}], 'squat-1'),
        block(row, [{}], 'row-1'),
      ],
    });

    const breakdown = muscleExerciseBreakdown({
      workouts: [w],
      period: '30d',
      today: at(2026, 12, 31, 0, 0),
    });

    expect(breakdown.groups.chest).toEqual([
      { exerciseId: 'bench', exerciseName: 'Bench', sets: 2 },
    ]);
    expect(breakdown.groups.arms).toEqual([
      { exerciseId: 'bench', exerciseName: 'Bench', sets: 1 },
      { exerciseId: 'row', exerciseName: 'Row', sets: 0.5 },
    ]);
    expect(breakdown.groups.legs).toEqual([
      { exerciseId: 'squat', exerciseName: 'Squat', sets: 2 },
    ]);
    expect(breakdown.slugs.triceps).toEqual([
      { exerciseId: 'bench', exerciseName: 'Bench', sets: 1 },
    ]);
    expect(breakdown.slugs.quadriceps).toEqual([
      { exerciseId: 'squat', exerciseName: 'Squat', sets: 2 },
    ]);
    expect(breakdown.slugs.gluteal).toEqual([
      { exerciseId: 'squat', exerciseName: 'Squat', sets: 2 },
    ]);
    expect(breakdown.slugs.hamstring).toEqual([
      { exerciseId: 'squat', exerciseName: 'Squat', sets: 1 },
    ]);
  });

  it('adds up repeated appearances of an exercise and keeps only the selected period', () => {
    const old = workout({
      id: 'old',
      startedAt: at(2026, 10, 1),
      exercises: [block(bench, [{}], 'old-bench')],
    });
    const current = workout({
      id: 'w1',
      startedAt: at(2026, 12, 2),
      exercises: [block(bench, [{}, {}], 'bench-1'), block(bench, [{}], 'bench-2')],
    });

    const breakdown = muscleExerciseBreakdown({
      workouts: [old, current],
      period: '30d',
      today: at(2026, 12, 31, 0, 0),
    });

    expect(breakdown.groups.chest).toEqual([
      { exerciseId: 'bench', exerciseName: 'Bench', sets: 3 },
    ]);
  });

  it('leaves out exercises without muscles and keeps no rows for unused muscles', () => {
    const noMuscles = exercise('cardio', { name: 'Run', muscles: [] });
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [block(noMuscles, [{}], 'cardio-1')],
    });

    const breakdown = muscleExerciseBreakdown({
      workouts: [w],
      period: '30d',
      today: at(2026, 12, 31, 0, 0),
    });

    expect(breakdown.groups.chest).toEqual([]);
    expect(breakdown.slugs.chest).toEqual([]);
  });
});

describe('weekly level legend ranges', () => {
  it('derives the four ranges from the training rules and marks the target at the green start', () => {
    expect(weeklyLevelRanges()).toEqual([
      { level: 'blue', from: 1, to: 4 },
      { level: 'yellow', from: 5, to: 9 },
      { level: 'green', from: 10, to: 20 },
      { level: 'orange', from: 21, to: null },
    ]);
    expect(weeklyTargetSets()).toBe(10);
  });
});
