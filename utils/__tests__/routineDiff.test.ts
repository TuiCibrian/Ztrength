import {
  diffRoutine,
  type RoutineDiffLogExercise,
  type RoutineDiffLogSet,
  type RoutineDiffTemplateExercise,
  type RoutineDiffTemplateSet,
} from '@/utils/routineDiff';

function templateExercise(
  overrides: Partial<RoutineDiffTemplateExercise> & { id: string; exerciseId: string }
): RoutineDiffTemplateExercise {
  return {
    exerciseOrder: 0,
    ...overrides,
  };
}

function templateSet(
  overrides: Partial<RoutineDiffTemplateSet> & {
    id: string;
    templateExerciseId: string;
    setOrder: number;
  }
): RoutineDiffTemplateSet {
  return {
    targetReps: 8,
    targetWeight: 60,
    restTimeAfter: 90,
    setType: 'normal',
    ...overrides,
  };
}

function logExercise(
  overrides: Partial<RoutineDiffLogExercise> & { id: string; exerciseId: string }
): RoutineDiffLogExercise {
  return {
    exerciseOrder: 0,
    ...overrides,
  };
}

function logSet(
  overrides: Partial<RoutineDiffLogSet> & {
    id: string;
    logExerciseId: string;
    setOrder: number;
  }
): RoutineDiffLogSet {
  return {
    reps: 8,
    weight: 60,
    restTimeAfter: 90,
    setType: 'normal',
    completionStatus: 'performed',
    ...overrides,
  };
}

const droppedPrescription = (droppedId: string) =>
  JSON.stringify({
    plan: { weightKg: 60, reps: 8 },
    recommendation: { weightKg: 60, reps: 8 },
    droppedSetIds: [droppedId],
  });

const buttonWarmupPrescription = JSON.stringify({
  plan: { weightKg: 20, reps: 5 },
  recommendation: { weightKg: 20, reps: 5 },
  warmupButton: true,
});

function baseRoutine() {
  const exercises = [
    templateExercise({ id: 'te-1', exerciseId: 'bench', exerciseOrder: 1 }),
    templateExercise({ id: 'te-2', exerciseId: 'row', exerciseOrder: 2 }),
  ];
  const sets = [
    templateSet({ id: 'ts-1', templateExerciseId: 'te-1', setOrder: 1 }),
    templateSet({ id: 'ts-2', templateExerciseId: 'te-1', setOrder: 2 }),
    templateSet({ id: 'ts-3', templateExerciseId: 'te-1', setOrder: 3 }),
    templateSet({ id: 'ts-4', templateExerciseId: 'te-2', setOrder: 4 }),
    templateSet({ id: 'ts-5', templateExerciseId: 'te-2', setOrder: 5 }),
  ];
  return { exercises, sets };
}

function baseWorkout() {
  const exercises = [
    logExercise({ id: 'le-1', exerciseId: 'bench', templateExerciseId: 'te-1', exerciseOrder: 1 }),
    logExercise({ id: 'le-2', exerciseId: 'row', templateExerciseId: 'te-2', exerciseOrder: 2 }),
  ];
  const sets = [
    logSet({ id: 'ls-1', logExerciseId: 'le-1', setOrder: 1 }),
    logSet({ id: 'ls-2', logExerciseId: 'le-1', setOrder: 2 }),
    logSet({ id: 'ls-3', logExerciseId: 'le-1', setOrder: 3 }),
    logSet({ id: 'ls-4', logExerciseId: 'le-2', setOrder: 4 }),
    logSet({ id: 'ls-5', logExerciseId: 'le-2', setOrder: 5 }),
  ];
  return { exercises, sets };
}

describe('diffRoutine', () => {
  it('reports nothing when the workout followed the routine', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.hasChanges).toBe(false);
    expect(result.changes).toEqual([]);
    expect(result.plan.exercises).toHaveLength(2);
    expect(result.plan.removedExerciseIds).toEqual([]);
    expect(result.plan.removedSetIds).toEqual([]);
  });

  it('ignores weight and rep differences and writes no targets for kept sets', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.sets[0] = { ...workout.sets[0], weight: 95, reps: 5 };
    workout.sets[3] = { ...workout.sets[3], weight: 20, reps: 15 };

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.hasChanges).toBe(false);
    const first = result.plan.exercises[0];
    expect(first.kind).toBe('keep');
    if (first.kind === 'keep') {
      expect(first.sets).toEqual([
        { kind: 'keep', templateSetId: 'ts-1', setOrder: 1 },
        { kind: 'keep', templateSetId: 'ts-2', setOrder: 2 },
        { kind: 'keep', templateSetId: 'ts-3', setOrder: 3 },
      ]);
    }
  });

  it('reports an added set and builds it from the performed values', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.sets.push(
      logSet({
        id: 'ls-extra',
        logExerciseId: 'le-1',
        setOrder: 4,
        weight: 65,
        reps: 7,
        restTimeAfter: 120,
        setType: 'drop_set',
        durationS: 45,
        distanceM: 12,
      })
    );
    workout.sets[3] = { ...workout.sets[3], setOrder: 5 };
    workout.sets[4] = { ...workout.sets[4], setOrder: 6 };

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.hasChanges).toBe(true);
    expect(result.changes).toEqual([
      {
        kind: 'setsAdded',
        exerciseId: 'bench',
        templateExerciseId: 'te-1',
        logExerciseId: 'le-1',
        count: 1,
      },
    ]);
    const first = result.plan.exercises[0];
    expect(first.kind).toBe('keep');
    if (first.kind === 'keep') {
      expect(first.sets).toContainEqual({
        kind: 'add',
        setOrder: 4,
        logSetId: 'ls-extra',
        targetReps: 7,
        targetWeight: 65,
        targetDurationS: 45,
        targetDistanceM: 12,
        restTimeAfter: 120,
        setType: 'drop_set',
      });
      expect(first.sets.filter((set) => set.kind === 'keep').map((set) => set.setOrder)).toEqual([
        1, 2, 3,
      ]);
    }
  });

  it('reports a removed set and keeps the staying ones untouched', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.sets = workout.sets.filter((set) => set.id !== 'ls-3');

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.changes).toEqual([
      {
        kind: 'setsRemoved',
        exerciseId: 'bench',
        templateExerciseId: 'te-1',
        logExerciseId: 'le-1',
        count: 1,
      },
    ]);
    expect(result.plan.removedSetIds).toEqual(['ts-3']);
    const first = result.plan.exercises[0];
    expect(first.kind).toBe('keep');
    if (first.kind === 'keep') {
      expect(first.sets.map((set) => (set.kind === 'keep' ? set.templateSetId : null))).toEqual([
        'ts-1',
        'ts-2',
      ]);
    }
  });

  it('adds a new exercise with its performed sets and skips skipped ones', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.exercises.push(
      logExercise({
        id: 'le-3',
        exerciseId: 'plank',
        exerciseOrder: 3,
        notes: 'Keep hips high',
      })
    );
    workout.sets.push(
      logSet({ id: 'ls-6', logExerciseId: 'le-3', setOrder: 6, setType: 'warmup' }),
      logSet({ id: 'ls-7', logExerciseId: 'le-3', setOrder: 7, reps: 12, weight: 0 }),
      logSet({
        id: 'ls-8',
        logExerciseId: 'le-3',
        setOrder: 8,
        completionStatus: 'skipped',
      }),
      logSet({ id: 'ls-9', logExerciseId: 'le-3', setOrder: 9, reps: 10, weight: 0 })
    );

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.changes).toEqual([
      { kind: 'exerciseAdded', exerciseId: 'plank', logExerciseId: 'le-3' },
    ]);
    const added = result.plan.exercises[2];
    expect(added).toMatchObject({
      kind: 'add',
      logExerciseId: 'le-3',
      exerciseId: 'plank',
      exerciseOrder: 3,
      notes: 'Keep hips high',
    });
    if (added.kind === 'add') {
      expect(added.sets).toMatchObject([
        { kind: 'add', logSetId: 'ls-7', targetReps: 12, targetWeight: 0, setOrder: 6 },
        { kind: 'add', logSetId: 'ls-9', targetReps: 10, targetWeight: 0, setOrder: 7 },
      ]);
    }
  });

  it('ignores an added exercise whose sets were all skipped', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.exercises.push(logExercise({ id: 'le-3', exerciseId: 'plank', exerciseOrder: 3 }));
    workout.sets.push(
      logSet({
        id: 'ls-6',
        logExerciseId: 'le-3',
        setOrder: 6,
        completionStatus: 'skipped',
      })
    );

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.hasChanges).toBe(false);
    expect(result.plan.exercises).toHaveLength(2);
  });

  it('reports and plans a removed exercise with its sets', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.exercises = workout.exercises.filter((exercise) => exercise.id !== 'le-2');
    workout.sets = workout.sets.filter((set) => set.logExerciseId !== 'le-2');

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.changes).toEqual([
      { kind: 'exerciseRemoved', exerciseId: 'row', templateExerciseId: 'te-2' },
    ]);
    expect(result.plan.removedExerciseIds).toEqual(['te-2']);
    expect(result.plan.removedSetIds).toEqual(['ts-4', 'ts-5']);
    expect(result.plan.exercises).toHaveLength(1);
    expect(result.plan.exercises[0]).toMatchObject({
      kind: 'keep',
      templateExerciseId: 'te-1',
      exerciseOrder: 1,
    });
  });

  it('reports a changed exercise order and keeps the template exercise ids', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.exercises = [
      { ...workout.exercises[1], exerciseOrder: 1 },
      { ...workout.exercises[0], exerciseOrder: 2 },
    ];

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.changes).toEqual([{ kind: 'orderChanged' }]);
    expect(result.plan.exercises.map((exercise) => exercise.templateExerciseId)).toEqual([
      'te-2',
      'te-1',
    ]);
    expect(result.plan.exercises.map((exercise) => exercise.exerciseOrder)).toEqual([1, 2]);
    expect(result.plan.exercises[0].sets.map((set) => set.setOrder)).toEqual([1, 2]);
    expect(result.plan.exercises[1].sets.map((set) => set.setOrder)).toEqual([3, 4, 5]);
  });

  it('reports a set type change and an appended set together by position', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.sets[1] = { ...workout.sets[1], setType: 'drop_set' };
    workout.sets[3] = { ...workout.sets[3], setOrder: 5 };
    workout.sets[4] = { ...workout.sets[4], setOrder: 6 };
    workout.sets.push(
      logSet({
        id: 'ls-extra',
        logExerciseId: 'le-1',
        setOrder: 4,
        weight: 70,
        reps: 8,
      })
    );

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.changes).toEqual([
      {
        kind: 'setsAdded',
        exerciseId: 'bench',
        templateExerciseId: 'te-1',
        logExerciseId: 'le-1',
        count: 1,
      },
      {
        kind: 'setTypeChanged',
        exerciseId: 'bench',
        templateExerciseId: 'te-1',
        logExerciseId: 'le-1',
        templateSetId: 'ts-2',
        logSetId: 'ls-2',
        setNumber: 2,
        from: 'normal',
        to: 'drop_set',
      },
    ]);
    const first = result.plan.exercises[0];
    expect(first.kind).toBe('keep');
    if (first.kind === 'keep') {
      expect(first.sets).toMatchObject([
        { kind: 'keep', templateSetId: 'ts-1', setOrder: 1 },
        { kind: 'keep', templateSetId: 'ts-2', setOrder: 2, setType: 'drop_set' },
        { kind: 'keep', templateSetId: 'ts-3', setOrder: 3 },
        {
          kind: 'add',
          logSetId: 'ls-extra',
          targetWeight: 70,
          targetReps: 8,
          setOrder: 4,
        },
      ]);
    }
  });

  it('reports a changed set type without changing its target or rest', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.sets[1] = { ...workout.sets[1], setType: 'drop_set', weight: 100, reps: 3 };

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.changes).toEqual([
      {
        kind: 'setTypeChanged',
        exerciseId: 'bench',
        templateExerciseId: 'te-1',
        logExerciseId: 'le-1',
        templateSetId: 'ts-2',
        logSetId: 'ls-2',
        setNumber: 2,
        from: 'normal',
        to: 'drop_set',
      },
    ]);
    const first = result.plan.exercises[0];
    expect(first.kind).toBe('keep');
    if (first.kind === 'keep') {
      expect(first.sets[1]).toEqual({
        kind: 'keep',
        templateSetId: 'ts-2',
        setOrder: 2,
        setType: 'drop_set',
      });
    }
  });

  it('reports a set type changed to warm-up when the count stays the same', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.sets[0] = { ...workout.sets[0], setType: 'warmup' };

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.changes).toContainEqual(
      expect.objectContaining({
        kind: 'setTypeChanged',
        setNumber: 1,
        from: 'normal',
        to: 'warmup',
      })
    );
  });

  it('does not treat a swap made for today as a difference', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.exercises[0] = {
      ...workout.exercises[0],
      exerciseId: 'db_press',
      replacedExerciseId: 'bench',
      substitutionReason: 'busy',
    };

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.hasChanges).toBe(false);
    expect(result.plan.exercises[0]).toMatchObject({
      kind: 'keep',
      templateExerciseId: 'te-1',
      exerciseId: 'bench',
    });
  });

  it('merges both blocks of a swap made after some sets were performed', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.exercises = [
      { ...workout.exercises[0], exerciseOrder: 1 },
      {
        id: 'le-swapped',
        exerciseId: 'db_press',
        templateExerciseId: 'te-1',
        replacedExerciseId: 'bench',
        substitutionReason: 'busy',
        exerciseOrder: 2,
      },
      { ...workout.exercises[1], exerciseOrder: 3 },
    ];
    workout.sets = [
      logSet({ id: 'ls-1', logExerciseId: 'le-1', setOrder: 1 }),
      logSet({ id: 'ls-2', logExerciseId: 'le-swapped', setOrder: 2 }),
      logSet({ id: 'ls-3', logExerciseId: 'le-swapped', setOrder: 3 }),
      logSet({ id: 'ls-4', logExerciseId: 'le-2', setOrder: 4 }),
      logSet({ id: 'ls-5', logExerciseId: 'le-2', setOrder: 5 }),
    ];

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.hasChanges).toBe(false);
    expect(result.plan.exercises[0]).toMatchObject({ kind: 'keep', templateExerciseId: 'te-1' });
    expect(result.plan.exercises[0].sets).toHaveLength(3);
    expect(result.plan.exercises[1]).toMatchObject({ kind: 'keep', templateExerciseId: 'te-2' });
  });

  it('ignores skipped sets, including extra skipped sets', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.sets[1] = {
      ...workout.sets[1],
      completionStatus: 'skipped',
      setType: 'drop_set',
      weight: 100,
    };
    workout.sets.push(
      logSet({
        id: 'ls-extra-skipped',
        logExerciseId: 'le-2',
        setOrder: 99,
        completionStatus: 'skipped',
      })
    );

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.hasChanges).toBe(false);
    expect(result.plan.removedSetIds).toEqual([]);
  });

  it('keeps every routine set when all sets were skipped', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.sets = workout.sets.map((set) => ({ ...set, completionStatus: 'skipped' }));

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.hasChanges).toBe(false);
    expect(result.plan.removedSetIds).toEqual([]);
  });

  it('ignores warm-ups added with the warm-up button', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    const warmups = [
      logSet({
        id: 'warm-1',
        logExerciseId: 'le-1',
        setOrder: 0,
        setType: 'warmup',
        prescriptionJson: buttonWarmupPrescription,
      }),
      logSet({
        id: 'warm-2',
        logExerciseId: 'le-1',
        setOrder: 1,
        setType: 'warmup',
        prescriptionJson: buttonWarmupPrescription,
      }),
    ];
    workout.sets = [
      warmups[0],
      warmups[1],
      ...workout.sets.map((set) => ({ ...set, setOrder: set.setOrder + 2 })),
    ];

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.hasChanges).toBe(false);
  });

  it('ignores button warm-ups while still reporting an extra working set', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    const warmups = [
      logSet({
        id: 'warm-1',
        logExerciseId: 'le-1',
        setOrder: 0,
        setType: 'warmup',
        prescriptionJson: buttonWarmupPrescription,
      }),
    ];
    const working = workout.sets.map((set) => ({ ...set, setOrder: set.setOrder + 1 }));
    working.push(logSet({ id: 'ls-extra', logExerciseId: 'le-1', setOrder: 4 }));
    workout.sets = [...warmups, ...working.map((set, index) => ({ ...set, setOrder: index + 1 }))];

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.changes).toEqual([
      expect.objectContaining({ kind: 'setsAdded', exerciseId: 'bench', count: 1 }),
    ]);
  });

  it('ignores a button warm-up when a routine set was removed at the same time', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.sets = [
      logSet({
        id: 'warm-1',
        logExerciseId: 'le-1',
        setOrder: 1,
        weight: 20,
        reps: 5,
        setType: 'warmup',
        prescriptionJson: buttonWarmupPrescription,
      }),
      { ...workout.sets[0], setOrder: 2 },
      { ...workout.sets[1], setOrder: 3 },
      { ...workout.sets[3], setOrder: 5 },
      { ...workout.sets[4], setOrder: 6 },
    ];

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.changes).toEqual([
      {
        kind: 'setsRemoved',
        exerciseId: 'bench',
        templateExerciseId: 'te-1',
        logExerciseId: 'le-1',
        count: 1,
      },
    ]);
    expect(result.plan.removedSetIds).toEqual(['ts-3']);
    const first = result.plan.exercises[0];
    expect(first.kind).toBe('keep');
    if (first.kind === 'keep') {
      expect(first.sets).toEqual([
        { kind: 'keep', templateSetId: 'ts-1', setOrder: 1 },
        { kind: 'keep', templateSetId: 'ts-2', setOrder: 2 },
      ]);
    }
  });

  it('ignores button warm-ups added to a routine that already has warm-ups', () => {
    const routine = baseRoutine();
    routine.sets[0] = { ...routine.sets[0], setType: 'warmup', targetWeight: 40, targetReps: 10 };
    const workout = baseWorkout();
    workout.sets = [
      logSet({
        id: 'warm-btn',
        logExerciseId: 'le-1',
        setOrder: 1,
        weight: 20,
        reps: 5,
        setType: 'warmup',
        prescriptionJson: buttonWarmupPrescription,
      }),
      logSet({
        id: 'warm-routine',
        logExerciseId: 'le-1',
        setOrder: 2,
        weight: 40,
        reps: 10,
        setType: 'warmup',
      }),
      { ...workout.sets[1], setOrder: 3 },
      { ...workout.sets[2], setOrder: 4 },
      { ...workout.sets[3], setOrder: 5 },
      { ...workout.sets[4], setOrder: 6 },
    ];

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.hasChanges).toBe(false);
    expect(result.plan.removedSetIds).toEqual([]);
  });

  it('ignores a button warm-up on a routine with warm-ups even when a planned set was removed', () => {
    const routine = baseRoutine();
    routine.sets[0] = { ...routine.sets[0], setType: 'warmup', targetWeight: 40, targetReps: 10 };
    const workout = baseWorkout();
    workout.sets = [
      logSet({
        id: 'warm-btn',
        logExerciseId: 'le-1',
        setOrder: 1,
        weight: 20,
        reps: 5,
        setType: 'warmup',
        prescriptionJson: buttonWarmupPrescription,
      }),
      logSet({
        id: 'warm-routine',
        logExerciseId: 'le-1',
        setOrder: 2,
        weight: 40,
        reps: 10,
        setType: 'warmup',
      }),
      { ...workout.sets[1], setOrder: 3 },
      { ...workout.sets[3], setOrder: 4 },
      { ...workout.sets[4], setOrder: 5 },
    ];

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.changes).toEqual([
      {
        kind: 'setsRemoved',
        exerciseId: 'bench',
        templateExerciseId: 'te-1',
        logExerciseId: 'le-1',
        count: 1,
      },
    ]);
    expect(result.plan.removedSetIds).toEqual(['ts-3']);
  });

  it('keeps deliberate warm-up, drop and failure set-type changes', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.sets[0] = { ...workout.sets[0], setType: 'warmup' };
    workout.sets[1] = { ...workout.sets[1], setType: 'drop_set' };
    workout.sets[2] = { ...workout.sets[2], setType: 'failure' };

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.changes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'setTypeChanged', templateSetId: 'ts-1', to: 'warmup' }),
        expect.objectContaining({ kind: 'setTypeChanged', templateSetId: 'ts-2', to: 'drop_set' }),
        expect.objectContaining({ kind: 'setTypeChanged', templateSetId: 'ts-3', to: 'failure' }),
      ])
    );
  });

  it('detects a routine warm-up set removed even when the remaining types repeat', () => {
    const routine = baseRoutine();
    routine.sets[0] = { ...routine.sets[0], setType: 'warmup' };
    const workout = baseWorkout();
    workout.sets = workout.sets.filter((set) => set.id !== 'ls-1');

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.changes).toEqual([
      expect.objectContaining({ kind: 'setsRemoved', exerciseId: 'bench', count: 1 }),
    ]);
    expect(result.plan.removedSetIds).toEqual(['ts-1']);
  });

  it('ignores sets dropped by the app for a lighter week or comeback ramp', () => {
    const routine = baseRoutine();
    routine.sets.push(templateSet({ id: 'ts-3b', templateExerciseId: 'te-1', setOrder: 3.5 }));
    const workout = baseWorkout();
    workout.sets[1] = {
      ...workout.sets[1],
      prescriptionJson: droppedPrescription('deleted-set-id'),
    };

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.hasChanges).toBe(false);
    expect(result.plan.removedSetIds).toEqual([]);
    expect(result.plan.exercises[0].sets).toHaveLength(4);
  });

  it('keeps exercises and sets omitted by a short session', () => {
    const routine = baseRoutine();
    const workout = {
      exercises: [
        logExercise({
          id: 'le-1',
          exerciseId: 'bench',
          templateExerciseId: 'te-1',
          exerciseOrder: 1,
        }),
      ],
      sets: [logSet({ id: 'ls-1', logExerciseId: 'le-1', setOrder: 1 })],
    };

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
      sessionVariant: 'adaptive_10',
    });

    expect(result.hasChanges).toBe(false);
    expect(result.plan.removedExerciseIds).toEqual([]);
    expect(result.plan.removedSetIds).toEqual([]);
    expect(result.plan.exercises).toHaveLength(2);
    expect(
      result.plan.exercises.find((exercise) => exercise.templateExerciseId === 'te-2')
    ).toBeDefined();
  });

  it('ignores a warm-up button set inside a short session', () => {
    const routine = baseRoutine();
    const workout = {
      exercises: [
        logExercise({
          id: 'le-1',
          exerciseId: 'bench',
          templateExerciseId: 'te-1',
          exerciseOrder: 1,
        }),
      ],
      sets: [
        logSet({
          id: 'ls-warm',
          logExerciseId: 'le-1',
          setOrder: 1,
          setType: 'warmup',
          prescriptionJson: buttonWarmupPrescription,
        }),
        logSet({ id: 'ls-1', logExerciseId: 'le-1', setOrder: 2 }),
      ],
    };

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
      sessionVariant: 'adaptive_10',
    });

    expect(result.hasChanges).toBe(false);
    expect(result.plan.exercises).toHaveLength(2);
    expect(result.plan.exercises[0].sets).toHaveLength(3);
  });

  it('still reports a new exercise added during a short session', () => {
    const routine = baseRoutine();
    const workout = {
      exercises: [
        logExercise({
          id: 'le-1',
          exerciseId: 'bench',
          templateExerciseId: 'te-1',
          exerciseOrder: 1,
        }),
        logExercise({ id: 'le-new', exerciseId: 'plank', exerciseOrder: 2 }),
      ],
      sets: [
        logSet({ id: 'ls-1', logExerciseId: 'le-1', setOrder: 1 }),
        logSet({ id: 'ls-new', logExerciseId: 'le-new', setOrder: 2 }),
      ],
    };

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
      sessionVariant: 'adaptive_10',
    });

    expect(result.changes).toEqual([
      { kind: 'exerciseAdded', exerciseId: 'plank', logExerciseId: 'le-new' },
    ]);
    expect(result.plan.exercises.map((exercise) => exercise.exerciseId)).toEqual([
      'bench',
      'plank',
      'row',
    ]);
  });

  it('does not report an order change when a routine exercise was removed', () => {
    const routine = baseRoutine();
    routine.exercises.push(templateExercise({ id: 'te-3', exerciseId: 'squat', exerciseOrder: 3 }));
    routine.sets.push(templateSet({ id: 'ts-6', templateExerciseId: 'te-3', setOrder: 6 }));
    const workout = baseWorkout();
    workout.exercises[0].exerciseOrder = 1;
    workout.exercises[1].exerciseOrder = 2;

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.changes).toEqual([
      { kind: 'exerciseRemoved', exerciseId: 'squat', templateExerciseId: 'te-3' },
    ]);
  });

  it('inserts a new exercise where it was done without reporting an order change', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.exercises = [
      { ...workout.exercises[0], exerciseOrder: 1 },
      logExercise({ id: 'le-new', exerciseId: 'plank', exerciseOrder: 2 }),
      { ...workout.exercises[1], exerciseOrder: 3 },
    ];
    workout.sets = [
      logSet({ id: 'ls-1', logExerciseId: 'le-1', setOrder: 1 }),
      logSet({ id: 'ls-2', logExerciseId: 'le-1', setOrder: 2 }),
      logSet({ id: 'ls-3', logExerciseId: 'le-1', setOrder: 3 }),
      logSet({ id: 'ls-new', logExerciseId: 'le-new', setOrder: 4 }),
      logSet({ id: 'ls-4', logExerciseId: 'le-2', setOrder: 5 }),
      logSet({ id: 'ls-5', logExerciseId: 'le-2', setOrder: 6 }),
    ];

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.changes).toEqual([
      { kind: 'exerciseAdded', exerciseId: 'plank', logExerciseId: 'le-new' },
    ]);
    expect(
      result.plan.exercises.map((exercise) =>
        exercise.kind === 'keep' ? exercise.templateExerciseId : exercise.exerciseId
      )
    ).toEqual(['te-1', 'plank', 'te-2']);
  });

  it('ignores marked button warm-ups with zero or equal weight', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.sets = [
      logSet({
        id: 'warm-zero',
        logExerciseId: 'le-1',
        setOrder: 0,
        weight: 0,
        reps: 10,
        setType: 'warmup',
        prescriptionJson: buttonWarmupPrescription,
      }),
      logSet({
        id: 'warm-equal',
        logExerciseId: 'le-1',
        setOrder: 0,
        weight: 60,
        reps: 8,
        setType: 'warmup',
        prescriptionJson: buttonWarmupPrescription,
      }),
      ...workout.sets,
    ].map((set, index) => ({ ...set, setOrder: index + 1 }));

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.hasChanges).toBe(false);
  });

  it('reports a person turning a routine set into a warm-up even when it is lighter', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.sets[0] = {
      ...workout.sets[0],
      setType: 'warmup',
      weight: 20,
      reps: 5,
    };

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.changes).toEqual([
      expect.objectContaining({
        kind: 'setTypeChanged',
        templateSetId: 'ts-1',
        setNumber: 1,
        from: 'normal',
        to: 'warmup',
      }),
    ]);
  });

  it('reports another set converted to a warm-up in a routine that already has one', () => {
    const routine = baseRoutine();
    routine.sets[0] = { ...routine.sets[0], setType: 'warmup', targetWeight: 40, targetReps: 10 };
    const workout = baseWorkout();
    workout.sets[0] = { ...workout.sets[0], setType: 'warmup', weight: 40, reps: 10 };
    workout.sets[1] = { ...workout.sets[1], setType: 'warmup', weight: 30, reps: 8 };

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.changes).toEqual([
      expect.objectContaining({
        kind: 'setTypeChanged',
        templateSetId: 'ts-2',
        setNumber: 2,
        from: 'normal',
        to: 'warmup',
      }),
    ]);
  });

  it('reports an unmarked warm-up from an older session as the person’s own change', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.sets = [
      logSet({
        id: 'old-warm',
        logExerciseId: 'le-1',
        setOrder: 1,
        weight: 20,
        reps: 5,
        setType: 'warmup',
      }),
      ...workout.sets.map((set, index) => ({ ...set, setOrder: index + 2 })),
    ];

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.hasChanges).toBe(true);
    expect(result.changes).toContainEqual(
      expect.objectContaining({
        kind: 'setTypeChanged',
        templateSetId: 'ts-1',
        to: 'warmup',
      })
    );
  });

  it('reports a marked warm-up once it is turned into a working set', () => {
    const routine = baseRoutine();
    const workout = baseWorkout();
    workout.sets = [
      logSet({
        id: 'warm-turned-working',
        logExerciseId: 'le-1',
        setOrder: 1,
        setType: 'normal',
        prescriptionJson: buttonWarmupPrescription,
      }),
      ...workout.sets.map((set, index) => ({ ...set, setOrder: index + 2 })),
    ];

    const result = diffRoutine({
      templateExercises: routine.exercises,
      templateSets: routine.sets,
      logExercises: workout.exercises,
      logSets: workout.sets,
    });

    expect(result.changes).toEqual([
      expect.objectContaining({ kind: 'setsAdded', templateExerciseId: 'te-1', count: 1 }),
    ]);
  });
});
