import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import { setTrackingType } from '@/utils/exerciseTracking';
import { parseTrackingDistanceInput } from '@/utils/trackingFormat';

import {
  draftFromPrevious,
  draftFromSet,
  linkEffortPatch,
  liveWeightKg,
  reconcileDistanceDraft,
  reconcileWeightDraft,
  effortDraftProblems,
  setDraftProblem,
  stampWeightPatch,
  stepInput,
  valuesFromDraft,
} from '../setDraft';

const set = (fields: Partial<EnrichedWorkoutLogSet> = {}) =>
  ({
    id: 's',
    weight: 62.5,
    reps: 8,
    repsInReserve: 0,
    partials: 0,
    completionStatus: 'planned',
    ...fields,
  }) as EnrichedWorkoutLogSet;

describe('draftFromSet', () => {
  it('shows the set in the locale’s decimal separator and the exercise’s unit', () => {
    expect(draftFromSet(set(), 'metric', 'nl-NL').weight).toBe('62,5');
    expect(draftFromSet(set(), 'metric', 'en-US').weight).toBe('62.5');
    expect(draftFromSet(set({ weight: 100 }), 'imperial', 'en-US').weight).toBe('220.5');
  });

  it('leaves effort empty for an unrated set rather than showing a 0 that reads as failure', () => {
    expect(draftFromSet(set({ rirRecorded: false }), 'metric', 'en-US').rir).toBe('');
    expect(draftFromSet(set({ rirRecorded: true, repsInReserve: 0 }), 'metric', 'en-US').rir).toBe(
      '0'
    );
    expect(
      draftFromSet(set({ completionStatus: 'performed', repsInReserve: 2 }), 'metric', 'en-US').rir
    ).toBe('2');
  });

  it('hides the automatic failure 0 RIR but keeps a rating the person gave', () => {
    expect(
      draftFromSet(
        set({
          setType: 'failure',
          completionStatus: 'performed',
          rirRecorded: true,
          repsInReserve: 0,
          prescriptionJson: JSON.stringify({
            plan: { weightKg: 0, reps: 10 },
            recommendation: { weightKg: 0, reps: 10 },
            failureRir: true,
          }),
        }),
        'metric',
        'en-US'
      ).rir
    ).toBe('');
    expect(
      draftFromSet(
        set({
          setType: 'failure',
          completionStatus: 'performed',
          rirRecorded: true,
          repsInReserve: 0,
        }),
        'metric',
        'en-US'
      ).rir
    ).toBe('0');
    expect(
      draftFromSet(
        set({
          setType: 'failure',
          completionStatus: 'performed',
          rirRecorded: true,
          repsInReserve: 2,
          prescriptionJson: JSON.stringify({
            plan: { weightKg: 0, reps: 10 },
            recommendation: { weightKg: 0, reps: 10 },
            failureRir: true,
          }),
        }),
        'metric',
        'en-US'
      ).rir
    ).toBe('2');
  });
});

describe('valuesFromDraft', () => {
  it('parses comma decimals and stores kilograms', () => {
    const values = valuesFromDraft(
      { weight: '62,5', reps: '8', rir: '', rpe: '', partials: '0' },
      'metric',
      'nl-NL',
      true
    );
    expect(values).toMatchObject({ weight: 62.5, reps: 8, manual: true });
    expect(values.repsInReserve).toBeUndefined();
  });

  it('converts pounds back to kilograms', () => {
    const { weight } = valuesFromDraft({ weight: '135', reps: '5' }, 'imperial', 'en-US', false);
    expect(weight).toBeCloseTo(61.235, 2);
  });

  it('keeps a deliberate zero RIR as a rating', () => {
    expect(
      valuesFromDraft({ weight: '60', reps: '5', rir: '0' }, 'metric', 'en-US', false).repsInReserve
    ).toBe(0);
  });
});

describe('stepInput', () => {
  it('steps without floating-point noise and never below zero', () => {
    expect(stepInput('62.5', 2.5, 'en-US', 1)).toBe('65');
    expect(stepInput('0.1', 0.2, 'en-US', 1)).toBe('0.3');
    expect(stepInput('1', -2.5, 'en-US', 1)).toBe('0');
    expect(stepInput('', 1, 'en-US', 0)).toBe('1');
  });

  it('reads and writes the locale’s separator', () => {
    expect(stepInput('62,5', 1.25, 'nl-NL', 2)).toBe('63,75');
  });
});

describe('liveWeightKg', () => {
  it('prefers the typed draft over the saved weight, in the exercise’s unit and locale', () => {
    expect(liveWeightKg(set({ weight: 62.5 }), { weight: '80' }, 'metric', 'en-US')).toBe(80);
    expect(liveWeightKg(set({ weight: 62.5 }), { weight: '72,5' }, 'metric', 'nl-NL')).toBe(72.5);
    expect(liveWeightKg(set({ weight: 62.5 }), { weight: '100' }, 'imperial', 'en-US')).toBeCloseTo(
      45.36,
      1
    );
  });

  it('falls back to the saved weight without a draft or with an unparseable one', () => {
    expect(liveWeightKg(set({ weight: 62.5 }), undefined, 'metric', 'en-US')).toBe(62.5);
    expect(liveWeightKg(set({ weight: 62.5 }), { reps: '5' }, 'metric', 'en-US')).toBe(62.5);
    expect(liveWeightKg(set({ weight: 62.5 }), { weight: '' }, 'metric', 'en-US')).toBe(62.5);
  });
});

describe('typed weights across a unit switch', () => {
  it('stamps only patches that carry a weight', () => {
    expect(stampWeightPatch({ reps: '8' }, 'metric', 'en-US')).toEqual({ reps: '8' });
    expect(stampWeightPatch({ weight: '105' }, 'metric', 'en-US')).toEqual({
      weight: '105',
      weightUnits: 'metric',
      weightLocale: 'en-US',
    });
  });

  it('keeps a typed 105 kg at 105 kg after switching to imperial', () => {
    const draft = {
      weight: '105',
      reps: '5',
      weightUnits: 'metric',
      weightLocale: 'en-US',
    } as const;
    const patch = reconcileWeightDraft(draft, 'imperial', 'en-US')!;

    expect(patch.weight).toBe('231.5');
    expect(valuesFromDraft({ ...draft, ...patch }, 'imperial', 'en-US', true).weight).toBeCloseTo(
      105,
      0
    );
  });

  it('re-reads the decimal separator when only the locale changes', () => {
    const draft = {
      weight: '62,5',
      reps: '5',
      weightUnits: 'metric',
      weightLocale: 'nl-NL',
    } as const;
    expect(reconcileWeightDraft(draft, 'metric', 'en-US')?.weight).toBe('62.5');
  });

  it('leaves current and unstamped drafts alone', () => {
    expect(
      reconcileWeightDraft(
        { weight: '60', weightUnits: 'metric', weightLocale: 'en-US' },
        'metric',
        'en-US'
      )
    ).toBeNull();
    expect(reconcileWeightDraft({ weight: '60' }, 'imperial', 'en-US')).toBeNull();
  });

  it('stamps and reconciles a typed distance across a unit switch', () => {
    expect(stampWeightPatch({ distance: '5' }, 'metric', 'en-US')).toEqual({
      distance: '5',
      distanceUnits: 'metric',
      distanceLocale: 'en-US',
    });

    const patch = reconcileDistanceDraft(
      { distance: '5', distanceUnits: 'metric', distanceLocale: 'en-US' },
      'imperial',
      'en-US',
      'distance_duration'
    )!;
    expect(Number(patch.distance!.replace(',', '.'))).toBeCloseTo(3.11, 2);
    expect(
      parseTrackingDistanceInput('distance_duration', patch.distance, 'imperial', 'en-US')
    ).toBeCloseTo(5005.06, 1);
  });
});

describe('setDraftProblem', () => {
  const draft = (weight: string, reps: string) => ({ weight, reps });

  it('accepts a set that can be saved as typed, bodyweight (0) included', () => {
    expect(setDraftProblem(draft('62.5', '8'), 'en-US')).toBeNull();
    expect(setDraftProblem(draft('62,5', '8'), 'nl-NL')).toBeNull();
    expect(setDraftProblem(draft('0', '12'), 'en-US')).toBeNull();
  });

  it('refuses an emptied reps field instead of saving a performed set of 0 reps', () => {
    expect(setDraftProblem(draft('60', ''), 'en-US')).toBe('reps');
    expect(setDraftProblem(draft('60', '  '), 'en-US')).toBe('reps');
    expect(valuesFromDraft(draft('60', ''), 'metric', 'en-US', false).reps).toBe(0);
  });

  it('refuses zero, fractional and absurd reps: a set not done is skipped, not completed', () => {
    expect(setDraftProblem(draft('60', '0'), 'en-US')).toBe('reps');
    expect(setDraftProblem(draft('60', '8.5'), 'en-US')).toBe('reps');
    expect(setDraftProblem(draft('60', '1000'), 'en-US')).toBe('reps');
  });

  it('names the weight when it is empty, unreadable or negative', () => {
    expect(setDraftProblem(draft('', '8'), 'en-US')).toBe('weight');
    expect(setDraftProblem(draft('abc', '8'), 'en-US')).toBe('weight');
    expect(setDraftProblem(draft('-5', '8'), 'en-US')).toBe('weight');
    expect(setDraftProblem(draft('62.5', '8'), 'nl-NL')).toBe('weight');
  });
});

describe('linkEffortPatch', () => {
  it('fills RPE from reps in reserve and back, so the two can never disagree', () => {
    expect(linkEffortPatch({ rir: '2' }, 'en-US')).toEqual({ rir: '2', rpe: '8' });
    expect(linkEffortPatch({ rpe: '8.5' }, 'en-US')).toEqual({ rpe: '8.5', rir: '1.5' });
    expect(linkEffortPatch({ rpe: '8,5' }, 'nl-NL')).toEqual({ rpe: '8,5', rir: '1,5' });
    expect(linkEffortPatch({ rir: '0' }, 'en-US')).toEqual({ rir: '0', rpe: '10' });
  });

  it('clears both when either is cleared: unrated, never half-rated', () => {
    expect(linkEffortPatch({ rir: '' }, 'en-US')).toEqual({ rir: '', rpe: '' });
    expect(linkEffortPatch({ rpe: '' }, 'en-US')).toEqual({ rpe: '', rir: '' });
  });

  it('leaves a value still being typed, and unrelated patches, alone', () => {
    expect(linkEffortPatch({ rpe: '1.' }, 'de-DE')).toEqual({ rpe: '1.' });
    expect(linkEffortPatch({ rpe: '12' }, 'en-US')).toEqual({ rpe: '12' });
    expect(linkEffortPatch({ weight: '60' }, 'en-US')).toEqual({ weight: '60' });
  });
});

describe('effort recorded as RPE alone', () => {
  it('still rates the set for progression, which runs on reps in reserve', () => {
    const values = valuesFromDraft({ weight: '60', reps: '8', rpe: '8' }, 'metric', 'en-US', false);
    expect(values).toMatchObject({ difficultyLevel: 8, repsInReserve: 2 });
  });

  it('prefers reps in reserve when both are present', () => {
    const values = valuesFromDraft(
      { weight: '60', reps: '8', rir: '1', rpe: '8' },
      'metric',
      'en-US',
      false
    );
    expect(values.repsInReserve).toBe(1);
  });
});

describe('liveWeightKg with a stamped draft', () => {
  it('reads the draft in the unit it was typed in after the user switches units', () => {
    const typed = {
      weight: '100',
      reps: '8',
      weightUnits: 'metric' as const,
      weightLocale: 'en-US',
    };
    expect(liveWeightKg(set(), typed, 'imperial', 'en-US')).toBe(100);
  });
});

describe('effort field ranges', () => {
  const base = { weight: '60', reps: '8' };

  it('accepts empty fields and in-range values', () => {
    expect(effortDraftProblems(base, 'en-US')).toEqual([]);
    expect(effortDraftProblems({ ...base, rir: '0', rpe: '10', partials: '3' }, 'en-US')).toEqual(
      []
    );
    expect(effortDraftProblems({ ...base, rir: '1.5', rpe: '8.5' }, 'en-US')).toEqual([]);
    expect(effortDraftProblems({ ...base, rir: '1,5', rpe: '8,5' }, 'nl-NL')).toEqual([]);
  });

  it('refuses values outside the scale instead of storing them', () => {
    expect(effortDraftProblems({ ...base, rpe: '400' }, 'en-US')).toEqual(['rpe']);
    expect(effortDraftProblems({ ...base, rpe: '0' }, 'en-US')).toEqual(['rpe']);
    expect(effortDraftProblems({ ...base, rir: '10' }, 'en-US')).toEqual(['rir']);
    expect(effortDraftProblems({ ...base, rir: '-1' }, 'en-US')).toEqual(['rir']);
    expect(effortDraftProblems({ ...base, rir: 'abc' }, 'en-US')).toEqual(['rir']);
  });

  it('wants whole, bounded partial reps', () => {
    expect(effortDraftProblems({ ...base, partials: '2.5' }, 'en-US')).toEqual(['partials']);
    expect(effortDraftProblems({ ...base, partials: '1000' }, 'en-US')).toEqual(['partials']);
  });

  it('blocks completing a set, after weight and reps are checked', () => {
    expect(setDraftProblem({ ...base, rpe: '400' }, 'en-US')).toBe('rpe');
    expect(setDraftProblem({ ...base, reps: '', rpe: '400' }, 'en-US')).toBe('reps');
  });
});

describe('tracking type drafts', () => {
  it('fills time and distance for their types and leaves an old set empty instead of converting reps', () => {
    const timed = draftFromSet(
      set({ trackingType: 'duration', durationS: 90, reps: 0, weight: 0 }),
      'metric',
      'en-US'
    );
    expect(timed.duration).toBe('1:30');
    expect(timed.distance).toBeUndefined();

    const oldTimed = draftFromSet(
      set({
        trackingType: 'duration',
        durationS: undefined,
        reps: 60,
        weight: 0,
        completionStatus: 'performed',
      }),
      'metric',
      'en-US'
    );
    expect(oldTimed.duration).toBeUndefined();
    expect(oldTimed).not.toHaveProperty('duration');

    const distance = draftFromSet(
      set({ trackingType: 'distance_duration', distanceM: 5000, durationS: 1500 }),
      'metric',
      'en-US'
    );
    expect(distance.distance).toBe('5');
    expect(distance.duration).toBe('25:00');

    const shortDistance = draftFromSet(
      set({ trackingType: 'distance_weight', distanceM: 30, weight: 20 }),
      'metric',
      'en-US'
    );
    expect(shortDistance.distance).toBe('30');
  });

  it('fills time and distance from a previous set only when it has them', () => {
    const current = draftFromSet(set(), 'metric', 'en-US');
    const filled = draftFromPrevious(
      current,
      { weightKg: 0, reps: 0, durationS: 75, distanceM: 5000 },
      'metric',
      'en-US',
      'distance_duration'
    );
    expect(filled.duration).toBe('1:15');
    expect(filled.distance).toBe('5');

    const legacy = draftFromPrevious(
      current,
      { weightKg: 0, reps: 60 },
      'metric',
      'en-US',
      'duration'
    );
    expect(legacy.duration).toBeUndefined();
    expect(legacy.reps).toBe('60');
  });

  it('validates each type by its own fields', () => {
    expect(
      setDraftProblem({ weight: '', reps: '', duration: '1:30' }, 'en-US', 'duration')
    ).toBeNull();
    expect(setDraftProblem({ weight: '0', reps: '0', duration: '' }, 'en-US', 'duration')).toBe(
      'duration'
    );
    expect(
      setDraftProblem(
        { weight: '10', reps: '', distance: '30', duration: '1:30' },
        'en-US',
        'distance_weight'
      )
    ).toBeNull();
    expect(
      setDraftProblem({ weight: '10', reps: '', distance: '' }, 'en-US', 'distance_weight')
    ).toBe('distance');
    expect(
      setDraftProblem({ weight: '200', reps: '8' }, 'en-US', 'bodyweight_assisted')
    ).toBeNull();
  });

  it('builds values for the type and zeroes the fields it does not use', () => {
    const timed = valuesFromDraft(
      { weight: '50', reps: '12', duration: '1:30', distance: '99' },
      'metric',
      'en-US',
      false,
      'duration'
    );
    expect(timed).toMatchObject({ weight: 0, reps: 0, durationS: 90, distanceM: 0 });

    const distance = valuesFromDraft(
      { weight: '10', reps: '', distance: '5', duration: '25:00' },
      'metric',
      'en-US',
      false,
      'distance_duration'
    );
    expect(distance).toMatchObject({ weight: 0, reps: 0, durationS: 1500, distanceM: 5000 });

    const assisted = valuesFromDraft(
      { weight: '200', reps: '8' },
      'metric',
      'en-US',
      false,
      'bodyweight_assisted'
    );
    expect(assisted).toMatchObject({ weight: 200, reps: 8, durationS: 0, distanceM: 0 });
  });

  it('keeps a performed legacy set as v8 and does not invent typed fields', () => {
    const legacy = set({
      trackingType: 'duration',
      durationS: undefined,
      distanceM: undefined,
      weight: 12,
      reps: 60,
      completionStatus: 'performed',
    });
    const type = setTrackingType(legacy);
    expect(type).toBeNull();

    const draft = draftFromSet(legacy, 'metric', 'en-US');
    expect(draft).not.toHaveProperty('duration');
    expect(setDraftProblem(draft, 'en-US', type)).toBeNull();

    const values = valuesFromDraft({ ...draft, reps: '65' }, 'metric', 'en-US', true, type);
    expect(values).toMatchObject({ weight: 12, reps: 65, manual: true });
    expect(values).not.toHaveProperty('durationS');
    expect(values).not.toHaveProperty('distanceM');
  });

  it('treats a planned typed set as its type, ignores leftover reps and requires time', () => {
    const planned = set({
      trackingType: 'duration',
      durationS: undefined,
      distanceM: undefined,
      weight: 0,
      reps: 14,
      completionStatus: 'planned',
    });
    const type = setTrackingType(planned);
    expect(type).toBe('duration');

    const draft = draftFromSet(planned, 'metric', 'en-US');
    expect(draft.duration).toBe('');
    expect(setDraftProblem(draft, 'en-US', type)).toBe('duration');

    const values = valuesFromDraft({ ...draft, duration: '1:30' }, 'metric', 'en-US', true, type);
    expect(values).toMatchObject({ weight: 0, reps: 0, durationS: 90, distanceM: 0 });
  });

  it('fills Previous as v8 for a performed legacy set and keeps typed fields absent', () => {
    const legacy = set({
      trackingType: 'distance_duration',
      durationS: undefined,
      distanceM: undefined,
      reps: 30,
      completionStatus: 'performed',
    });
    const filled = draftFromPrevious(
      draftFromSet(legacy, 'metric', 'en-US'),
      { weightKg: 10, reps: 30 },
      'metric',
      'en-US',
      setTrackingType(legacy)
    );
    expect(filled.weight).toBe('10');
    expect(filled.reps).toBe('30');
    expect(filled.duration).toBeUndefined();
    expect(filled.distance).toBeUndefined();
  });

  it('fills Previous in the exercise type for a planned typed set', () => {
    const planned = set({
      trackingType: 'distance_duration',
      durationS: undefined,
      distanceM: undefined,
      reps: 14,
      completionStatus: 'planned',
    });
    const draft = draftFromSet(planned, 'metric', 'en-US');
    const filled = draftFromPrevious(
      draft,
      { weightKg: 0, reps: 14, durationS: 600, distanceM: 5000 },
      'metric',
      'en-US',
      setTrackingType(planned)
    );
    expect(filled.duration).toBe('10:00');
    expect(filled.distance).toBe('5');
  });
});

describe('distance uses account units independently from the weight override', () => {
  it('keeps metric distance and pounds weight for distance_duration', () => {
    const source = set({
      trackingType: 'distance_duration',
      weight: 100,
      reps: 0,
      durationS: 1500,
      distanceM: 5000,
    });
    const draft = draftFromSet(source, 'imperial', 'en-US', 'metric');
    expect(draft.distance).toBe('5');
    expect(draft.duration).toBe('25:00');

    const values = valuesFromDraft(
      { ...draft, distance: '10' },
      'imperial',
      'en-US',
      true,
      'distance_duration',
      'metric'
    );
    expect(values).toMatchObject({ weight: 0, reps: 0, durationS: 1500, distanceM: 10000 });
  });

  it('keeps imperial distance and kg weight for distance_duration', () => {
    const source = set({
      trackingType: 'distance_duration',
      weight: 100,
      reps: 0,
      durationS: 600,
      distanceM: 1609.344,
    });
    const draft = draftFromSet(source, 'metric', 'en-US', 'imperial');
    expect(draft.distance).toBe('1');

    const values = valuesFromDraft(
      { ...draft, distance: '2' },
      'metric',
      'en-US',
      true,
      'distance_duration',
      'imperial'
    );
    expect(values.distanceM).toBeCloseTo(3218.688, 3);
  });

  it('keeps metric short distance and pounds weight for distance_weight', () => {
    const source = set({ trackingType: 'distance_weight', weight: 20, reps: 0, distanceM: 30 });
    const draft = draftFromSet(source, 'imperial', 'en-US', 'metric');
    expect(draft.weight).toBe('44.1');
    expect(draft.distance).toBe('30');

    const values = valuesFromDraft(
      { ...draft, weight: '44', distance: '40' },
      'imperial',
      'en-US',
      true,
      'distance_weight',
      'metric'
    );
    expect(values.weight).toBeCloseTo(19.96, 2);
    expect(values.distanceM).toBe(40);
  });

  it('keeps imperial short distance and kg weight for distance_weight', () => {
    const source = set({
      trackingType: 'distance_weight',
      weight: 20,
      reps: 0,
      distanceM: 18.288,
    });
    const draft = draftFromSet(source, 'metric', 'en-US', 'imperial');
    expect(draft.weight).toBe('20');
    expect(draft.distance).toBe('20');

    const values = valuesFromDraft(
      { ...draft, weight: '25', distance: '10' },
      'metric',
      'en-US',
      true,
      'distance_weight',
      'imperial'
    );
    expect(values.weight).toBe(25);
    expect(values.distanceM).toBeCloseTo(9.144, 3);
  });

  it('stamps and reconciles weight and distance units separately across a unit switch', () => {
    expect(
      stampWeightPatch({ weight: '100', distance: '5' }, 'imperial', 'en-US', 'metric')
    ).toEqual({
      weight: '100',
      weightUnits: 'imperial',
      weightLocale: 'en-US',
      distance: '5',
      distanceUnits: 'metric',
      distanceLocale: 'en-US',
    });

    const draft = {
      weight: '100',
      weightUnits: 'imperial',
      weightLocale: 'en-US',
      distance: '5',
      distanceUnits: 'metric',
      distanceLocale: 'en-US',
    } as const;
    const distancePatch = reconcileDistanceDraft(draft, 'imperial', 'en-US', 'distance_duration')!;
    expect(Number(distancePatch.distance!.replace(',', '.'))).toBeCloseTo(3.11, 2);
    expect(reconcileWeightDraft(draft, 'imperial', 'en-US')).toBeNull();
    expect(distancePatch.distanceUnits).toBe('imperial');
  });

  it('fills previous values using weight and distance units separately', () => {
    const current = draftFromSet(
      set({ trackingType: 'distance_weight', weight: 0, reps: 0, distanceM: 0 }),
      'imperial',
      'en-US',
      'metric'
    );
    const filled = draftFromPrevious(
      current,
      { weightKg: 20, reps: 0, distanceM: 30 },
      'imperial',
      'en-US',
      'distance_weight',
      'metric'
    );
    expect(filled.weight).toBe('44.1');
    expect(filled.distance).toBe('30');
  });
});
