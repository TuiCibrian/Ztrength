import {
  parseSetPrescription,
  previousForColumn,
  previousFromHistory,
  serializeSetPrescription,
} from '@/utils/setPrescription';

describe('previousForColumn', () => {
  const prescription = {
    plan: { weightKg: 60, reps: 8 },
    recommendation: { weightKg: 60, reps: 8 },
    previous: { weightKg: 100, reps: 8 },
    routinePrevious: { weightKg: 80, reps: 8 },
  };

  it('shows every workout by default and the routine only when chosen', () => {
    expect(previousForColumn(prescription, 'any')).toEqual({ weightKg: 100, reps: 8 });
    expect(previousForColumn(prescription, 'routine')).toEqual({ weightKg: 80, reps: 8 });
  });

  it('has no previous when the chosen source has no history', () => {
    expect(
      previousForColumn({ ...prescription, routinePrevious: undefined }, 'routine')
    ).toBeUndefined();
    expect(previousForColumn(null, 'any')).toBeUndefined();
  });
});

describe('previousFromHistory', () => {
  it('keeps weight and reps for v8 exercises and ignores stray time fields', () => {
    expect(
      previousFromHistory(null, { weightKg: 60, reps: 10, durationS: 30, distanceM: 100 })
    ).toEqual({ weightKg: 60, reps: 10 });
  });

  it('carries duration only for types that use it', () => {
    expect(previousFromHistory('duration', { weightKg: 0, reps: 0, durationS: 45 })).toEqual({
      weightKg: 0,
      reps: 0,
      durationS: 45,
    });
    expect(
      previousFromHistory('duration_weight', {
        weightKg: 10,
        reps: 0,
        durationS: 60,
        distanceM: 200,
      })
    ).toEqual({ weightKg: 10, reps: 0, durationS: 60 });
  });

  it('carries distance for distance types and both values for distance and duration', () => {
    expect(
      previousFromHistory('distance_duration', {
        weightKg: 0,
        reps: 0,
        durationS: 900,
        distanceM: 5000,
      })
    ).toEqual({ weightKg: 0, reps: 0, durationS: 900, distanceM: 5000 });
    expect(
      previousFromHistory('distance_weight', {
        weightKg: 12,
        reps: 0,
        durationS: 30,
        distanceM: 400,
      })
    ).toEqual({ weightKg: 12, reps: 0, distanceM: 400 });
  });

  it('keeps a legacy set of a retyped exercise as weight and reps', () => {
    expect(previousFromHistory('duration', { weightKg: 0, reps: 60 })).toEqual({
      weightKg: 0,
      reps: 60,
    });
  });
});

describe('SetPrescription serialization', () => {
  it('round-trips both previous sources with time and distance', () => {
    const prescription = {
      established: true,
      plan: { weightKg: 0, reps: 0 },
      recommendation: { weightKg: 0, reps: 0 },
      previous: { weightKg: 0, reps: 0, durationS: 45 },
      routinePrevious: { weightKg: 0, reps: 0, durationS: 30, distanceM: 500 },
    };
    expect(parseSetPrescription(serializeSetPrescription(prescription))).toEqual(prescription);
  });

  it('round-trips the warm-up button mark and drops any other value', () => {
    const marked = {
      plan: { weightKg: 40, reps: 5 },
      recommendation: { weightKg: 40, reps: 5 },
      warmupButton: true,
    };
    expect(parseSetPrescription(serializeSetPrescription(marked))).toEqual(marked);
    expect(
      parseSetPrescription(JSON.stringify({ ...marked, warmupButton: false }))
    ).not.toHaveProperty('warmupButton');
  });
});
