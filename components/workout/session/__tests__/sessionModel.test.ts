import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import {
  serializeProgressionRule,
  serializeSessionProgression,
} from '@/utils/progressionRuleSchema';
import { serializeSetPrescription } from '@/utils/setPrescription';

import {
  blockNoticeAdjustment,
  blockRest,
  buildSessionBlocks,
  canRevertStartAdjustment,
  guidanceStateFor,
  sessionTotals,
  workTimerRestSuppressed,
} from '../sessionModel';

const set = (fields: Partial<EnrichedWorkoutLogSet>): EnrichedWorkoutLogSet =>
  ({
    id: fields.id ?? 's',
    logExerciseId: 'le-1',
    exerciseId: 'bench',
    setOrder: 1,
    weight: 60,
    reps: 10,
    repsInReserve: 0,
    partials: 0,
    completionStatus: 'planned',
    setType: 'normal',
    isSkipped: false,
    ...fields,
  }) as EnrichedWorkoutLogSet;

describe('buildSessionBlocks', () => {
  it('numbers working sets within each exercise, not across the workout', () => {
    const blocks = buildSessionBlocks([
      set({ id: 'a1', setOrder: 1 }),
      set({ id: 'a2', setOrder: 2 }),
      set({ id: 'b0', setOrder: 3, logExerciseId: 'le-2', exerciseId: 'row', setType: 'warmup' }),
      set({ id: 'b1', setOrder: 4, logExerciseId: 'le-2', exerciseId: 'row' }),
    ]);
    expect(blocks.map((block) => block.rows.map((row) => row.workingNumber))).toEqual([
      [1, 2],
      [null, 1],
    ]);
    expect(blocks[1].workingCount).toBe(1);
  });

  it('leaves drop and failure sets out of the working numbers', () => {
    const blocks = buildSessionBlocks([
      set({ id: 'a1', setOrder: 1 }),
      set({ id: 'a2', setOrder: 2, setType: 'drop_set' }),
      set({ id: 'a3', setOrder: 3, setType: 'failure' }),
      set({ id: 'a4', setOrder: 4 }),
    ]);
    expect(blocks[0].rows.map((row) => row.workingNumber)).toEqual([1, null, null, 2]);
    expect(blocks[0].workingCount).toBe(2);
  });

  it('focuses the first planned set and counts resolved ones', () => {
    const [block] = buildSessionBlocks([
      set({ id: 'a1', setOrder: 1, completionStatus: 'performed' }),
      set({ id: 'a2', setOrder: 2, completionStatus: 'skipped' }),
      set({ id: 'a3', setOrder: 3 }),
    ]);
    expect(block.focus.id).toBe('a3');
    expect(block.doneCount).toBe(2);
  });

  it('focuses the last set once every set is resolved', () => {
    const [block] = buildSessionBlocks([
      set({ id: 'a1', setOrder: 1, completionStatus: 'performed' }),
      set({ id: 'a2', setOrder: 2, completionStatus: 'performed' }),
    ]);
    expect(block.focus.id).toBe('a2');
  });
});

describe('sessionTotals', () => {
  it('counts only performed working sets, never warm-ups, planned or skipped ones', () => {
    expect(
      sessionTotals([
        set({ id: 'w', setType: 'warmup', completionStatus: 'performed', weight: 20 }),
        set({ id: 'a', completionStatus: 'performed', weight: 65, reps: 8 }),
        set({ id: 'b', completionStatus: 'skipped' }),
        set({ id: 'c' }),
      ])
    ).toEqual({ workingSets: 1, volumeKg: 520 });
  });

  it('counts performed drop and failure sets in volume and sets, and drops warm-ups', () => {
    expect(
      sessionTotals([
        set({ id: 'w', setType: 'warmup', completionStatus: 'performed', weight: 20, reps: 10 }),
        set({ id: 'd', setType: 'drop_set', completionStatus: 'performed', weight: 40, reps: 8 }),
        set({ id: 'f', setType: 'failure', completionStatus: 'performed', weight: 50, reps: 5 }),
      ])
    ).toEqual({ workingSets: 2, volumeKg: 40 * 8 + 50 * 5 });
  });

  it('leaves null bodyweight exercises on the v8 weight x reps volume', () => {
    expect(
      sessionTotals(
        [
          set({
            completionStatus: 'performed',
            equipmentType: 'bodyweight',
            reps: 10,
            trackingType: null,
            weight: 0,
          }),
        ],
        { bodyWeightKg: 80 }
      )
    ).toEqual({ workingSets: 1, volumeKg: 0 });
  });

  it('uses the effective load of tracking types and ignores time and distance volume', () => {
    expect(
      sessionTotals(
        [
          set({
            completionStatus: 'performed',
            equipmentType: 'bodyweight',
            reps: 8,
            trackingType: 'bodyweight_weighted',
            weight: 10,
          }),
          set({
            completionStatus: 'performed',
            reps: 10,
            trackingType: 'bodyweight_assisted',
            weight: 25,
          }),
          set({
            completionStatus: 'performed',
            durationS: 60,
            reps: 0,
            trackingType: 'duration',
            weight: 0,
          }),
        ],
        { bodyWeightKg: 80 }
      )
    ).toEqual({ workingSets: 3, volumeKg: 720 + 550 });
  });

  it('counts a legacy set without its type values as v8 weight x reps', () => {
    expect(
      sessionTotals([
        set({
          completionStatus: 'performed',
          durationS: undefined,
          reps: 10,
          trackingType: 'duration',
          weight: 20,
        }),
      ])
    ).toEqual({ workingSets: 1, volumeKg: 200 });
  });
});

describe('blockNoticeAdjustment', () => {
  const adjustment = JSON.stringify({
    cause: 'repeat',
    field: 'weight',
    from: 80,
    to: 90,
    plan: { weightKg: 80, reps: 10 },
    last: { weightKg: 90, reps: 10, averageRepsInReserve: 2 },
    now: { weightKg: 90, reps: 10 },
  });

  it('shows the start adjustment from the first working set even while the warm-up is still planned', () => {
    const [block] = buildSessionBlocks([
      set({ id: 'w', setOrder: 1, setType: 'warmup', weight: 40, reps: 10 }),
      set({ id: 's1', setOrder: 2, weight: 90, reps: 10, adjustmentJson: adjustment }),
      set({ id: 's2', setOrder: 3, weight: 90, reps: 10 }),
    ]);

    expect(block.focus.id).toBe('w');
    expect(blockNoticeAdjustment(block)).toMatchObject({ cause: 'repeat', to: 90 });
  });

  it('keeps the same notice after the warm-up and the working sets are completed or reopened', () => {
    const rows = [
      set({ id: 'w', setOrder: 1, setType: 'warmup', weight: 40, reps: 10 }),
      set({ id: 's1', setOrder: 2, weight: 90, reps: 10, adjustmentJson: adjustment }),
      set({ id: 's2', setOrder: 3, weight: 90, reps: 10 }),
    ];
    const [planned] = buildSessionBlocks(rows);
    const [warmed] = buildSessionBlocks([
      { ...rows[0], completionStatus: 'performed' },
      rows[1],
      rows[2],
    ]);
    const [done] = buildSessionBlocks([
      { ...rows[0], completionStatus: 'performed' },
      { ...rows[1], completionStatus: 'performed' },
      { ...rows[2], completionStatus: 'performed' },
    ]);
    const [reopened] = buildSessionBlocks([
      { ...rows[0], completionStatus: 'performed' },
      { ...rows[1], completionStatus: 'planned' },
      rows[2],
    ]);

    for (const block of [planned, warmed, done, reopened]) {
      expect(blockNoticeAdjustment(block)).toMatchObject({ cause: 'repeat', to: 90 });
      expect(canRevertStartAdjustment(block)).toBe(true);
    }
  });
});

describe('blockRest', () => {
  it('reads the rest of the next working set and allows a change while one is left', () => {
    const [block] = buildSessionBlocks([
      set({ id: 'w', setOrder: 1, setType: 'warmup', restTimeAfter: 45 }),
      set({ id: 'a', setOrder: 2, completionStatus: 'performed', restTimeAfter: 60 }),
      set({ id: 'b', setOrder: 3, restTimeAfter: 120 }),
    ]);
    expect(blockRest(block)).toEqual({ restTimeAfter: 120, editable: true });
  });

  it('refuses a change once every working set is resolved', () => {
    const [block] = buildSessionBlocks([
      set({ id: 'a', completionStatus: 'performed', restTimeAfter: 60 }),
    ]);
    expect(blockRest(block)).toEqual({ restTimeAfter: 60, editable: false });
  });
});

describe('guidanceStateFor', () => {
  const gym = {
    barWeightKg: 20,
    plates: [{ weightKg: 20, count: 4 }],
    weightIncrementKg: 2.5,
  } as never;
  const ruled = serializeProgressionRule({ type: 'double_progression', repMin: 8, repMax: 12 });

  it('says "Needs attention" when the target cannot be built on the gym bar', () => {
    const [block] = buildSessionBlocks([set({ weight: 63, progressionJson: ruled })]);
    expect(guidanceStateFor(block, { equipmentType: 'barbell', gym })).toBe('attention');
  });

  it('names the user’s own rule', () => {
    const [block] = buildSessionBlocks([set({ weight: 60, progressionJson: ruled })]);
    expect(guidanceStateFor(block, { equipmentType: 'barbell', gym: null })).toBe('rule');
  });

  it('is still learning a percentage rule that has no training max yet', () => {
    const rule = serializeProgressionRule({
      type: 'percentage',
      reps: 5,
      percentOfTrainingMax: 80,
      trainingMaxPercent: 90,
    });
    const [learning] = buildSessionBlocks([set({ progressionJson: rule })]);
    expect(guidanceStateFor(learning, { gym: null })).toBe('learning');

    const withTm = serializeSessionProgression(
      { type: 'percentage', reps: 5, percentOfTrainingMax: 80, trainingMaxPercent: 90 },
      { trainingMaxKg: 100 }
    );
    const [known] = buildSessionBlocks([set({ progressionJson: withTm })]);
    expect(guidanceStateFor(known, { gym: null })).toBe('rule');
  });

  it('separates a suggestion with history from one still learning', () => {
    const withHistory = serializeSetPrescription({
      plan: { weightKg: 60, reps: 10 },
      recommendation: { weightKg: 62.5, reps: 10 },
      previous: { weightKg: 60, reps: 10 },
    });
    const [suggested] = buildSessionBlocks([set({ prescriptionJson: withHistory })]);
    expect(guidanceStateFor(suggested, { gym: null })).toBe('suggested');
    const [fresh] = buildSessionBlocks([set({})]);
    expect(guidanceStateFor(fresh, { gym: null })).toBe('learning');
  });

  it('calls last time’s targets "same as last time", not a suggestion', () => {
    const unchanged = serializeSetPrescription({
      plan: { weightKg: 60, reps: 10 },
      recommendation: { weightKg: 60, reps: 10 },
      previous: { weightKg: 60, reps: 10 },
    });
    const [holding] = buildSessionBlocks([set({ prescriptionJson: unchanged })]);
    expect(guidanceStateFor(holding, { gym: null })).toBe('holding');
  });
});

describe('canRevertStartAdjustment', () => {
  const lighterWeek = serializeSetPrescription({
    established: true,
    plan: { weightKg: 0, reps: 10 },
    recommendation: { weightKg: 0, reps: 10 },
    planRepsInReserve: 1,
    droppedSetIds: ['gone'],
  });

  it('offers undo for a bodyweight lighter week that only removed a set', () => {
    const [block] = buildSessionBlocks([set({ id: 'a1', prescriptionJson: lighterWeek })]);
    expect(block.focus.adjustment).toBeUndefined();
    expect(canRevertStartAdjustment(block)).toBe(true);
  });

  it('offers nothing when no adjustment was made', () => {
    const [block] = buildSessionBlocks([set({ id: 'a1' })]);
    expect(canRevertStartAdjustment(block)).toBe(false);
  });

  it('stores previous without suggesting a change or offering a revert in a copied plan', () => {
    const copied = serializeSetPrescription({
      established: true,
      plan: { weightKg: 60, reps: 10 },
      recommendation: { weightKg: 60, reps: 10 },
      previous: { weightKg: 62.5, reps: 10 },
      routinePrevious: { weightKg: 60, reps: 10 },
      workingSetCount: 1,
    });
    const [block] = buildSessionBlocks([set({ id: 'a1', prescriptionJson: copied })]);
    expect(block.rows[0].prescription?.previous).toEqual({ weightKg: 62.5, reps: 10 });
    expect(guidanceStateFor(block, { gym: null })).toBe('holding');
    expect(canRevertStartAdjustment(block)).toBe(false);
  });
});

describe('workTimerRestSuppressed', () => {
  it('suppresses rest when the next planned set after the timed focus is a drop set', () => {
    const rows = [
      set({ id: 'a1', setOrder: 1, completionStatus: 'planned' }),
      set({ id: 'a2', setOrder: 2, completionStatus: 'planned', setType: 'drop_set' }),
    ];
    const [block] = buildSessionBlocks(rows);
    expect(workTimerRestSuppressed(rows, block)).toBe(true);
    expect(workTimerRestSuppressed(rows, block, 'a1')).toBe(true);
  });

  it('does not treat the timed set itself being a drop set as a reason to skip the next set’s rest', () => {
    const rows = [
      set({ id: 'a1', setOrder: 1, completionStatus: 'planned', setType: 'drop_set' }),
      set({ id: 'a2', setOrder: 2, completionStatus: 'planned', setType: 'normal' }),
    ];
    const [block] = buildSessionBlocks(rows);
    expect(workTimerRestSuppressed(rows, block)).toBe(false);
  });

  it('checks the timed set rather than the focus when they differ', () => {
    const rows = [
      set({ id: 'a1', setOrder: 1, completionStatus: 'planned', setType: 'normal' }),
      set({ id: 'a2', setOrder: 2, completionStatus: 'planned', setType: 'normal' }),
      set({ id: 'a3', setOrder: 3, completionStatus: 'planned', setType: 'drop_set' }),
    ];
    const [block] = buildSessionBlocks(rows);
    expect(workTimerRestSuppressed(rows, block, 'a2')).toBe(true);
    expect(workTimerRestSuppressed(rows, block, 'a1')).toBe(false);
  });
});
