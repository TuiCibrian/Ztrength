import { act, renderHook, waitFor } from '@testing-library/react';

import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { useSessionRecords } from '@/hooks/useSessionRecords';
import { playRecordCue } from '@/services/RecordCueService';

jest.mock('@/database/services/WorkoutAnalytics', () => ({
  WorkoutAnalytics: { getExerciseRecordHistory: jest.fn() },
}));

jest.mock('@/services/RecordCueService', () => ({
  playRecordCue: jest.fn(async () => {}),
}));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const getHistory = WorkoutAnalytics.getExerciseRecordHistory as jest.Mock;
const playCue = playRecordCue as jest.Mock;

const exercise = (id: string, trackingType = 'weight_reps') =>
  ({
    id,
    name: `Exercise ${id}`,
    equipmentType: 'barbell',
    trackingType,
  }) as never;

const set = (id: string, overrides: Record<string, unknown> = {}) =>
  ({
    id,
    logExerciseId: `log-${id}`,
    exerciseId: 'ex-1',
    weight: 100,
    reps: 5,
    completionStatus: 'performed',
    setType: 'normal',
    setOrder: 1,
    createdAt: 1,
    repsInReserve: 0,
    restTimeAfter: 60,
    ...overrides,
  }) as never;

const history = [
  {
    id: 'h1',
    weight: 100,
    reps: 5,
    setType: 'normal',
    completionStatus: 'performed',
  },
];

function renderRecords(
  sets: ReturnType<typeof set>[],
  overrides: Partial<Parameters<typeof useSessionRecords>[0]> = {}
) {
  return renderHook(
    (props: { sets: ReturnType<typeof set>[] }) =>
      useSessionRecords({
        workoutLogId: 'w1',
        workoutStartedAt: 1000,
        sets: props.sets,
        exercises: [exercise('ex-1')],
        bodyWeightKg: 75,
        noticesEnabled: true,
        soundEnabled: true,
        ...overrides,
      }),
    { initialProps: { sets } }
  );
}

describe('useSessionRecords', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getHistory.mockResolvedValue(history);
  });

  it('loads the history of each exercise once, not on every set update', async () => {
    const call = renderRecords([set('s1', { weight: 105 })], {
      exercises: [exercise('ex-1')],
    });
    const { result, rerender } = call;

    await waitFor(() => expect(result.current.recordMap.has('s1')).toBe(true));
    expect(getHistory).toHaveBeenCalledTimes(1);

    rerender({
      sets: [set('s1', { weight: 105 }), set('s2', { weight: 110, setOrder: 2 })],
    });
    await act(async () => {});

    expect(getHistory).toHaveBeenCalledTimes(1);
    expect(result.current.recordMap.get('s2')?.kind).toBe('weight');
  });

  it('shows a notice and cup for a beating set, then drops both when it becomes a warm-up', async () => {
    const { result, rerender } = renderRecords([
      set('s1', { weight: 105, completionStatus: 'planned' }),
    ]);

    await waitFor(() =>
      expect(result.current.evaluateCompletedSet('s1', { weight: 105, reps: 5 })).not.toBeNull()
    );
    const record = result.current.evaluateCompletedSet('s1', { weight: 105, reps: 5 });
    expect(record?.kind).toBe('weight');
    expect(record?.previousValue).toBe(100);

    rerender({ sets: [set('s1', { weight: 105 })] });
    act(() => {
      if (record) {
        result.current.showNotice(record);
      }
    });

    expect(playCue).toHaveBeenCalledTimes(1);
    expect(result.current.notice?.setId).toBe('s1');
    expect(result.current.recordMap.has('s1')).toBe(true);

    rerender({ sets: [set('s1', { weight: 105, setType: 'warmup' })] });
    expect(result.current.notice).toBeNull();
    expect(result.current.recordMap.has('s1')).toBe(false);
  });

  it('has no notice for a first time exercise, an equal mark or a warm-up', async () => {
    getHistory.mockResolvedValue([]);
    const first = renderRecords([set('s1', { weight: 105, completionStatus: 'planned' })]);
    await waitFor(() => expect(getHistory).toHaveBeenCalledTimes(1));
    expect(first.result.current.evaluateCompletedSet('s1', { weight: 105, reps: 5 })).toBeNull();

    getHistory.mockResolvedValue(history);
    const equal = renderRecords(
      [
        set('canary', { weight: 200, completionStatus: 'performed', setOrder: 1 }),
        set('s2', { weight: 100, reps: 5, completionStatus: 'planned', setOrder: 2 }),
        set('s3', {
          weight: 105,
          setType: 'warmup',
          completionStatus: 'planned',
          setOrder: 3,
        }),
      ],
      { workoutLogId: 'w2' }
    );
    await waitFor(() => expect(equal.result.current.recordMap.has('canary')).toBe(true));
    expect(equal.result.current.evaluateCompletedSet('s2', { weight: 100, reps: 5 })).toBeNull();
    expect(equal.result.current.evaluateCompletedSet('s3', { weight: 105, reps: 5 })).toBeNull();
  });

  it('counts earlier sets of the same workout as history for the next one', async () => {
    const { result } = renderRecords([
      set('s1', { weight: 105, setOrder: 1 }),
      set('s2', { weight: 110, completionStatus: 'planned', setOrder: 2 }),
    ]);

    await waitFor(() => expect(result.current.recordMap.has('s1')).toBe(true));
    const record = result.current.evaluateCompletedSet('s2', { weight: 110, reps: 5 });
    expect(record?.kind).toBe('weight');
    expect(record?.previousValue).toBe(105);
  });

  it('keeps the cup when notices are off and skips the sound when sound is off', async () => {
    const silent = renderRecords([set('s1', { weight: 105 })], {
      noticesEnabled: false,
      soundEnabled: true,
    });
    await waitFor(() => expect(silent.result.current.recordMap.has('s1')).toBe(true));
    act(() => {
      const record = silent.result.current.evaluateCompletedSet('s1', { weight: 105, reps: 5 });
      if (record) {
        silent.result.current.showNotice(record);
      }
    });
    expect(silent.result.current.notice).toBeNull();
    expect(playCue).not.toHaveBeenCalled();
    expect(silent.result.current.recordMap.has('s1')).toBe(true);

    getHistory.mockResolvedValue(history);
    const muted = renderRecords([set('s1', { weight: 105 })], {
      noticesEnabled: true,
      soundEnabled: false,
      workoutLogId: 'w-muted',
    });
    await waitFor(() => expect(muted.result.current.recordMap.has('s1')).toBe(true));
    act(() => {
      const record = muted.result.current.evaluateCompletedSet('s1', { weight: 105, reps: 5 });
      if (record) {
        muted.result.current.showNotice(record);
      }
    });
    expect(muted.result.current.notice?.setId).toBe('s1');
    expect(playCue).not.toHaveBeenCalled();
  });
});
