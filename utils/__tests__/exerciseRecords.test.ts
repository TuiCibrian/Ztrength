import {
  deriveExerciseRecordSets,
  detectExerciseRecords,
  evaluateSetRecord,
  type RecordSetInput,
} from '@/utils/exerciseRecords';

const set = (id: string, overrides: Partial<RecordSetInput> = {}): RecordSetInput => ({
  id,
  weight: 0,
  reps: 0,
  setType: 'normal',
  completionStatus: 'performed',
  setOrder: 1,
  ...overrides,
});

describe('evaluateSetRecord', () => {
  it('returns no record the first time an exercise is done', () => {
    const exercise = { trackingType: 'weight_reps', equipmentType: 'barbell' };
    expect(
      evaluateSetRecord({ exercise, set: set('s1', { weight: 100, reps: 5 }), history: [] })
    ).toBeNull();
  });

  it('returns no record for equal marks or lighter sets', () => {
    const exercise = { trackingType: 'weight_reps', equipmentType: 'barbell' };
    const history = [set('h1', { weight: 100, reps: 5 })];
    expect(
      evaluateSetRecord({ exercise, set: set('s1', { weight: 100, reps: 5 }), history })
    ).toBeNull();
    expect(
      evaluateSetRecord({ exercise, set: set('s1', { weight: 90, reps: 5 }), history })
    ).toBeNull();
  });

  it('returns no record for a warm-up set or when the previous best was a warm-up', () => {
    const exercise = { trackingType: 'weight_reps', equipmentType: 'barbell' };
    const history = [set('h1', { weight: 100, reps: 5 })];
    expect(
      evaluateSetRecord({
        exercise,
        set: set('s1', { weight: 120, reps: 5, setType: 'warmup' }),
        history,
      })
    ).toBeNull();
    expect(
      evaluateSetRecord({
        exercise,
        set: set('s1', { weight: 120, reps: 5 }),
        history: [
          set('h1', { weight: 150, reps: 5, setType: 'warmup' }),
          set('h2', { weight: 100, reps: 5 }),
        ],
      })
    ).toMatchObject({ kind: 'weight', previousValue: 100 });
  });

  it('picks the most important record and lists every kind beaten', () => {
    const exercise = { trackingType: 'weight_reps', equipmentType: 'barbell' };
    const record = evaluateSetRecord({
      exercise,
      set: set('s1', { weight: 100, reps: 5 }),
      history: [set('h1', { weight: 90, reps: 5 })],
    });

    expect(record?.kind).toBe('weight');
    expect(record?.kinds).toEqual(['weight', 'one_rep_max', 'volume']);
    expect(record?.typedValue).toBe(100);
    expect(record?.previousValue).toBe(90);
  });

  it('prefers reps over derived 1RM and volume records', () => {
    const exercise = { trackingType: 'weight_reps', equipmentType: 'barbell' };
    const record = evaluateSetRecord({
      exercise,
      set: set('s1', { weight: 100, reps: 12 }),
      history: [set('h1', { weight: 100, reps: 10 })],
    });

    expect(record?.kind).toBe('reps');
    expect(record?.kinds).toEqual(['reps', 'one_rep_max', 'volume']);
    expect(record?.typedValue).toBe(12);
    expect(record?.previousValue).toBe(10);
  });

  it('keeps typed added weight for bodyweight_weighted instead of the effective load', () => {
    const exercise = { trackingType: 'bodyweight_weighted', equipmentType: 'bodyweight' };
    const record = evaluateSetRecord({
      exercise,
      set: set('s1', { weight: 10, reps: 8 }),
      history: [set('h1', { weight: 5, reps: 8 })],
      context: { bodyWeightKg: 75 },
    });

    expect(record?.kind).toBe('weight');
    expect(record?.typedValue).toBe(10);
    expect(record?.previousValue).toBe(5);
    expect(record?.newSet.weight).toBe(10);
  });

  it('compares added weight without a known body weight', () => {
    const exercise = { trackingType: 'bodyweight_weighted', equipmentType: 'bodyweight' };
    const record = evaluateSetRecord({
      exercise,
      set: set('s1', { weight: 10, reps: 8 }),
      history: [set('h1', { weight: 5, reps: 8 })],
      context: { bodyWeightKg: 0 },
    });

    expect(record?.kind).toBe('weight');
    expect(record?.typedValue).toBe(10);
  });

  it('treats less help as a record for bodyweight_assisted with and without body weight', () => {
    const exercise = { trackingType: 'bodyweight_assisted', equipmentType: 'bodyweight' };
    for (const bodyWeightKg of [75, 0]) {
      const record = evaluateSetRecord({
        exercise,
        set: set('s1', { weight: 20, reps: 8 }),
        history: [set('h1', { weight: 30, reps: 8 })],
        context: { bodyWeightKg },
      });

      expect(record?.kind).toBe('least_help');
      expect(record?.typedValue).toBe(20);
      expect(record?.previousValue).toBe(30);
    }
  });

  it('does not raise help as if it were load for bodyweight_assisted', () => {
    const exercise = { trackingType: 'bodyweight_assisted', equipmentType: 'bodyweight' };
    const record = evaluateSetRecord({
      exercise,
      set: set('s1', { weight: 30, reps: 8 }),
      history: [set('h1', { weight: 20, reps: 8 })],
      context: { bodyWeightKg: 75 },
    });

    expect(record).toBeNull();
  });

  it('records most reps for reps_only', () => {
    const exercise = { trackingType: 'reps_only', equipmentType: 'bodyweight' };
    const record = evaluateSetRecord({
      exercise,
      set: set('s1', { reps: 15 }),
      history: [set('h1', { reps: 12 })],
      context: { bodyWeightKg: 75 },
    });

    expect(record?.kind).toBe('reps');
    expect(record?.typedValue).toBe(15);
    expect(record?.previousValue).toBe(12);
  });

  it('records longest time and longest distance by type', () => {
    const duration = { trackingType: 'duration', equipmentType: 'bodyweight' };
    expect(
      evaluateSetRecord({
        exercise: duration,
        set: set('s1', { durationS: 60 }),
        history: [set('h1', { durationS: 45 })],
      })?.kind
    ).toBe('duration');
    expect(
      evaluateSetRecord({
        exercise: duration,
        set: set('s1', { durationS: 45 }),
        history: [set('h1', { durationS: 45 })],
      })
    ).toBeNull();

    const distance = { trackingType: 'distance_duration', equipmentType: 'cardio' };
    const longer = evaluateSetRecord({
      exercise: distance,
      set: set('s1', { distanceM: 5000, durationS: 1800 }),
      history: [set('h1', { distanceM: 4000, durationS: 2000 })],
    });
    expect(longer?.kind).toBe('distance');
    expect(longer?.typedValue).toBe(5000);

    const slower = evaluateSetRecord({
      exercise: distance,
      set: set('s1', { distanceM: 3000, durationS: 2400 }),
      history: [set('h1', { distanceM: 4000, durationS: 2000 })],
    });
    expect(slower?.kind).toBe('duration');
    expect(slower?.typedValue).toBe(2400);
  });

  it('records weight and duration together for duration_weight', () => {
    const exercise = { trackingType: 'duration_weight', equipmentType: 'bodyweight' };
    const heavier = evaluateSetRecord({
      exercise,
      set: set('s1', { durationS: 60, weight: 20 }),
      history: [set('h1', { durationS: 60, weight: 10 })],
    });
    expect(heavier?.kind).toBe('weight');
    expect(heavier?.kinds).toEqual(['weight']);

    const longer = evaluateSetRecord({
      exercise,
      set: set('s1', { durationS: 90, weight: 10 }),
      history: [set('h1', { durationS: 60, weight: 10 })],
    });
    expect(longer?.kind).toBe('duration');
  });

  it('does not read old reps of a retyped exercise as seconds', () => {
    const exercise = { trackingType: 'duration', equipmentType: 'bodyweight' };
    const oldSet = set('h1', { weight: 0, reps: 60 });
    const newSet = set('s1', { weight: 0, reps: 0, durationS: 45 });
    expect(evaluateSetRecord({ exercise, set: newSet, history: [oldSet] })).toBeNull();
  });

  it('keeps old sets of a retyped exercise as v8 weight x reps', () => {
    const exercise = { trackingType: 'duration', equipmentType: 'bodyweight' };
    const oldSet = set('h1', { weight: 0, reps: 60 });
    const newerOldSet = set('s1', { weight: 0, reps: 70 });
    const record = evaluateSetRecord({
      exercise,
      set: newerOldSet,
      history: [oldSet],
      context: { bodyWeightKg: 75 },
    });
    expect(record?.kind).toBe('reps');
    expect(record?.typedValue).toBe(70);
  });
});

describe('deriveExerciseRecordSets', () => {
  const exercise = { trackingType: 'weight_reps', equipmentType: 'barbell' };

  it('counts earlier sets of the same workout as history for the next ones', () => {
    const records = deriveExerciseRecordSets({
      exercise,
      historySets: [],
      currentSets: [
        set('s1', { weight: 100, reps: 5, setOrder: 1 }),
        set('s2', { weight: 105, reps: 5, setOrder: 2 }),
      ],
    });

    expect(records.has('s1')).toBe(false);
    expect(records.get('s2')?.kind).toBe('weight');
    expect(records.get('s2')?.previousValue).toBe(100);
  });

  it('updates when a set becomes a warm-up or is removed', () => {
    const historySets = [set('h1', { weight: 100, reps: 5 })];
    const currentSets = [
      set('s1', { weight: 110, reps: 5, setOrder: 1 }),
      set('s2', { weight: 105, reps: 5, setOrder: 2 }),
    ];
    const both = deriveExerciseRecordSets({ exercise, historySets, currentSets });
    expect(both.get('s1')?.kind).toBe('weight');
    expect(both.get('s2')).toBeUndefined();

    const warmedUp = deriveExerciseRecordSets({
      exercise,
      historySets,
      currentSets: [{ ...currentSets[0], setType: 'warmup' }, currentSets[1]],
    });
    expect(warmedUp.has('s1')).toBe(false);
    expect(warmedUp.get('s2')?.kind).toBe('weight');
    expect(warmedUp.get('s2')?.previousValue).toBe(100);

    const removed = deriveExerciseRecordSets({
      exercise,
      historySets,
      currentSets: [currentSets[1]],
    });
    expect(removed.get('s2')?.kind).toBe('weight');
  });

  it('ignores skipped and planned sets as current records and history', () => {
    const records = deriveExerciseRecordSets({
      exercise,
      historySets: [
        set('h1', { weight: 40, reps: 5 }),
        set('h2', { weight: 100, reps: 5, completionStatus: 'skipped' }),
      ],
      currentSets: [
        set('s1', { weight: 50, reps: 5, completionStatus: 'planned', setOrder: 1 }),
        set('s2', { weight: 50, reps: 5, setOrder: 2 }),
      ],
    });
    expect(records.has('s1')).toBe(false);
    expect(records.get('s2')?.kind).toBe('weight');
    expect(records.get('s2')?.previousValue).toBe(40);
  });
});

describe('detectExerciseRecords', () => {
  it('keeps the v8 count and types for a null exercise', () => {
    const records = detectExerciseRecords({
      exercise: { trackingType: null, equipmentType: 'barbell' },
      exerciseId: 'ex-1',
      exerciseName: 'Bench Press',
      currentSets: [set('s1', { weight: 100, reps: 10 })],
      historicalSets: [],
    });
    expect(records).toHaveLength(1);
    expect(records[0].type).toBe('volume');
  });

  it('shows weight times reps for the volume of legacy record sets', () => {
    const single = detectExerciseRecords({
      exercise: { trackingType: null, equipmentType: 'barbell' },
      exerciseId: 'ex-1',
      exerciseName: 'Bench Press',
      currentSets: [set('s1', { weight: 90, reps: 10 })],
      historicalSets: [],
    });
    expect(single[0].type).toBe('volume');
    expect(single[0].newRecord.volume).toBe(90 * 10);

    const improved = detectExerciseRecords({
      exercise: { trackingType: null, equipmentType: 'barbell' },
      exerciseId: 'ex-1',
      exerciseName: 'Bench Press',
      currentSets: [set('s2', { weight: 100, reps: 10 })],
      historicalSets: [set('h1', { weight: 90, reps: 10, workoutStartedAt: 1000 })],
    });
    const volumeRecord = improved.find((record) => record.type === 'volume');
    expect(volumeRecord).toBeDefined();
    expect(volumeRecord?.newRecord.volume).toBe(100 * 10);
    expect(volumeRecord?.previousBest.volume).toBe(90 * 10);
  });

  it('returns one record per record set for an explicit exercise', () => {
    const records = detectExerciseRecords({
      exercise: { trackingType: 'weight_reps', equipmentType: 'barbell' },
      exerciseId: 'ex-1',
      exerciseName: 'Bench Press',
      currentSets: [
        set('s1', { weight: 100, reps: 5, setOrder: 1 }),
        set('s2', { weight: 105, reps: 5, setOrder: 2 }),
      ],
      historicalSets: [set('h1', { weight: 95, reps: 5, workoutStartedAt: 1000 })],
    });

    expect(records).toHaveLength(2);
    expect(records[0].type).toBe('weight');
    expect(records[0].setId).toBe('s1');
    expect(records[0].newRecord.weight).toBe(100);
    expect(records[0].previousBest.weight).toBe(95);
    expect(records[0].previousBest.date).toBe(1000);
    expect(records[1].setId).toBe('s2');
    expect(records[1].previousBest.weight).toBe(100);
  });

  it('exposes typed weight and volume for bodyweight weighted records', () => {
    const records = detectExerciseRecords({
      exercise: { trackingType: 'bodyweight_weighted', equipmentType: 'bodyweight' },
      exerciseId: 'ex-1',
      exerciseName: 'Pull-up',
      currentSets: [set('s1', { weight: 10, reps: 8 })],
      historicalSets: [set('h1', { weight: 5, reps: 8, workoutStartedAt: 1000 })],
      context: { bodyWeightKg: 75 },
    });

    expect(records).toHaveLength(1);
    expect(records[0].type).toBe('weight');
    expect(records[0].newRecord.weight).toBe(10);
    expect(records[0].previousBest.weight).toBe(5);
    expect(records[0].newRecord.volume).toBe(85 * 8);
    expect(records[0].trackingType).toBe('bodyweight_weighted');
  });

  it('exposes typed help for assisted records', () => {
    const records = detectExerciseRecords({
      exercise: { trackingType: 'bodyweight_assisted', equipmentType: 'bodyweight' },
      exerciseId: 'ex-1',
      exerciseName: 'Assisted dip',
      currentSets: [set('s1', { weight: 20, reps: 8 })],
      historicalSets: [set('h1', { weight: 30, reps: 8, workoutStartedAt: 1000 })],
      context: { bodyWeightKg: 75 },
    });

    expect(records).toHaveLength(1);
    expect(records[0].type).toBe('least_help');
    expect(records[0].newRecord.weight).toBe(20);
    expect(records[0].previousBest.weight).toBe(30);
  });

  it('recomputes volume records with the same count-both rule on both sides', () => {
    const dumbbell = { trackingType: 'weight_reps', equipmentType: 'dumbbell' };
    const equal = detectExerciseRecords({
      exercise: dumbbell,
      exerciseId: 'ex-db',
      exerciseName: 'Dumbbell press',
      currentSets: [set('s1', { weight: 20, reps: 10 })],
      historicalSets: [set('h1', { weight: 20, reps: 10, workoutStartedAt: 1000 })],
      context: { countBoth: true },
    });
    expect(equal).toEqual([]);

    const improved = detectExerciseRecords({
      exercise: dumbbell,
      exerciseId: 'ex-db',
      exerciseName: 'Dumbbell press',
      currentSets: [set('s1', { weight: 20, reps: 6 })],
      historicalSets: [
        set('h1', { weight: 10, reps: 10, workoutStartedAt: 1000 }),
        set('h2', { weight: 100, reps: 1, workoutStartedAt: 1000 }),
      ],
      context: { countBoth: true },
    });
    expect(improved).toHaveLength(1);
    expect(improved[0].type).toBe('volume');
    expect(improved[0].newRecord.volume).toBe(20 * 6 * 2);
    expect(improved[0].previousBest.volume).toBe(10 * 10 * 2);
  });

  it('keeps the weight and estimated one-rep max record kinds untouched by count both', () => {
    const plain = evaluateSetRecord({
      exercise: { trackingType: 'weight_reps', equipmentType: 'dumbbell' },
      set: set('s1', { weight: 105, reps: 5 }),
      history: [set('h1', { weight: 100, reps: 5, workoutStartedAt: 1000 })],
    });
    const counted = evaluateSetRecord({
      exercise: { trackingType: 'weight_reps', equipmentType: 'dumbbell' },
      set: set('s1', { weight: 105, reps: 5 }),
      history: [set('h1', { weight: 100, reps: 5, workoutStartedAt: 1000 })],
      context: { countBoth: true },
    });
    expect(counted?.kinds).toEqual(plain?.kinds);
    expect(counted?.typedValue).toBe(plain?.typedValue);
    expect(counted?.kind).toBe('weight');
  });
});
