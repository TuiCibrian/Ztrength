import { exerciseStats } from '@/utils/trainingStats/exercise';

import { at, block, exercise, workout } from './fixtures';

describe('exerciseStats series', () => {
  it('builds the allowed measures for a weight and reps exercise', () => {
    const bench = exercise('bench', { trackingType: 'weight_reps' });
    const reference = exercise('other');
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [
        block(bench, [
          { weight: 80, reps: 10, setOrder: 1 },
          { weight: 100, reps: 5, setOrder: 2 },
          { weight: 60, reps: 10, setOrder: 3, setType: 'drop_set' },
        ]),
        block(reference, [{ weight: 500, reps: 10 }], 'other-block'),
      ],
    });

    const stats = exerciseStats({ exercise: bench, workouts: [w] });

    expect(stats.measures).toEqual(['topWeight', 'estimated1RM', 'volume', 'reps']);
    expect(stats.series.topWeight).toEqual([
      { date: w.startedAt, day: at(2026, 12, 1, 0, 0), workoutId: 'w1', value: 100 },
    ]);
    expect(stats.series.volume?.[0].value).toBe(80 * 10 + 100 * 5 + 60 * 10);
    expect(stats.series.reps?.[0].value).toBe(10);
    expect(stats.series.estimated1RM?.[0].value).toBeGreaterThan(0);
  });

  it('gives time and distance only the measures their type allows', () => {
    const plank = exercise('plank', { trackingType: 'duration' });
    const run = exercise('run', { trackingType: 'distance_duration' });
    const carries = exercise('carry', { trackingType: 'duration_weight' });
    const loadedWalk = exercise('loaded walk', { trackingType: 'distance_weight' });
    const pushups = exercise('pushups', { trackingType: 'reps_only' });

    expect(exerciseStats({ exercise: plank, workouts: [] }).measures).toEqual(['duration']);
    expect(exerciseStats({ exercise: run, workouts: [] }).measures).toEqual([
      'duration',
      'distance',
    ]);
    expect(exerciseStats({ exercise: carries, workouts: [] }).measures).toEqual([
      'topWeight',
      'duration',
    ]);
    expect(exerciseStats({ exercise: loadedWalk, workouts: [] }).measures).toEqual([
      'topWeight',
      'distance',
    ]);
    expect(exerciseStats({ exercise: pushups, workouts: [] }).measures).toEqual([
      'estimated1RM',
      'volume',
      'reps',
    ]);
  });

  it('takes the best set of each session for time and distance', () => {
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

    expect(exerciseStats({ exercise: plank, workouts: [w] }).series).toEqual({
      duration: [{ date: w.startedAt, day: at(2026, 12, 1, 0, 0), workoutId: 'w1', value: 90 }],
    });
    expect(exerciseStats({ exercise: run, workouts: [w] }).series).toEqual({
      duration: [{ date: w.startedAt, day: at(2026, 12, 1, 0, 0), workoutId: 'w1', value: 1500 }],
      distance: [{ date: w.startedAt, day: at(2026, 12, 1, 0, 0), workoutId: 'w1', value: 5000 }],
    });
  });

  it('gives no series point to legacy sets without a time or distance value but keeps them in history', () => {
    const plank = exercise('plank', { trackingType: 'duration' });
    const run = exercise('run', { trackingType: 'distance_duration' });
    const wValid = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [
        block(plank, [{ id: 'p1', weight: 0, reps: 0, durationS: 90 }]),
        block(run, [{ id: 'r1', weight: 0, reps: 0, distanceM: 2000, durationS: 600 }]),
      ],
    });
    const wLegacy = workout({
      id: 'w2',
      startedAt: at(2026, 12, 2),
      exercises: [
        block(plank, [{ id: 'legacy-plank', weight: 0, reps: 60, durationS: null }], 'legacy-p'),
        block(
          run,
          [{ id: 'legacy-run', weight: 0, reps: 60, durationS: null, distanceM: null }],
          'legacy-r'
        ),
      ],
    });

    const plankStats = exerciseStats({ exercise: plank, workouts: [wValid, wLegacy] });
    expect(plankStats.series.duration).toEqual([
      { date: wValid.startedAt, day: at(2026, 12, 1, 0, 0), workoutId: 'w1', value: 90 },
    ]);
    expect(plankStats.days[0].sets[0]).toMatchObject({
      id: 'legacy-plank',
      weight: 0,
      reps: 60,
      durationS: null,
    });

    const runStats = exerciseStats({ exercise: run, workouts: [wValid, wLegacy] });
    expect(runStats.series.duration).toEqual([
      { date: wValid.startedAt, day: at(2026, 12, 1, 0, 0), workoutId: 'w1', value: 600 },
    ]);
    expect(runStats.series.distance).toEqual([
      { date: wValid.startedAt, day: at(2026, 12, 1, 0, 0), workoutId: 'w1', value: 2000 },
    ]);
    expect(runStats.days[0].sets[0]).toMatchObject({
      id: 'legacy-run',
      weight: 0,
      reps: 60,
      durationS: null,
      distanceM: null,
    });
  });

  it('uses body weight for weighted exercises and keeps the typed weight for the series', () => {
    const pullup = exercise('pullup', {
      trackingType: 'bodyweight_weighted',
      equipmentType: 'bodyweight',
    });
    const dip = exercise('dip', {
      trackingType: 'bodyweight_assisted',
      equipmentType: 'bodyweight',
    });
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [
        block(pullup, [
          { weight: 10, reps: 8, setOrder: 1 },
          { weight: 5, reps: 10, setOrder: 2 },
        ]),
        block(dip, [
          { weight: 25, reps: 10, setOrder: 1 },
          { weight: 15, reps: 8, setOrder: 2 },
        ]),
      ],
    });

    const pull = exerciseStats({
      exercise: pullup,
      workouts: [w],
      context: { bodyWeightKg: 80 },
    });
    expect(pull.weightKind).toBe('added');
    expect(pull.series.topWeight?.[0].value).toBe(10);
    expect(pull.series.volume?.[0].value).toBe(90 * 8 + 85 * 10);

    const assisted = exerciseStats({
      exercise: dip,
      workouts: [w],
      context: { bodyWeightKg: 80 },
    });
    expect(assisted.weightKind).toBe('assisted');
    expect(assisted.series.topWeight?.[0].value).toBe(15);
    expect(assisted.series.volume?.[0].value).toBe(55 * 10 + 65 * 8);
  });
});

describe('exerciseStats records and best weight by reps', () => {
  it('lists records with the set that made them and does not call the first attempt a record', () => {
    const bench = exercise('bench', { trackingType: 'weight_reps' });
    const w1 = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [block(bench, [{ id: 's1', weight: 80, reps: 8 }])],
    });
    const w2 = workout({
      id: 'w2',
      startedAt: at(2026, 12, 5),
      exercises: [block(bench, [{ id: 's2', weight: 90, reps: 8 }])],
    });

    const stats = exerciseStats({ exercise: bench, workouts: [w2, w1] });

    expect(stats.records).toHaveLength(1);
    expect(stats.records[0]).toMatchObject({
      exerciseId: 'bench',
      exerciseName: 'bench',
      type: 'weight',
      setId: 's2',
      workoutId: 'w2',
      date: w2.startedAt,
      previousBest: { weight: 80, reps: 8, date: w1.startedAt },
      newRecord: { weight: 90, reps: 8 },
    });
    expect(stats.days[0].sets[0].recordKinds).toEqual(
      expect.arrayContaining(['weight', 'one_rep_max', 'volume'])
    );
  });

  it('records legacy sets without a type value', () => {
    const legacy = exercise('legacy', { trackingType: null });
    const w1 = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [block(legacy, [{ id: 's1', weight: 60, reps: 10 }])],
    });
    const w2 = workout({
      id: 'w2',
      startedAt: at(2026, 12, 2),
      exercises: [block(legacy, [{ id: 's2', weight: 60, reps: 12 }])],
    });

    const stats = exerciseStats({ exercise: legacy, workouts: [w1, w2] });
    expect(stats.measures).toEqual(['topWeight', 'estimated1RM', 'volume', 'reps']);
    expect(stats.records).toHaveLength(1);
    expect(stats.records[0].setId).toBe('s2');
    expect(stats.records[0].type).toBe('reps');
  });

  it('lists the heaviest set for each exact repetition count present', () => {
    const bench = exercise('bench', { trackingType: 'weight_reps' });
    const w1 = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [
        block(bench, [
          { weight: 80, reps: 5 },
          { weight: 60, reps: 10 },
        ]),
      ],
    });
    const w2 = workout({
      id: 'w2',
      startedAt: at(2026, 12, 2),
      exercises: [
        block(bench, [
          { weight: 90, reps: 5 },
          { weight: 70, reps: 8 },
          { weight: 90, reps: 5 },
        ]),
      ],
    });

    const stats = exerciseStats({ exercise: bench, workouts: [w1, w2] });

    expect(stats.bestByReps).toEqual([
      expect.objectContaining({
        reps: 5,
        weight: 90,
        date: w2.startedAt,
        day: at(2026, 12, 2, 0, 0),
      }),
      expect.objectContaining({ reps: 8, weight: 70, date: w2.startedAt }),
      expect.objectContaining({ reps: 10, weight: 60, date: w1.startedAt }),
    ]);
  });

  it('compares effective load for assisted exercises and shows the typed assistance', () => {
    const dip = exercise('dip', {
      trackingType: 'bodyweight_assisted',
      equipmentType: 'bodyweight',
    });
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [
        block(dip, [
          { weight: 30, reps: 8 },
          { weight: 15, reps: 8 },
        ]),
      ],
    });

    const stats = exerciseStats({
      exercise: dip,
      workouts: [w],
      context: { bodyWeightKg: 80 },
    });

    expect(stats.bestByReps).toEqual([
      expect.objectContaining({ reps: 8, weight: 15, effectiveLoadKg: 65 }),
    ]);
  });

  it('has no best weight by repetitions for types without both weight and repetitions', () => {
    const plank = exercise('plank', { trackingType: 'duration' });
    const carries = exercise('carry', { trackingType: 'duration_weight' });
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1),
      exercises: [
        block(plank, [{ weight: 0, reps: 0, durationS: 60 }]),
        block(carries, [{ weight: 40, reps: 0, durationS: 60 }]),
      ],
    });

    expect(exerciseStats({ exercise: plank, workouts: [w] }).bestByReps).toEqual([]);
    expect(exerciseStats({ exercise: carries, workouts: [w] }).bestByReps).toEqual([]);
  });

  it('groups history days newest first with performed sets and hides skipped sets', () => {
    const bench = exercise('bench', { trackingType: 'weight_reps' });
    const w1 = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1, 10),
      exercises: [
        block(bench, [
          { id: 'warm', weight: 40, reps: 10, setType: 'warmup' },
          { id: 'a', weight: 80, reps: 10 },
        ]),
      ],
    });
    const w2 = workout({
      id: 'w2',
      startedAt: at(2026, 12, 3, 10),
      exercises: [
        block(bench, [
          { id: 'b', weight: 100, reps: 5, setType: 'drop_set' },
          { id: 'c', weight: 100, reps: 5, completionStatus: 'skipped' },
        ]),
      ],
    });

    const stats = exerciseStats({ exercise: bench, workouts: [w1, w2] });
    expect(stats.days.map((day) => day.day)).toEqual([
      at(2026, 12, 3, 0, 0),
      at(2026, 12, 1, 0, 0),
    ]);
    expect(stats.days[0].sets.map((set) => set.id)).toEqual(['b']);
    expect(stats.days[0].sets[0].setType).toBe('drop_set');
    expect(stats.days[1].sets.map((set) => set.id)).toEqual(['warm', 'a']);
    expect(stats.days[1].sets[0].setType).toBe('warmup');
  });

  it('merges two workouts on the same local day and keeps each workout grouped', () => {
    const bench = exercise('bench', { trackingType: 'weight_reps' });
    const w1 = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1, 8),
      exercises: [block(bench, [{ id: 'a' }], 'a')],
    });
    const w2 = workout({
      id: 'w2',
      startedAt: at(2026, 12, 1, 18),
      exercises: [block(bench, [{ id: 'b' }], 'b')],
    });

    const stats = exerciseStats({ exercise: bench, workouts: [w1, w2] });
    expect(stats.days).toHaveLength(1);
    expect(stats.days[0].sets.map((set) => set.id)).toEqual(['a', 'b']);
    expect(stats.days[0].workouts.map((entry) => entry.workoutId)).toEqual(['w1', 'w2']);
    expect(stats.days[0].workouts[0].sets.map((set) => set.id)).toEqual(['a']);
    expect(stats.days[0].workouts[1].sets.map((set) => set.id)).toEqual(['b']);
  });
});

describe('exerciseStats history warm-ups', () => {
  it('lists performed warm-up sets in history while counted stats ignore them', () => {
    const bench = exercise('bench', { trackingType: 'weight_reps' });
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1, 10),
      exercises: [
        block(bench, [
          { id: 'warm', weight: 200, reps: 1, setOrder: 1, setType: 'warmup' },
          { id: 'work', weight: 80, reps: 10, setOrder: 2 },
        ]),
      ],
    });

    const stats = exerciseStats({ exercise: bench, workouts: [w] });
    expect(stats.days[0].sets.map((set) => set.id)).toEqual(['warm', 'work']);
    expect(stats.days[0].sets[0].setType).toBe('warmup');
    expect(stats.workoutCount).toBe(1);
    expect(stats.setCount).toBe(1);
    expect(stats.series.topWeight?.[0].value).toBe(80);
    expect(stats.series.volume?.[0].value).toBe(800);
    expect(stats.bests.topWeight?.weight).toBe(80);
    expect(stats.bestByReps.map((row) => row.reps)).toEqual([10]);
  });

  it('keeps warm-up-only history visible with zero counted stats', () => {
    const bench = exercise('bench', { trackingType: 'weight_reps' });
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1, 10),
      exercises: [
        block(bench, [{ id: 'warm', weight: 40, reps: 10, setOrder: 1, setType: 'warmup' }]),
      ],
    });

    const stats = exerciseStats({ exercise: bench, workouts: [w] });
    expect(stats.days).toHaveLength(1);
    expect(stats.days[0].sets.map((set) => set.id)).toEqual(['warm']);
    expect(stats.days[0].workouts.map((entry) => entry.workoutId)).toEqual(['w1']);
    expect(stats.days[0].workouts[0].sets.map((set) => set.id)).toEqual(['warm']);
    expect(stats.workoutCount).toBe(0);
    expect(stats.setCount).toBe(0);
    expect(stats.series.topWeight).toEqual([]);
    expect(stats.series.volume).toEqual([]);
    expect(stats.bests.topWeight).toBeNull();
    expect(stats.bests.estimated1RM).toBeNull();
    expect(stats.bests.bestSetVolume).toBeNull();
    expect(stats.bests.bestDayVolume).toBeNull();
    expect(stats.bestByReps).toEqual([]);
    expect(stats.records).toEqual([]);
  });

  it('never lets a performed warm-up set become a record or best weight by reps', () => {
    const bench = exercise('bench', { trackingType: 'weight_reps' });
    const w1 = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1, 10),
      exercises: [block(bench, [{ id: 's1', weight: 80, reps: 10, setOrder: 1 }])],
    });
    const w2 = workout({
      id: 'w2',
      startedAt: at(2026, 12, 2, 10),
      exercises: [
        block(bench, [
          { id: 'warm', weight: 200, reps: 1, setOrder: 1, setType: 'warmup' },
          { id: 's2', weight: 85, reps: 8, setOrder: 2 },
        ]),
      ],
    });

    const stats = exerciseStats({ exercise: bench, workouts: [w1, w2] });
    expect(stats.records.length).toBeGreaterThan(0);
    expect(stats.records.every((record) => record.setId !== 'warm')).toBe(true);
    expect(stats.bestByReps.map((row) => row.reps)).toEqual([8, 10]);
    expect(stats.bests.topWeight?.weight).toBe(85);
    expect(stats.bests.estimated1RM?.set.setId).toBe('s2');
    expect(stats.bests.bestDayVolume).toEqual({
      volumeKg: 800,
      day: at(2026, 12, 1, 0, 0),
      date: w1.startedAt,
    });
    expect(stats.days.map((day) => day.sets.map((set) => set.id))).toEqual([
      ['warm', 's2'],
      ['s1'],
    ]);
  });
});
