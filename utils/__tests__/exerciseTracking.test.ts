import {
  calculateAverage1RM,
  compareTrackingSets,
  effectiveLoadKg,
  EXERCISE_TRACKING_TYPES,
  hasTrackingValues,
  isAssistedTrackingType,
  isExerciseTrackingType,
  isLegacyTrackingSet,
  isTimeOrDistanceTrackingType,
  liveVolumeKg,
  parseExerciseTrackingType,
  recordWeightKg,
  resolvedTrackingType,
  setTrackingType,
  storedVolumeKg,
  supportsProgression,
  trackingFields,
  type ExerciseTrackingType,
  type TrackingExercise,
  type TrackingValues,
} from '@/utils/exerciseTracking';

const BW = 80;

const load = (
  trackingType: ExerciseTrackingType | null | undefined,
  values: TrackingValues,
  bodyWeightKg: number | null = BW,
  equipmentType = 'barbell'
) => effectiveLoadKg({ equipmentType, trackingType }, values, { bodyWeightKg }).loadKg;

describe('exercise tracking fields and parsing', () => {
  it.each(EXERCISE_TRACKING_TYPES)('knows the fields of %s', (type) => {
    expect(trackingFields(type)).toEqual(
      {
        weight_reps: ['weight', 'reps'],
        reps_only: ['reps'],
        bodyweight_weighted: ['weight', 'reps'],
        bodyweight_assisted: ['weight', 'reps'],
        duration: ['duration'],
        duration_weight: ['duration', 'weight'],
        distance_duration: ['distance', 'duration'],
        distance_weight: ['distance', 'weight'],
      }[type]
    );
  });

  it('uses weight and reps for a null type', () => {
    expect(trackingFields(null)).toEqual(['weight', 'reps']);
    expect(trackingFields(undefined)).toEqual(['weight', 'reps']);
  });

  it('parses only the eight tracking types and falls back to null for anything else', () => {
    for (const type of EXERCISE_TRACKING_TYPES) {
      expect(isExerciseTrackingType(type)).toBe(true);
      expect(parseExerciseTrackingType(type)).toBe(type);
    }

    expect(parseExerciseTrackingType('weight_reps')).toBe('weight_reps');
    expect(parseExerciseTrackingType('unknown')).toBeNull();
    expect(parseExerciseTrackingType(null)).toBeNull();
    expect(parseExerciseTrackingType(12)).toBeNull();
  });
});

describe('effective load', () => {
  it('keeps the v8 bodyweight equipment rule for null', () => {
    expect(
      effectiveLoadKg({ trackingType: null, equipmentType: 'barbell' }, { weight: 100 })
    ).toEqual({ loadKg: 100, missingBodyWeight: false });
    expect(
      effectiveLoadKg(
        { trackingType: null, equipmentType: 'bodyweight' },
        { weight: 20 },
        { bodyWeightKg: BW }
      )
    ).toEqual({ loadKg: 100, missingBodyWeight: false });
    expect(
      effectiveLoadKg(
        { trackingType: null, equipmentType: 'bodyweight' },
        { weight: 20 },
        { bodyWeightKg: 0 }
      )
    ).toEqual({ loadKg: 20, missingBodyWeight: true });
  });

  it('does not add bodyweight to an explicit weight_reps exercise', () => {
    expect(load('weight_reps', { weight: 20 }, BW, 'bodyweight')).toBe(20);
    expect(load('weight_reps', { weight: 20, reps: 10 }, BW, 'bodyweight')).toBe(20);
  });

  it('uses bodyweight for reps_only', () => {
    expect(load('reps_only', { weight: 50, reps: 10 }, BW)).toBe(BW);
    expect(
      effectiveLoadKg({ trackingType: 'reps_only' }, { reps: 10 }, { bodyWeightKg: null })
    ).toEqual({ loadKg: 0, missingBodyWeight: true });
  });

  it('adds added weight to bodyweight for bodyweight_weighted', () => {
    expect(load('bodyweight_weighted', { weight: 10, reps: 8 }, BW)).toBe(90);
    expect(
      effectiveLoadKg(
        { trackingType: 'bodyweight_weighted' },
        { weight: 10, reps: 8 },
        { bodyWeightKg: null }
      )
    ).toEqual({ loadKg: 10, missingBodyWeight: true });
  });

  it('subtracts stored assistance from bodyweight for bodyweight_assisted, never below zero', () => {
    expect(load('bodyweight_assisted', { weight: 25, reps: 10 }, BW)).toBe(55);
    expect(load('bodyweight_assisted', { weight: 100, reps: 10 }, BW)).toBe(0);
    expect(
      effectiveLoadKg(
        { trackingType: 'bodyweight_assisted' },
        { weight: 25, reps: 10 },
        { bodyWeightKg: null }
      )
    ).toEqual({ loadKg: 0, missingBodyWeight: true });
  });

  it('uses no bodyweight for time and distance types', () => {
    expect(load('duration', { durationS: 60 }, BW, 'bodyweight')).toBe(0);
    expect(load('duration_weight', { durationS: 60, weight: 10 }, BW, 'bodyweight')).toBe(10);
    expect(load('distance_duration', { distanceM: 1000, durationS: 300 }, BW)).toBe(0);
    expect(load('distance_weight', { distanceM: 40, weight: 40 }, BW, 'bodyweight')).toBe(40);
  });
});

describe('live volume', () => {
  it('keeps weight x reps for null, including bodyweight equipment', () => {
    expect(
      liveVolumeKg(
        { trackingType: null, equipmentType: 'bodyweight' },
        { weight: 0, reps: 10 },
        { bodyWeightKg: BW }
      )
    ).toBe(0);
    expect(
      liveVolumeKg({ trackingType: null, equipmentType: 'barbell' }, { weight: 100, reps: 10 })
    ).toBe(1000);
  });

  it.each([
    ['weight_reps', { weight: 20, reps: 10 }, 200],
    ['reps_only', { weight: 900, reps: 10 }, 800],
    ['bodyweight_weighted', { weight: 10, reps: 8 }, 720],
    ['bodyweight_assisted', { weight: 25, reps: 10 }, 550],
    ['duration', { durationS: 60, reps: 10 }, 0],
    ['duration_weight', { durationS: 60, weight: 20, reps: 10 }, 0],
    ['distance_duration', { distanceM: 1000, durationS: 300, reps: 10 }, 0],
    ['distance_weight', { distanceM: 40, weight: 40, reps: 10 }, 0],
  ] as const)('computes %s live volume', (trackingType, values, expected) => {
    expect(
      liveVolumeKg({ trackingType, equipmentType: 'bodyweight' }, values, { bodyWeightKg: BW })
    ).toBe(expected);
  });

  it('counts only what is known without a known body weight', () => {
    expect(
      liveVolumeKg(
        { trackingType: 'bodyweight_weighted' },
        { weight: 10, reps: 8 },
        { bodyWeightKg: null }
      )
    ).toBe(80);
    expect(liveVolumeKg({ trackingType: 'reps_only' }, { reps: 10 }, { bodyWeightKg: null })).toBe(
      0
    );
    expect(
      liveVolumeKg(
        { trackingType: 'bodyweight_assisted' },
        { weight: 25, reps: 10 },
        { bodyWeightKg: null }
      )
    ).toBe(0);
  });
});

describe('stored volume (estimated 1RM)', () => {
  it('keeps the v8 bodyweight equipment rule for null', () => {
    expect(
      storedVolumeKg({ trackingType: null, equipmentType: 'barbell' }, { weight: 100, reps: 10 })
    ).toBe(calculateAverage1RM(100, 10, 0));
    expect(
      storedVolumeKg(
        { trackingType: null, equipmentType: 'bodyweight' },
        { weight: 20, reps: 10, repsInReserve: 2 },
        { bodyWeightKg: BW }
      )
    ).toBe(calculateAverage1RM(100, 10, 2));
  });

  it('uses only the explicit type load, without the equipment rule', () => {
    expect(
      storedVolumeKg(
        { trackingType: 'weight_reps', equipmentType: 'bodyweight' },
        { weight: 20, reps: 10 },
        { bodyWeightKg: BW }
      )
    ).toBe(calculateAverage1RM(20, 10, 0));
  });

  it.each([
    ['reps_only', { reps: 10 }, calculateAverage1RM(80, 10, 0)],
    ['bodyweight_weighted', { weight: 10, reps: 8 }, calculateAverage1RM(90, 8, 0)],
    ['bodyweight_assisted', { weight: 25, reps: 5 }, calculateAverage1RM(55, 5, 0)],
    ['bodyweight_assisted', { weight: 100, reps: 5 }, 0],
  ] as const)('computes %s stored volume', (trackingType, values, expected) => {
    expect(
      storedVolumeKg({ trackingType, equipmentType: 'bodyweight' }, values, { bodyWeightKg: BW })
    ).toBeCloseTo(expected, 10);
  });

  it.each(['duration', 'duration_weight', 'distance_duration', 'distance_weight'] as const)(
    'adds no stored volume for %s',
    (trackingType) => {
      expect(
        storedVolumeKg(
          { trackingType },
          { weight: 40, reps: 10, durationS: 60, distanceM: 1000 },
          { bodyWeightKg: BW }
        )
      ).toBe(0);
    }
  );

  it('counts only the known added weight without a known body weight', () => {
    expect(
      storedVolumeKg(
        { trackingType: 'bodyweight_weighted' },
        { weight: 10, reps: 8 },
        { bodyWeightKg: undefined }
      )
    ).toBe(calculateAverage1RM(10, 8, 0));
    expect(
      storedVolumeKg(
        { trackingType: 'bodyweight_assisted' },
        { weight: 25, reps: 5 },
        { bodyWeightKg: undefined }
      )
    ).toBe(0);
  });
});

describe('legacy sets without the values of their type', () => {
  const plank: TrackingExercise = { trackingType: 'duration', equipmentType: 'bodyweight' };
  const oldPlankSet = { weight: 0, reps: 60 };

  it('falls back to the v8 weight x reps reading instead of reading reps as seconds', () => {
    expect(hasTrackingValues('duration', oldPlankSet)).toBe(false);
    expect(isLegacyTrackingSet('duration', oldPlankSet)).toBe(true);
    expect(resolvedTrackingType('duration', oldPlankSet)).toBeNull();
    expect(liveVolumeKg(plank, oldPlankSet, { bodyWeightKg: BW })).toBe(0);
    expect(storedVolumeKg(plank, oldPlankSet, { bodyWeightKg: BW })).toBe(
      calculateAverage1RM(BW, 60, 0)
    );
  });

  it('keeps v8 behaviour for aged weight x reps sets of distance and weighted time types', () => {
    const oldWalkSet = { weight: 12, reps: 30 };
    expect(
      storedVolumeKg({ trackingType: 'distance_duration', equipmentType: 'cardio' }, oldWalkSet, {
        bodyWeightKg: BW,
      })
    ).toBe(calculateAverage1RM(12, 30, 0));
    expect(resolvedTrackingType('distance_weight', oldWalkSet)).toBeNull();
    expect(isLegacyTrackingSet('duration_weight', { weight: 10, reps: 20 })).toBe(true);
    expect(isLegacyTrackingSet('distance_duration', { durationS: 60 })).toBe(true);
  });

  it('uses the type values once the set carries them', () => {
    const newPlankSet = { weight: 0, reps: 0, durationS: 60 };
    expect(hasTrackingValues('duration', newPlankSet)).toBe(true);
    expect(resolvedTrackingType('duration', newPlankSet)).toBe('duration');
    expect(liveVolumeKg(plank, newPlankSet, { bodyWeightKg: BW })).toBe(0);
    expect(storedVolumeKg(plank, newPlankSet, { bodyWeightKg: BW })).toBe(0);
  });

  it('compares old sets as v8 did', () => {
    const a = { weight: 100, reps: 5 };
    const b = { weight: 100, reps: 8 };
    expect(compareTrackingSets(plank, a, b, { bodyWeightKg: BW })).toBeLessThan(0);
    expect(
      compareTrackingSets(
        { trackingType: 'weight_reps' },
        { weight: 110, reps: 1 },
        { weight: 100, reps: 10 }
      )
    ).toBeGreaterThan(0);
  });
});

describe('set type by lifecycle', () => {
  it('uses the exercise type for planned and skipped sets even without their values', () => {
    const planned = { trackingType: 'duration', completionStatus: 'planned', weight: 0, reps: 14 };
    expect(setTrackingType(planned)).toBe('duration');
    expect(
      setTrackingType({
        trackingType: 'distance_duration',
        completionStatus: 'skipped',
        weight: 0,
        reps: 0,
      })
    ).toBe('distance_duration');
    expect(
      setTrackingType({ trackingType: 'duration_weight', completionStatus: 'planned', reps: 14 })
    ).toBe('duration_weight');
  });

  it('treats a performed set without its type values as legacy, with both v8 fields', () => {
    const performed = {
      trackingType: 'duration',
      completionStatus: 'performed',
      weight: 0,
      reps: 60,
    };
    expect(setTrackingType(performed)).toBeNull();
    expect(
      setTrackingType({
        trackingType: 'duration',
        completionStatus: 'performed',
        weight: 0,
        reps: 0,
        durationS: 45,
      })
    ).toBe('duration');
    expect(setTrackingType({ trackingType: null, completionStatus: 'planned' })).toBeNull();
  });
});

describe('set comparison', () => {
  it('prefers more weight, then more reps, for weight_reps and null', () => {
    const ex: TrackingExercise = { trackingType: 'weight_reps' };
    expect(
      compareTrackingSets(ex, { weight: 100, reps: 5 }, { weight: 90, reps: 10 })
    ).toBeGreaterThan(0);
    expect(
      compareTrackingSets(ex, { weight: 100, reps: 8 }, { weight: 100, reps: 5 })
    ).toBeGreaterThan(0);
    expect(compareTrackingSets(ex, { weight: 100, reps: 5 }, { weight: 100, reps: 5 })).toBe(0);
    expect(
      compareTrackingSets(
        { trackingType: null },
        { weight: 100, reps: 5 },
        { weight: 100, reps: 8 }
      )
    ).toBeLessThan(0);
  });

  it('prefers more reps for reps_only', () => {
    const ex: TrackingExercise = { trackingType: 'reps_only' };
    expect(
      compareTrackingSets(ex, { reps: 12 }, { reps: 10 }, { bodyWeightKg: BW })
    ).toBeGreaterThan(0);
    expect(compareTrackingSets(ex, { reps: 10 }, { reps: 10 }, { bodyWeightKg: BW })).toBe(0);
  });

  it('prefers more added weight then reps for bodyweight_weighted', () => {
    const ex: TrackingExercise = {
      trackingType: 'bodyweight_weighted',
      equipmentType: 'bodyweight',
    };
    expect(
      compareTrackingSets(
        ex,
        { weight: 15, reps: 5 },
        { weight: 10, reps: 8 },
        { bodyWeightKg: BW }
      )
    ).toBeGreaterThan(0);
    expect(
      compareTrackingSets(
        ex,
        { weight: 10, reps: 8 },
        { weight: 10, reps: 6 },
        { bodyWeightKg: BW }
      )
    ).toBeGreaterThan(0);
  });

  it('treats less assistance as progress for bodyweight_assisted', () => {
    const ex: TrackingExercise = {
      trackingType: 'bodyweight_assisted',
      equipmentType: 'bodyweight',
    };
    expect(
      compareTrackingSets(
        ex,
        { weight: 15, reps: 8 },
        { weight: 25, reps: 12 },
        { bodyWeightKg: BW }
      )
    ).toBeGreaterThan(0);
    expect(
      compareTrackingSets(
        ex,
        { weight: 20, reps: 10 },
        { weight: 20, reps: 8 },
        { bodyWeightKg: BW }
      )
    ).toBeGreaterThan(0);
    expect(
      compareTrackingSets(
        ex,
        { weight: 70, reps: 10 },
        { weight: 80, reps: 10 },
        { bodyWeightKg: 60 }
      )
    ).toBeGreaterThan(0);
    expect(
      compareTrackingSets(
        ex,
        { weight: 15, reps: 8 },
        { weight: 25, reps: 8 },
        { bodyWeightKg: null }
      )
    ).toBeGreaterThan(0);
  });

  it('compares time and distance types by their main measure', () => {
    expect(
      compareTrackingSets({ trackingType: 'duration' }, { durationS: 90 }, { durationS: 60 })
    ).toBeGreaterThan(0);
    expect(
      compareTrackingSets(
        { trackingType: 'duration_weight' },
        { durationS: 60, weight: 10 },
        { durationS: 45, weight: 20 }
      )
    ).toBeGreaterThan(0);
    expect(
      compareTrackingSets(
        { trackingType: 'duration_weight' },
        { durationS: 60, weight: 15 },
        { durationS: 60, weight: 10 }
      )
    ).toBeGreaterThan(0);
    expect(
      compareTrackingSets(
        { trackingType: 'distance_duration' },
        { distanceM: 5000, durationS: 1800 },
        { distanceM: 3000, durationS: 900 }
      )
    ).toBeGreaterThan(0);
    expect(
      compareTrackingSets(
        { trackingType: 'distance_duration' },
        { distanceM: 5000, durationS: 1800 },
        { distanceM: 5000, durationS: 1500 }
      )
    ).toBeGreaterThan(0);
    expect(
      compareTrackingSets(
        { trackingType: 'distance_weight' },
        { distanceM: 40, weight: 40 },
        { distanceM: 30, weight: 60 }
      )
    ).toBeGreaterThan(0);
    expect(
      compareTrackingSets(
        { trackingType: 'distance_weight' },
        { distanceM: 40, weight: 40 },
        { distanceM: 40, weight: 30 }
      )
    ).toBeGreaterThan(0);
  });
});

describe('tracking capabilities and records weight', () => {
  it('allows progression only on null, weight_reps, reps_only and bodyweight_weighted', () => {
    expect(supportsProgression(null)).toBe(true);
    expect(supportsProgression('weight_reps')).toBe(true);
    expect(supportsProgression('reps_only')).toBe(true);
    expect(supportsProgression('bodyweight_weighted')).toBe(true);
    for (const type of [
      'bodyweight_assisted',
      'duration',
      'duration_weight',
      'distance_duration',
      'distance_weight',
    ] as const) {
      expect(supportsProgression(type)).toBe(false);
    }
  });

  it('names time and distance types and assisted', () => {
    expect(isTimeOrDistanceTrackingType('duration')).toBe(true);
    expect(isTimeOrDistanceTrackingType('duration_weight')).toBe(true);
    expect(isTimeOrDistanceTrackingType('distance_duration')).toBe(true);
    expect(isTimeOrDistanceTrackingType('distance_weight')).toBe(true);
    expect(isTimeOrDistanceTrackingType('weight_reps')).toBe(false);
    expect(isTimeOrDistanceTrackingType(null)).toBe(false);
    expect(isAssistedTrackingType('bodyweight_assisted')).toBe(true);
    expect(isAssistedTrackingType('bodyweight_weighted')).toBe(false);
  });

  it('reports the weight used for records per type', () => {
    const values = { weight: 25, reps: 10, durationS: 60, distanceM: 100 };
    expect(recordWeightKg({ trackingType: null }, values, { bodyWeightKg: BW })).toBe(25);
    expect(recordWeightKg({ trackingType: 'weight_reps' }, values, { bodyWeightKg: BW })).toBe(25);
    expect(recordWeightKg({ trackingType: 'reps_only' }, values, { bodyWeightKg: BW })).toBe(BW);
    expect(
      recordWeightKg({ trackingType: 'bodyweight_weighted' }, values, { bodyWeightKg: BW })
    ).toBe(105);
    expect(
      recordWeightKg({ trackingType: 'bodyweight_assisted' }, values, { bodyWeightKg: BW })
    ).toBe(55);
    expect(recordWeightKg({ trackingType: 'duration' }, values)).toBe(0);
    expect(recordWeightKg({ trackingType: 'duration_weight' }, values)).toBe(25);
    expect(recordWeightKg({ trackingType: 'distance_weight' }, values)).toBe(25);
  });
});
