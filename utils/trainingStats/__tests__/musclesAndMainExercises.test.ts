import { rankMainExercises } from '@/utils/trainingStats/mainExercises';
import {
  muscleGroupStats,
  muscleGroupValuesForSet,
  muscleGroupSets,
} from '@/utils/trainingStats/muscles';

import { at, block, exercise, workout } from './fixtures';

const squat = exercise('squat', {
  name: 'Squat',
  muscles: [
    { name: 'quadriceps', role: 'primary' },
    { name: 'glutes', role: 'primary' },
    { name: 'hamstrings', role: 'secondary' },
    { name: 'adductors', role: 'secondary' },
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
    { name: 'traps', role: 'secondary' },
    { name: 'erector_spinae', role: 'secondary' },
    { name: 'biceps', role: 'secondary' },
  ],
});
const crunch = exercise('crunch', {
  name: 'Crunch',
  muscles: [
    { name: 'rectus_abdominis', role: 'primary' },
    { name: 'external_obliques', role: 'secondary' },
  ],
});
const calfRaise = exercise('calf', {
  name: 'Calf raise',
  muscles: [{ name: 'calves', role: 'primary' }],
});

describe('muscle groups', () => {
  it('takes the highest value of the group muscles in a set, never their sum', () => {
    expect(muscleGroupValuesForSet(squat.muscles!)).toEqual({
      legs: 1,
    });
    expect(muscleGroupValuesForSet(crunch.muscles!)).toEqual({ abs: 1 });
    expect(
      muscleGroupValuesForSet([
        { name: 'quadriceps', role: 'primary' },
        { name: 'calves', role: 'secondary' },
      ])
    ).toEqual({ legs: 1 });
  });

  it('counts one for the main muscle and half for secondary ones', () => {
    expect(muscleGroupValuesForSet(bench.muscles!)).toEqual({
      chest: 1,
      arms: 0.5,
      shoulders: 0.5,
    });
  });

  it('maps glutes, calves and adductors to legs; traps and lower back to back; forearms to arms; obliques to abs', () => {
    expect(muscleGroupValuesForSet(row.muscles!)).toEqual({ back: 1, arms: 0.5 });
    expect(muscleGroupValuesForSet(calfRaise.muscles!)).toEqual({ legs: 1 });
    expect(
      muscleGroupValuesForSet([
        { name: 'forearms', role: 'secondary' },
        { name: 'external_obliques', role: 'primary' },
        { name: 'adductors', role: 'primary' },
      ])
    ).toEqual({ arms: 0.5, abs: 1, legs: 1 });
  });

  it('promotes a slug to primary when any muscle entry is primary', () => {
    expect(
      muscleGroupValuesForSet([
        { name: 'triceps', role: 'secondary' },
        { name: 'triceps', role: 'primary' },
      ])
    ).toEqual({ arms: 1 });
  });

  it('ignores warm-ups, skipped and planned sets and unknown muscles', () => {
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [
        block(squat, [
          { setType: 'warmup' },
          { completionStatus: 'skipped' },
          { completionStatus: 'planned' },
          { setType: 'normal' },
        ]),
      ],
    });

    expect(muscleGroupSets([w])).toEqual({
      chest: 0,
      back: 0,
      shoulders: 0,
      legs: 1,
      arms: 0,
      abs: 0,
    });
  });

  it('counts a set once per muscle group across multiple exercises', () => {
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [
        block(squat, [{}, {}]),
        block(bench, [{}]),
        block(row, [{}]),
        block(crunch, [{}]),
        block(calfRaise, [{}]),
      ],
    });

    expect(muscleGroupSets([w])).toEqual({
      chest: 1,
      back: 1,
      shoulders: 0.5,
      legs: 3,
      arms: 1,
      abs: 1,
    });
  });

  it('computes weekly group averages and their levels over a period', () => {
    const sets = Array.from({ length: 12 }, () => ({}));
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 2),
      exercises: [block(squat, sets)],
    });
    const stats = muscleGroupStats({
      workouts: [w],
      period: '30d',
      today: at(2026, 12, 31, 0, 0),
    });

    expect(stats.weeks).toBe(30 / 7);
    expect(stats.sets.legs).toBe(12);
    expect(stats.weeklyAverage.legs).toBeCloseTo(12 / (30 / 7));
    expect(stats.shown.legs).toEqual({ value: 3, level: 'blue' });
    expect(stats.totalSets).toBe(12);
    expect(stats.totalShown).toEqual({ value: 3, level: 'blue' });
  });
});

describe('main exercises', () => {
  it('ranks by workouts that include them and breaks ties by sets', () => {
    const w1 = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [block(bench, [{}, {}, {}]), block(squat, [{}]), block(row, [{}])],
    });
    const w2 = workout({
      id: 'w2',
      startedAt: at(2026, 12, 2),
      exercises: [block(bench, [{}]), block(squat, [{}, {}])],
    });

    expect(rankMainExercises([w1, w2])).toEqual([
      { exerciseId: 'bench', exerciseName: 'Bench', workoutCount: 2, setCount: 4 },
      { exerciseId: 'squat', exerciseName: 'Squat', workoutCount: 2, setCount: 3 },
      { exerciseId: 'row', exerciseName: 'Row', workoutCount: 1, setCount: 1 },
    ]);
  });

  it('leaves out exercises with only warm-up or unperformed sets', () => {
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [
        block(bench, [{ setType: 'warmup' }, { completionStatus: 'planned' }]),
        block(squat, [{}]),
      ],
    });

    expect(rankMainExercises([w])).toEqual([
      { exerciseId: 'squat', exerciseName: 'Squat', workoutCount: 1, setCount: 1 },
    ]);
  });
});
