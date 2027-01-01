import { database } from '@/database/database-instance';
import { WorkoutLogExerciseService } from '@/database/services/WorkoutLogExerciseService';
import { parseSetPrescription, serializeSetPrescription } from '@/utils/setPrescription';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: any) => ({ field, condition })),
    eq: jest.fn((value: any) => value),
    notEq: jest.fn((value: any) => value),
    gte: jest.fn((value: any) => value),
    lte: jest.fn((value: any) => value),
    oneOf: jest.fn((values: any[]) => values),
    sortBy: jest.fn((field: string, direction: any) => ({ field, direction })),
    take: jest.fn((count: number) => count),
    skip: jest.fn((count: number) => count),
    desc: 'desc' as const,
    asc: 'asc' as const,
  },
}));

jest.mock('../../index', () => require('../../database-instance'));

jest.mock('@/database/services/WorkoutTemplateService', () => ({
  WorkoutTemplateService: {},
}));

jest.mock('../../database-instance', () => {
  const mockQuery = {
    fetch: jest.fn().mockResolvedValue([]),
    extend: jest.fn().mockReturnThis(),
  };

  const mockCollection = {
    query: jest.fn().mockReturnValue(mockQuery),
    find: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({}),
    prepareCreate: jest.fn().mockReturnValue({}),
    fetch: jest.fn().mockResolvedValue([]),
  };

  const mockCallWriter = jest.fn((work: () => unknown) => Promise.resolve(work()));
  const mockWriter = { callWriter: mockCallWriter } as any;

  return {
    database: {
      get: jest.fn().mockReturnValue(mockCollection),
      write: jest.fn((callback) => Promise.resolve(callback(mockWriter))),
      batch: jest.fn().mockResolvedValue(undefined),
      collections: {
        get: jest.fn().mockReturnValue(mockCollection),
      },
    },
    __callWriter: mockCallWriter,
  };
});

const mockDatabase = database as jest.Mocked<typeof database>;

const collection = (overrides: { fetch?: jest.Mock; find?: jest.Mock } = {}) => ({
  create: jest.fn().mockResolvedValue({}),
  find: overrides.find ?? jest.fn().mockResolvedValue(null),
  prepareCreate: jest.fn().mockReturnValue({}),
  query: jest.fn().mockReturnValue({
    extend: jest.fn().mockReturnThis(),
    fetch: overrides.fetch ?? jest.fn().mockResolvedValue([]),
  }),
});

function installTables(tables: Record<string, any[] | { find?: jest.Mock }>) {
  mockDatabase.get.mockImplementation((table: string) => {
    const entry = tables[table];
    if (!entry) {
      return collection() as any;
    }
    if (Array.isArray(entry)) {
      return collection({ fetch: jest.fn().mockResolvedValue(entry) }) as any;
    }
    return collection(entry) as any;
  });
}

describe('WorkoutLogExerciseService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDatabase.get.mockReset();
    mockDatabase.get.mockReturnValue(collection() as any);
  });

  describe('replaceLogExercise', () => {
    const record = (fields: Record<string, unknown>) => {
      const row: any = { ...fields };
      row.prepareUpdate = jest.fn((updater: (draft: any) => void) => {
        updater(row);
        return row;
      });
      return row;
    };

    it('swaps the block and records what it replaced and why, in one batch', async () => {
      const block = record({ id: 'le-1', exerciseId: 'bench', updatedAt: 1 });
      installTables({ workout_log_exercises: { find: jest.fn().mockResolvedValue(block) } });

      await WorkoutLogExerciseService.replaceLogExercise('le-1', 'db-bench', { reason: 'pain' });

      expect(block).toMatchObject({
        exerciseId: 'db-bench',
        replacedExerciseId: 'bench',
        substitutionReason: 'pain',
      });
      expect(block.updatedAt).toBeGreaterThan(1);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    });

    it('never touches the template the session came from', async () => {
      const block = record({ id: 'le-1', exerciseId: 'bench', templateExerciseId: 'tpl-ex-1' });
      installTables({ workout_log_exercises: { find: jest.fn().mockResolvedValue(block) } });

      await WorkoutLogExerciseService.replaceLogExercise('le-1', 'db-bench', {
        reason: 'just_today',
      });

      const touched = mockDatabase.get.mock.calls.map(([table]) => table);
      expect(touched).not.toContain('workout_template_exercises');
      expect(touched).not.toContain('workout_template_sets');
      expect(block.templateExerciseId).toBe('tpl-ex-1');
    });

    it('keeps the ORIGINAL exercise when a block is swapped a second time', async () => {
      const block = record({ id: 'le-1', exerciseId: 'db-bench', replacedExerciseId: 'bench' });
      installTables({ workout_log_exercises: { find: jest.fn().mockResolvedValue(block) } });

      await WorkoutLogExerciseService.replaceLogExercise('le-1', 'machine-press', {
        reason: 'too_hard',
      });

      expect(block).toMatchObject({
        exerciseId: 'machine-press',
        replacedExerciseId: 'bench',
        substitutionReason: 'too_hard',
      });
    });

    it('resets only the still-planned sets to the new exercise load', async () => {
      const block = record({ id: 'le-1', exerciseId: 'bench' });
      const plannedA = record({ id: 's1', weight: 80, completionStatus: 'planned' });
      const plannedB = record({ id: 's2', weight: 80, completionStatus: 'planned' });
      installTables({
        workout_log_exercises: { find: jest.fn().mockResolvedValue(block) },
        workout_log_sets: [plannedA, plannedB],
      });

      await WorkoutLogExerciseService.replaceLogExercise('le-1', 'fly', {
        reason: 'equipment_unavailable',
        plannedWeightKg: 12.5,
      });

      expect(plannedA.weight).toBe(12.5);
      expect(plannedB.weight).toBe(12.5);
      expect(mockDatabase.batch).toHaveBeenCalledWith(block, plannedA, plannedB);
    });

    it('leaves set weights alone when no planned weight is given', async () => {
      const block = record({ id: 'le-1', exerciseId: 'bench' });
      const planned = record({ id: 's1', weight: 80, completionStatus: 'planned' });
      installTables({
        workout_log_exercises: { find: jest.fn().mockResolvedValue(block) },
        workout_log_sets: [planned],
      });

      await WorkoutLogExerciseService.replaceLogExercise('le-1', 'fly', { reason: 'dislike' });

      expect(planned.weight).toBe(80);
      expect(mockDatabase.batch).toHaveBeenCalledWith(block, planned);
    });

    it('does not keep the time or distance of the replaced exercise on its planned sets', async () => {
      const block = record({ id: 'le-1', exerciseId: 'plank' });
      const planned = record({
        id: 's1',
        weight: 0,
        reps: 0,
        durationS: 90,
        distanceM: 200,
        completionStatus: 'planned',
      });
      installTables({
        workout_log_exercises: { find: jest.fn().mockResolvedValue(block) },
        workout_log_sets: [planned],
      });

      await WorkoutLogExerciseService.replaceLogExercise('le-1', 'crunch', { reason: 'pain' });

      expect(planned.durationS).toBeUndefined();
      expect(planned.distanceM).toBeUndefined();
    });

    it('drops projected reps and unused weight when swapping to a time exercise', async () => {
      const block = record({ id: 'le-1', exerciseId: 'bench' });
      const planned = record({
        id: 's1',
        weight: 20,
        reps: 14,
        durationS: 90,
        distanceM: 200,
        completionStatus: 'planned',
      });
      installTables({
        workout_log_exercises: { find: jest.fn().mockResolvedValue(block) },
        workout_log_sets: [planned],
        exercises: { find: jest.fn().mockResolvedValue({ id: 'plank', trackingType: 'duration' }) },
      });

      await WorkoutLogExerciseService.replaceLogExercise('le-1', 'plank', {
        reason: 'equipment_unavailable',
        plannedWeightKg: 20,
      });

      expect(planned).toMatchObject({ weight: 0, reps: 0 });
      expect(planned.durationS).toBeUndefined();
      expect(planned.distanceM).toBeUndefined();
    });

    it('is a no-op when the exercise does not change', async () => {
      const block = record({ id: 'le-1', exerciseId: 'bench' });
      installTables({ workout_log_exercises: { find: jest.fn().mockResolvedValue(block) } });

      await WorkoutLogExerciseService.replaceLogExercise('le-1', 'bench', { reason: 'pain' });

      expect(mockDatabase.batch).not.toHaveBeenCalled();
      expect(block.substitutionReason).toBeUndefined();
    });
  });
  describe('saveLogExerciseNote', () => {
    const record = (fields: Record<string, unknown>) => {
      const row: any = { ...fields };
      row.prepareUpdate = jest.fn((updater: (draft: any) => void) => {
        updater(row);
        return row;
      });
      return row;
    };

    it('writes the note onto the log exercise in one batch', async () => {
      const block = record({ id: 'le-1', notes: undefined, updatedAt: 1 });
      installTables({ workout_log_exercises: { find: jest.fn().mockResolvedValue(block) } });

      const result = await WorkoutLogExerciseService.saveLogExerciseNote(
        'le-1',
        '  slow negatives  '
      );

      expect(block.notes).toBe('slow negatives');
      expect(block.updatedAt).toBeGreaterThan(1);
      expect(result).toEqual({ savedToTemplate: false });
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    });

    it('clears the note when it is blank', async () => {
      const block = record({ id: 'le-1', notes: 'old' });
      installTables({ workout_log_exercises: { find: jest.fn().mockResolvedValue(block) } });

      await WorkoutLogExerciseService.saveLogExerciseNote('le-1', '   ');

      expect(block.notes).toBeUndefined();
    });

    it('leaves the template alone unless asked', async () => {
      const block = record({ id: 'le-1', templateExerciseId: 'tpl-1' });
      installTables({ workout_log_exercises: { find: jest.fn().mockResolvedValue(block) } });

      await WorkoutLogExerciseService.saveLogExerciseNote('le-1', 'brace');

      expect(mockDatabase.get.mock.calls.map(([table]) => table)).not.toContain(
        'workout_template_exercises'
      );
    });

    it('copies the note to the template exercise in the SAME batch when asked', async () => {
      const block = record({ id: 'le-1', templateExerciseId: 'tpl-1' });
      const template = record({ id: 'tpl-1', notes: undefined, deletedAt: null });
      installTables({
        workout_log_exercises: { find: jest.fn().mockResolvedValue(block) },
        workout_template_exercises: { find: jest.fn().mockResolvedValue(template) },
      });

      const result = await WorkoutLogExerciseService.saveLogExerciseNote('le-1', 'brace', {
        alsoSaveToTemplate: true,
      });

      expect(template.notes).toBe('brace');
      expect(result).toEqual({ savedToTemplate: true });
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      expect(mockDatabase.batch).toHaveBeenCalledWith(block, template);
    });

    it('reports that the template was not updated when the block was added mid-session', async () => {
      const block = record({ id: 'le-1', templateExerciseId: undefined });
      installTables({ workout_log_exercises: { find: jest.fn().mockResolvedValue(block) } });

      const result = await WorkoutLogExerciseService.saveLogExerciseNote('le-1', 'brace', {
        alsoSaveToTemplate: true,
      });

      expect(result).toEqual({ savedToTemplate: false });
      expect(block.notes).toBe('brace');
    });

    it('does not resurrect a template exercise that has since been deleted', async () => {
      const block = record({ id: 'le-1', templateExerciseId: 'tpl-1' });
      const template = record({ id: 'tpl-1', notes: 'keep me', deletedAt: 123 });
      installTables({
        workout_log_exercises: { find: jest.fn().mockResolvedValue(block) },
        workout_template_exercises: { find: jest.fn().mockResolvedValue(template) },
      });

      const result = await WorkoutLogExerciseService.saveLogExerciseNote('le-1', 'brace', {
        alsoSaveToTemplate: true,
      });

      expect(result).toEqual({ savedToTemplate: false });
      expect(template.notes).toBe('keep me');
      expect(block.notes).toBe('brace');
    });

    it('still saves the session note when the template lookup fails', async () => {
      const block = record({ id: 'le-1', templateExerciseId: 'tpl-1' });
      installTables({
        workout_log_exercises: { find: jest.fn().mockResolvedValue(block) },
        workout_template_exercises: { find: jest.fn().mockRejectedValue(new Error('not found')) },
      });

      const result = await WorkoutLogExerciseService.saveLogExerciseNote('le-1', 'brace', {
        alsoSaveToTemplate: true,
      });

      expect(result).toEqual({ savedToTemplate: false });
      expect(block.notes).toBe('brace');
    });
  });
  describe('warm-up sets', () => {
    const setRecord = (fields: Record<string, unknown>) => {
      const row: any = { weight: 100, reps: 5, restTimeAfter: 60, deletedAt: null, ...fields };
      row.prepareUpdate = jest.fn((updater: (draft: any) => void) => {
        updater(row);
        return row;
      });
      return row;
    };

    function installWorkout(sets: any[]) {
      const created: any[] = [];
      mockDatabase.get.mockImplementation((table: string) => {
        if (table === 'workout_log_exercises') {
          const bench = { id: 'le-bench', workoutLogId: 'wl-1' };
          const squat = { id: 'le-squat', workoutLogId: 'wl-1' };
          return {
            find: jest.fn().mockResolvedValue(bench),
            query: jest
              .fn()
              .mockReturnValue({ fetch: jest.fn().mockResolvedValue([bench, squat]) }),
          } as any;
        }
        if (table === 'workout_log_sets') {
          return {
            query: jest.fn().mockReturnValue({ fetch: jest.fn().mockResolvedValue(sets) }),
            prepareCreate: jest.fn((builder: (record: any) => void) => {
              const record: any = {};
              builder(record);
              created.push(record);
              return record;
            }),
          } as any;
        }
        return collection() as any;
      });
      return created;
    }

    it('inserts warm-ups before the first working set and shifts every later set', async () => {
      const first = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'planned',
        setType: 'normal',
      });
      const second = setRecord({
        id: 'bench-2',
        logExerciseId: 'le-bench',
        setOrder: 2,
        completionStatus: 'planned',
        setType: 'normal',
      });
      const squat = setRecord({
        id: 'squat-1',
        logExerciseId: 'le-squat',
        setOrder: 3,
        completionStatus: 'planned',
        setType: 'normal',
      });
      const created = installWorkout([first, second, squat]);

      const added = await WorkoutLogExerciseService.addWarmupSets('le-bench', [
        { weightKg: 40, reps: 5 },
        { weightKg: 60, reps: 3 },
      ]);

      expect(added).toBe(2);
      expect([first.setOrder, second.setOrder, squat.setOrder]).toEqual([3, 4, 5]);
      expect(created.map((set) => set.setOrder)).toEqual([1, 2]);
      expect(created).toEqual([
        expect.objectContaining({
          logExerciseId: 'le-bench',
          weight: 40,
          reps: 5,
          setType: 'warmup',
          completionStatus: 'planned',
        }),
        expect.objectContaining({
          logExerciseId: 'le-bench',
          weight: 60,
          reps: 3,
          setType: 'warmup',
          completionStatus: 'planned',
        }),
      ]);
      expect(created.map((set) => parseSetPrescription(set.prescriptionJson))).toEqual([
        {
          plan: { weightKg: 40, reps: 5 },
          recommendation: { weightKg: 40, reps: 5 },
          warmupButton: true,
        },
        {
          plan: { weightKg: 60, reps: 3 },
          recommendation: { weightKg: 60, reps: 3 },
          warmupButton: true,
        },
      ]);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    });

    it('anchors on the first set still to be done, leaving finished sets where they are', async () => {
      const done = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'performed',
        setType: 'normal',
      });
      const next = setRecord({
        id: 'bench-2',
        logExerciseId: 'le-bench',
        setOrder: 2,
        completionStatus: 'planned',
        setType: 'normal',
      });
      const created = installWorkout([done, next]);

      await WorkoutLogExerciseService.addWarmupSets('le-bench', [{ weightKg: 40, reps: 5 }]);

      expect(done.setOrder).toBe(1);
      expect(next.setOrder).toBe(3);
      expect(created[0].setOrder).toBe(2);
    });

    it('does not stack a second ramp on an exercise that already has warm-ups', async () => {
      const warm = setRecord({
        id: 'w',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'planned',
        setType: 'warmup',
      });
      const work = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 2,
        completionStatus: 'planned',
        setType: 'normal',
      });
      installWorkout([warm, work]);

      expect(
        await WorkoutLogExerciseService.addWarmupSets('le-bench', [{ weightKg: 40, reps: 5 }])
      ).toBe(0);
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    it('adds nothing when no working set is left to warm up for, or nothing is prescribed', async () => {
      const done = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'performed',
        setType: 'normal',
      });
      installWorkout([done]);

      expect(
        await WorkoutLogExerciseService.addWarmupSets('le-bench', [{ weightKg: 40, reps: 5 }])
      ).toBe(0);
      expect(await WorkoutLogExerciseService.addWarmupSets('le-bench', [])).toBe(0);
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    it('removes only the warm-ups still to be done', async () => {
      const plannedWarm = setRecord({
        id: 'w1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'planned',
        setType: 'warmup',
      });
      const doneWarm = setRecord({
        id: 'w2',
        logExerciseId: 'le-bench',
        setOrder: 2,
        completionStatus: 'performed',
        setType: 'warmup',
      });
      const working = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 3,
        completionStatus: 'planned',
        setType: 'normal',
      });
      installWorkout([plannedWarm, doneWarm, working]);

      expect(await WorkoutLogExerciseService.removePlannedWarmupSets('le-bench')).toBe(1);

      expect(plannedWarm.deletedAt).toEqual(expect.any(Number));
      expect(doneWarm.deletedAt).toBeNull();
      expect(working.deletedAt).toBeNull();
    });

    it('does nothing when there are no planned warm-ups to remove', async () => {
      installWorkout([
        setRecord({
          id: 'bench-1',
          logExerciseId: 'le-bench',
          setOrder: 1,
          completionStatus: 'planned',
          setType: 'normal',
        }),
      ]);

      expect(await WorkoutLogExerciseService.removePlannedWarmupSets('le-bench')).toBe(0);
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });
  });
  describe('extra sets added in a live workout', () => {
    const setRecord = (fields: Record<string, unknown>) => {
      const row: any = { weight: 100, reps: 5, restTimeAfter: 60, deletedAt: null, ...fields };
      row.prepareUpdate = jest.fn((updater: (draft: any) => void) => {
        updater(row);
        return row;
      });
      return row;
    };

    function installWorkout(sets: any[], options: { trackingType?: string } = {}) {
      const created: any[] = [];
      mockDatabase.get.mockImplementation((table: string) => {
        if (table === 'workout_log_exercises') {
          const bench = {
            id: 'le-bench',
            workoutLogId: 'wl-1',
            ...(options.trackingType ? { exerciseId: 'ex-bench' } : {}),
          };
          const squat = { id: 'le-squat', workoutLogId: 'wl-1' };
          return {
            find: jest.fn().mockResolvedValue(bench),
            query: jest
              .fn()
              .mockReturnValue({ fetch: jest.fn().mockResolvedValue([bench, squat]) }),
          } as any;
        }
        if (table === 'exercises') {
          return {
            find: jest
              .fn()
              .mockResolvedValue(
                options.trackingType ? { id: 'ex-bench', trackingType: options.trackingType } : null
              ),
          } as any;
        }
        if (table === 'workout_log_sets') {
          return {
            query: jest.fn().mockReturnValue({ fetch: jest.fn().mockResolvedValue(sets) }),
            prepareCreate: jest.fn((builder: (record: any) => void) => {
              const record: any = {};
              builder(record);
              created.push(record);
              return record;
            }),
          } as any;
        }
        return collection() as any;
      });
      return created;
    }

    it('leaves every set where it was when the commit fails', async () => {
      const orders: Record<string, number> = { a: 1, b: 2, c: 3 };
      const row = (id: string, logExerciseId: string) => {
        const record: any = {
          id,
          logExerciseId,
          weight: 100,
          reps: 5,
          restTimeAfter: 60,
          deletedAt: null,
          completionStatus: 'planned',
          setType: 'normal',
          _raw: { set_order: orders[id] },
          _preparedState: null,
        };
        Object.defineProperty(record, 'setOrder', {
          get: () => record._raw.set_order,
          set: (value: number) => {
            record._raw.set_order = value;
          },
        });
        record.prepareUpdate = jest.fn((updater: (draft: any) => void) => {
          updater(record);
          return record;
        });
        return record;
      };
      const sets = [row('a', 'le-bench'), row('b', 'le-bench'), row('c', 'le-squat')];
      installWorkout(sets);
      mockDatabase.batch.mockRejectedValueOnce(new Error('disk full'));

      await expect(WorkoutLogExerciseService.addSet('le-bench')).rejects.toThrow('disk full');

      expect(sets.map((set) => set.setOrder)).toEqual([1, 2, 3]);
    });

    it('adds a planned set after the last one, copying the last working set and marking it extra', async () => {
      const first = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        weight: 80,
        reps: 8,
        restTimeAfter: 120,
        completionStatus: 'planned',
        setType: 'normal',
        repsInReserve: 2,
        rirRecorded: true,
      });
      const last = setRecord({
        id: 'bench-2',
        logExerciseId: 'le-bench',
        setOrder: 2,
        weight: 82.5,
        reps: 6,
        restTimeAfter: 150,
        completionStatus: 'planned',
        setType: 'normal',
        repsInReserve: 1,
        rirRecorded: true,
      });
      const created = installWorkout([first, last]);

      expect(await WorkoutLogExerciseService.addSet('le-bench')).toBe(true);

      expect(created).toHaveLength(1);
      expect(created[0]).toMatchObject({
        logExerciseId: 'le-bench',
        weight: 82.5,
        reps: 6,
        restTimeAfter: 150,
        setType: 'normal',
        completionStatus: 'planned',
        setOrder: 3,
      });
      expect(created[0].prescriptionJson).toContain('"extra":true');
    });

    it('moves every later set of the workout up one place and leaves earlier ones alone', async () => {
      const benchOne = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'performed',
        setType: 'normal',
      });
      const benchTwo = setRecord({
        id: 'bench-2',
        logExerciseId: 'le-bench',
        setOrder: 2,
        completionStatus: 'planned',
        setType: 'normal',
      });
      const squatOne = setRecord({
        id: 'squat-1',
        logExerciseId: 'le-squat',
        setOrder: 3,
        completionStatus: 'planned',
        setType: 'normal',
      });
      installWorkout([benchOne, benchTwo, squatOne]);

      expect(await WorkoutLogExerciseService.addSet('le-bench')).toBe(true);

      expect(benchOne.setOrder).toBe(1);
      expect(benchTwo.setOrder).toBe(2);
      expect(squatOne.setOrder).toBe(4);
    });

    it('copies the duration and distance of the source set into the new set', async () => {
      const source = setRecord({
        id: 'cardio-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        weight: 12,
        reps: 0,
        durationS: 95,
        distanceM: 1200,
        completionStatus: 'performed',
        setType: 'normal',
      });
      const created = installWorkout([source]);

      expect(await WorkoutLogExerciseService.addSet('le-bench')).toBe(true);

      expect(created[0]).toMatchObject({ durationS: 95, distanceM: 1200 });
    });

    it('adds a time set without projected reps while copying its time', async () => {
      const source = setRecord({
        id: 'plank-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        weight: 0,
        reps: 14,
        durationS: 95,
        distanceM: 1200,
        completionStatus: 'performed',
        setType: 'normal',
      });
      const created = installWorkout([source], { trackingType: 'duration' });

      expect(await WorkoutLogExerciseService.addSet('le-bench')).toBe(true);

      expect(created[0]).toMatchObject({ weight: 0, reps: 0, durationS: 95 });
      expect(created[0].distanceM).toBeUndefined();
      expect(JSON.parse(created[0].prescriptionJson)).toMatchObject({
        plan: { weightKg: 0, reps: 0 },
      });
    });

    it('adds a distance and weight set without projected reps', async () => {
      const source = setRecord({
        id: 'walk-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        weight: 20,
        reps: 14,
        durationS: 95,
        distanceM: 30,
        completionStatus: 'performed',
        setType: 'normal',
      });
      const created = installWorkout([source], { trackingType: 'distance_weight' });

      expect(await WorkoutLogExerciseService.addSet('le-bench')).toBe(true);

      expect(created[0]).toMatchObject({ weight: 20, reps: 0, distanceM: 30 });
      expect(created[0].durationS).toBeUndefined();
    });

    it('copies the effort target of a planned source set into the new set', async () => {
      const planned = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'planned',
        setType: 'normal',
        repsInReserve: 2,
        rirRecorded: true,
      });
      const created = installWorkout([planned]);

      await WorkoutLogExerciseService.addSet('le-bench');

      expect(created[0]).toMatchObject({ repsInReserve: 2, rirRecorded: true });
    });

    it('leaves the new set unrated when the source set was already performed', async () => {
      const performed = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'performed',
        setType: 'normal',
        repsInReserve: 3,
        rirRecorded: true,
      });
      const created = installWorkout([performed]);

      await WorkoutLogExerciseService.addSet('le-bench');

      expect(created[0]).toMatchObject({ repsInReserve: 0, rirRecorded: false });
      expect(created[0].completionStatus).toBe('planned');
    });

    it('makes the new set a normal set when the exercise only has warm-ups', async () => {
      const warmup = setRecord({
        id: 'bench-w1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'planned',
        setType: 'warmup',
      });
      const created = installWorkout([warmup]);

      expect(await WorkoutLogExerciseService.addSet('le-bench')).toBe(true);

      expect(created[0].setType).toBe('normal');
    });

    it.each(['drop_set', 'failure'])('adds a normal set after a %s set', async (setType) => {
      const source = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'performed',
        setType,
      });
      const created = installWorkout([source]);

      expect(await WorkoutLogExerciseService.addSet('le-bench')).toBe(true);

      expect(created[0].setType).toBe('normal');
    });

    it('writes nothing and returns false when the exercise has no sets', async () => {
      const created = installWorkout([]);

      expect(await WorkoutLogExerciseService.addSet('le-bench')).toBe(false);

      expect(created).toHaveLength(0);
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    const installRemoval = (sets: any[], setId: string) => {
      const target = sets.find((set) => set.id === setId);
      installTables({
        workout_log_sets: {
          find: jest.fn().mockResolvedValue(target),
          fetch: jest.fn().mockResolvedValue(sets),
        },
      });
    };

    it('soft-deletes any planned set in one batch', async () => {
      const planned = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        completionStatus: 'planned',
        setType: 'normal',
      });
      const other = setRecord({
        id: 'bench-2',
        logExerciseId: 'le-bench',
        completionStatus: 'planned',
        setType: 'normal',
      });
      installRemoval([planned, other], 'bench-1');

      expect(await WorkoutLogExerciseService.removeSet('bench-1')).toBe(true);

      expect(planned.deletedAt).toEqual(expect.any(Number));
      expect(other.deletedAt).toBeNull();
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    });

    it('soft-deletes a performed set once it is confirmed', async () => {
      const performed = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        completionStatus: 'performed',
        setType: 'normal',
      });
      const other = setRecord({
        id: 'bench-2',
        logExerciseId: 'le-bench',
        completionStatus: 'planned',
        setType: 'normal',
      });
      installRemoval([performed, other], 'bench-1');

      expect(await WorkoutLogExerciseService.removeSet('bench-1')).toBe(true);

      expect(performed.deletedAt).toEqual(expect.any(Number));
    });

    it('does not let a removed planned set read later as an unfinished prescription', async () => {
      const prescription = serializeSetPrescription({
        established: true,
        workingSetCount: 2,
        plan: { weightKg: 100, reps: 5 },
        recommendation: { weightKg: 100, reps: 5 },
      });
      const removed = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        completionStatus: 'planned',
        setType: 'normal',
        prescriptionJson: prescription,
      });
      const remaining = setRecord({
        id: 'bench-2',
        logExerciseId: 'le-bench',
        completionStatus: 'planned',
        setType: 'normal',
        prescriptionJson: prescription,
      });
      installRemoval([removed, remaining], 'bench-1');

      expect(await WorkoutLogExerciseService.removeSet('bench-1')).toBe(true);

      expect(JSON.parse(remaining.prescriptionJson)).toMatchObject({ workingSetCount: 1 });
      expect(remaining.updatedAt).toEqual(expect.any(Number));
    });

    it('leaves the prescription count alone when the removed set was an extra or a warm-up', async () => {
      const prescription = serializeSetPrescription({
        established: true,
        workingSetCount: 2,
        plan: { weightKg: 100, reps: 5 },
        recommendation: { weightKg: 100, reps: 5 },
      });
      const remaining = setRecord({
        id: 'bench-2',
        logExerciseId: 'le-bench',
        completionStatus: 'planned',
        setType: 'normal',
        prescriptionJson: prescription,
      });
      const extra = setRecord({
        id: 'extra-1',
        logExerciseId: 'le-bench',
        completionStatus: 'planned',
        setType: 'normal',
        prescriptionJson: serializeSetPrescription({
          plan: { weightKg: 100, reps: 5 },
          recommendation: { weightKg: 100, reps: 5 },
          extra: true,
        }),
      });
      installRemoval([extra, remaining], 'extra-1');

      expect(await WorkoutLogExerciseService.removeSet('extra-1')).toBe(true);
      expect(remaining.prescriptionJson).toBe(prescription);

      const warmup = setRecord({
        id: 'w-1',
        logExerciseId: 'le-bench',
        completionStatus: 'planned',
        setType: 'warmup',
      });
      installRemoval([warmup, remaining], 'w-1');

      expect(await WorkoutLogExerciseService.removeSet('w-1')).toBe(true);
      expect(remaining.prescriptionJson).toBe(prescription);
    });

    it('refuses to remove the only set of an exercise', async () => {
      const only = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        completionStatus: 'planned',
        setType: 'normal',
      });
      installRemoval([only], 'bench-1');

      expect(await WorkoutLogExerciseService.removeSet('bench-1')).toBe(false);

      expect(only.deletedAt).toBeNull();
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    it('refuses to remove an already deleted set', async () => {
      const deleted = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        completionStatus: 'planned',
        setType: 'normal',
        deletedAt: 5,
      });
      installRemoval([deleted], 'bench-1');

      expect(await WorkoutLogExerciseService.removeSet('bench-1')).toBe(false);
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });
  });

  describe('setPendingRest', () => {
    const setRecord = (fields: Record<string, unknown>) => {
      const row: any = { restTimeAfter: 60, deletedAt: null, ...fields };
      row.prepareUpdate = jest.fn((updater: (draft: any) => void) => {
        updater(row);
        return row;
      });
      return row;
    };

    it('changes only the working sets still to do, within the rest limits', async () => {
      const performed = setRecord({ id: 'a', completionStatus: 'performed' });
      const warmup = setRecord({ id: 'w', completionStatus: 'planned', setType: 'warmup' });
      const pending = setRecord({ id: 'b', completionStatus: 'planned' });
      installTables({
        workout_log_sets: [performed, warmup, pending],
      });

      expect(await WorkoutLogExerciseService.setPendingRest('le-1', 99999)).toBe(1);

      expect(performed.restTimeAfter).toBe(60);
      expect(warmup.restTimeAfter).toBe(60);
      expect(pending.restTimeAfter).toBe(600);
    });
  });
});
