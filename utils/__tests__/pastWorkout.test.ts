import {
  buildPastWorkoutWindow,
  defaultPastWorkoutTiming,
  draftSetToEditorSet,
  editorSetToDraftSet,
  intervalsOverlap,
  isPastWorkoutInFuture,
  PAST_WORKOUT_FALLBACK_START_MINUTES,
  pastWorkoutDraftIsSaveable,
  pastWorkoutOverlapsActive,
  pastWorkoutOverlapsWorkout,
  pastWorkoutSetProblem,
  type PastWorkoutDraftExercise,
  type PastWorkoutDraftSet,
  usualStartMinutesFromTimestamp,
} from '@/utils/pastWorkout';
import { trainingRules } from '@/utils/rules/training';
import { getTimezoneAt } from '@/utils/timezone';

const day = new Date(2026, 11, 18);

function set(overrides: Partial<PastWorkoutDraftSet> = {}): PastWorkoutDraftSet {
  return {
    key: 'set-1',
    weightKg: 80,
    reps: 5,
    partials: 0,
    restTimeAfter: 90,
    repsInReserve: 0,
    rirRecorded: false,
    setType: 'normal',
    ...overrides,
  };
}

describe('past workout timing window', () => {
  it('starts at the selected local day and time and adds duration as elapsed time', () => {
    const window = buildPastWorkoutWindow(day, 18 * 60 + 30, 65);

    expect(window).not.toBeNull();
    expect(window!.startedAt).toBe(new Date(2026, 11, 18, 18, 30, 0, 0).getTime());
    expect(window!.completedAt).toBe(window!.startedAt + 65 * 60_000);
    expect(window!.timezone).toBe(getTimezoneAt(window!.startedAt));
  });

  it('allows midnight and a workout that crosses midnight', () => {
    const midnight = buildPastWorkoutWindow(day, 0, 60);
    expect(midnight!.startedAt).toBe(new Date(2026, 11, 18, 0, 0, 0, 0).getTime());
    expect(midnight!.completedAt).toBe(new Date(2026, 11, 18, 1, 0, 0, 0).getTime());

    const late = buildPastWorkoutWindow(day, 23 * 60 + 30, 60);
    expect(new Date(late!.startedAt).getDate()).toBe(18);
    expect(new Date(late!.completedAt).getDate()).toBe(19);
    expect(new Date(late!.completedAt).getHours()).toBe(0);
    expect(new Date(late!.completedAt).getMinutes()).toBe(30);
  });

  it('rejects invalid times and durations', () => {
    expect(buildPastWorkoutWindow(day, -1, 60)).toBeNull();
    expect(buildPastWorkoutWindow(day, 1440, 60)).toBeNull();
    expect(buildPastWorkoutWindow(day, 60, 0)).toBeNull();
    expect(buildPastWorkoutWindow(day, 60, 1.5)).toBeNull();
    expect(buildPastWorkoutWindow(new Date(Number.NaN), 60, 30)).toBeNull();
  });

  it('detects future workouts', () => {
    const window = buildPastWorkoutWindow(day, 18 * 60, 60)!;
    expect(isPastWorkoutInFuture(window, window.startedAt - 1)).toBe(true);
    expect(isPastWorkoutInFuture(window, window.completedAt - 1)).toBe(true);
    expect(isPastWorkoutInFuture(window, window.completedAt)).toBe(false);
  });

  it('treats intervals as half open and never overlaps a finished workout without an end', () => {
    expect(intervalsOverlap(0, 60, 30, 90)).toBe(true);
    expect(intervalsOverlap(0, 60, 60, 120)).toBe(false);
    const window = buildPastWorkoutWindow(day, 10 * 60, 60)!;
    expect(
      pastWorkoutOverlapsWorkout(window, {
        startedAt: window.startedAt + 30 * 60_000,
        completedAt: window.completedAt + 30 * 60_000,
      })
    ).toBe(true);
    expect(pastWorkoutOverlapsWorkout(window, { startedAt: window.startedAt })).toBe(false);
  });

  it('overlaps the active workout window until now', () => {
    const window = buildPastWorkoutWindow(day, 10 * 60, 60)!;
    expect(
      pastWorkoutOverlapsActive(window, window.startedAt + 30 * 60_000, window.completedAt)
    ).toBe(true);
    expect(
      pastWorkoutOverlapsActive(window, window.completedAt, window.completedAt + 30 * 60_000)
    ).toBe(false);
    expect(pastWorkoutOverlapsActive(window, null, window.completedAt)).toBe(false);
  });

  it('keeps the past-workout default duration rules in training rules', () => {
    expect(trainingRules.pastWorkout).toEqual({
      defaultDurationMinutes: 60,
      durationStepMinutes: 5,
      maxDurationHours: 24,
    });
  });

  it('takes the start hour from the last workout and falls back to 18:00', () => {
    expect(usualStartMinutesFromTimestamp(new Date(2026, 10, 3, 7, 45).getTime())).toBe(7 * 60);
    expect(usualStartMinutesFromTimestamp(null)).toBe(PAST_WORKOUT_FALLBACK_START_MINUTES);
    expect(PAST_WORKOUT_FALLBACK_START_MINUTES).toBe(18 * 60);
  });

  it('uses the usual start hour for a past day instead of the present time', () => {
    const now = new Date(2026, 11, 18, 21, 40);
    expect(
      defaultPastWorkoutTiming({
        day,
        now,
        usualStartMinutes: 7 * 60,
        defaultDurationMinutes: 60,
      })
    ).toEqual({ startMinutes: 7 * 60, durationMinutes: 60 });
    expect(
      defaultPastWorkoutTiming({
        day,
        now,
        usualStartMinutes: null,
        defaultDurationMinutes: 60,
      })
    ).toEqual({ startMinutes: 18 * 60, durationMinutes: 60 });
  });

  it('never ends a today default workout in the future', () => {
    const today = new Date(2026, 11, 18);
    const now = (hour: number, minute: number) => new Date(2026, 11, 18, hour, minute);
    const cases = [
      {
        time: now(19, 30),
        usual: 18 * 60,
        expected: { startMinutes: 18 * 60, durationMinutes: 60 },
      },
      {
        time: now(10, 15),
        usual: 18 * 60,
        expected: { startMinutes: 9 * 60 + 15, durationMinutes: 60 },
      },
      { time: now(0, 20), usual: 18 * 60, expected: { startMinutes: 0, durationMinutes: 20 } },
      { time: now(8, 5), usual: 7 * 60, expected: { startMinutes: 7 * 60, durationMinutes: 60 } },
    ];
    for (const item of cases) {
      const timing = defaultPastWorkoutTiming({
        day: today,
        now: item.time,
        usualStartMinutes: item.usual,
        defaultDurationMinutes: 60,
      });
      expect(timing).toEqual(item.expected);
      expect(timing.startMinutes + timing.durationMinutes).toBeLessThanOrEqual(
        item.time.getHours() * 60 + item.time.getMinutes()
      );
    }
  });
});

describe('past workout editor set conversion', () => {
  it('keeps imperial weights at the stored value when untouched', () => {
    const stored = set({ weightKg: 100 });
    const editor = draftSetToEditorSet(stored, 'weight_reps', 'imperial', 'imperial', 'en-US');
    expect(editor.weight).toBeCloseTo(220.462, 3);
    const roundTripped = editorSetToDraftSet(
      { ...editor, id: 'set-1' },
      'weight_reps',
      'imperial',
      'imperial',
      'en-US'
    );
    expect(roundTripped.weightKg).toBeCloseTo(100, 5);
  });

  it('converts typed duration and distance sets', () => {
    const timed = set({
      weightKg: 0,
      reps: 0,
      durationS: 90,
    });
    const editor = draftSetToEditorSet(timed, 'duration', 'metric', 'metric', 'es-ES');
    expect(editor.durationText).toBe('1:30');
    const saved = editorSetToDraftSet(
      { ...editor, id: 'set-1' },
      'duration',
      'metric',
      'metric',
      'es-ES'
    );
    expect(saved.durationS).toBe(90);
    expect(saved.reps).toBe(0);
    expect(saved.weightKg).toBe(0);

    const distance = set({
      weightKg: 0,
      reps: 0,
      distanceM: 1609.344,
      durationS: 600,
    });
    const distanceEditor = draftSetToEditorSet(
      distance,
      'distance_duration',
      'metric',
      'imperial',
      'en-US'
    );
    expect(distanceEditor.distanceText).toBe('1');
    expect(distanceEditor.durationText).toBe('10:00');
    const distanceSaved = editorSetToDraftSet(
      { ...distanceEditor, id: 'set-1' },
      'distance_duration',
      'metric',
      'imperial',
      'en-US'
    );
    expect(distanceSaved.distanceM).toBeCloseTo(1609.344, 3);
    expect(distanceSaved.durationS).toBe(600);
  });

  it('preserves set type and note through editor fields', () => {
    const stored = set({ setType: 'warmup', setNote: 'Easy' });
    const editor = draftSetToEditorSet(stored, 'weight_reps', 'metric', 'metric', 'en-US');
    expect(editor.setType).toBe('warmup');
    expect(editor.setNote).toBe('Easy');
    const saved = editorSetToDraftSet(
      { ...editor, id: 'set-1' },
      'weight_reps',
      'metric',
      'metric',
      'en-US'
    );
    expect(saved.setType).toBe('warmup');
    expect(saved.setNote).toBe('Easy');
  });

  it('flags missing values per tracking type and only saves valid drafts', () => {
    expect(pastWorkoutSetProblem(set({ reps: 0 }), 'weight_reps')).toBe('reps');
    expect(pastWorkoutSetProblem(set({ weightKg: 0, reps: 5 }), 'weight_reps')).toBeNull();
    expect(
      pastWorkoutSetProblem(set({ weightKg: 0, reps: 0, durationS: 30 }), 'duration')
    ).toBeNull();
    expect(pastWorkoutSetProblem(set({ weightKg: 0, reps: 0 }), 'duration')).toBe('duration');
    const empty: PastWorkoutDraftExercise = {
      key: 'ex-1',
      exerciseId: 'exercise-1',
      name: 'Plank',
      trackingType: 'duration',
      sets: [],
    };
    expect(pastWorkoutDraftIsSaveable([empty])).toBe(false);
    expect(pastWorkoutDraftIsSaveable([{ ...empty, sets: [set({ durationS: 60 })] }])).toBe(true);
  });
});
