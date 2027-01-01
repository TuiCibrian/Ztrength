import {
  formatTrackingDisplaySummary,
  formatTrackingDistance,
  formatTrackingDurationClock,
  formatTrackingFieldHeaderWeight,
  formatTrackingSetSummary,
  parseTrackingDistanceInput,
  parseTrackingDurationClock,
  sanitizeTrackingDurationText,
  stepTrackingDurationText,
  trackingDistanceInput,
} from '@/utils/trackingFormat';
import { trackingValuesProblem } from '@/utils/exerciseTracking';

describe('tracking duration text', () => {
  it('formats and parses m:ss and h:mm:ss', () => {
    expect(formatTrackingDurationClock(0)).toBe('0:00');
    expect(formatTrackingDurationClock(90)).toBe('1:30');
    expect(formatTrackingDurationClock(3750)).toBe('1:02:30');
    expect(parseTrackingDurationClock('1:30')).toBe(90);
    expect(parseTrackingDurationClock('1:02:30')).toBe(3750);
  });

  it('rejects seconds or minutes above 59 and unreadable text', () => {
    expect(parseTrackingDurationClock('1:60')).toBeNull();
    expect(parseTrackingDurationClock('1:60:00')).toBeNull();
    expect(parseTrackingDurationClock('90')).toBeNull();
    expect(parseTrackingDurationClock('')).toBeNull();
  });

  it('keeps only digits and two colons while typing and steps by seconds', () => {
    expect(sanitizeTrackingDurationText('1a:3b0:0c0:9')).toBe('1:30:009');
    expect(sanitizeTrackingDurationText('a1:30')).toBe('1:30');
    expect(stepTrackingDurationText('1:30', 5)).toBe('1:35');
    expect(stepTrackingDurationText('1:30', -120)).toBe('0:00');
  });
});

describe('tracking distance text', () => {
  it('uses km/mi for distance_duration and m/yd for distance_weight', () => {
    expect(formatTrackingDistance('distance_duration', 5000, 'metric', 'en-US')).toBe('5 km');
    expect(formatTrackingDistance('distance_duration', 1609.344, 'imperial', 'en-US')).toBe('1 mi');
    expect(formatTrackingDistance('distance_weight', 30, 'metric', 'en-US')).toBe('30 m');
    expect(formatTrackingDistance('distance_weight', 18.288, 'imperial', 'en-US')).toBe('20 yd');
  });

  it('round-trips typed values in the exercise type units', () => {
    expect(trackingDistanceInput('distance_duration', 5000, 'metric', 'en-US')).toBe('5');
    expect(parseTrackingDistanceInput('distance_duration', '5', 'metric', 'en-US')).toBe(5000);
    expect(trackingDistanceInput('distance_weight', 18.288, 'imperial', 'en-US')).toBe('20');
    expect(parseTrackingDistanceInput('distance_weight', '20', 'imperial', 'en-US')).toBeCloseTo(
      18.288,
      2
    );
  });
});

describe('tracking set summaries', () => {
  it('keeps the v8 weight x reps reading for null and legacy sets', () => {
    const options = { units: 'metric' as const, locale: 'en-US', weightUnit: 'kg' };
    expect(formatTrackingSetSummary(null, { weight: 60, reps: 10 }, options)).toBe('60 kg × 10');
    expect(formatTrackingSetSummary('duration', { weight: 0, reps: 60 }, options)).toBe(
      '0 kg × 60'
    );
  });

  it('names only the values of an explicit type', () => {
    const options = { units: 'metric' as const, locale: 'en-US', weightUnit: 'kg' };
    expect(formatTrackingSetSummary('duration', { durationS: 90 }, options)).toBe('1:30');
    expect(formatTrackingSetSummary('bodyweight_weighted', { weight: 10, reps: 8 }, options)).toBe(
      '+10 kg × 8'
    );
    expect(formatTrackingSetSummary('bodyweight_assisted', { weight: 25, reps: 8 }, options)).toBe(
      '-25 kg × 8'
    );
    expect(
      formatTrackingSetSummary('distance_duration', { distanceM: 5000, durationS: 1500 }, options)
    ).toBe('5 km · 25:00');
    expect(
      formatTrackingSetSummary('reps_only', { reps: 12 }, { ...options, repsLabel: 'reps' })
    ).toBe('12 reps');
  });

  it('formats weight and distance with separate unit sources', () => {
    const options = {
      units: 'imperial' as const,
      distanceUnits: 'metric' as const,
      locale: 'en-US',
      weightUnit: 'lb',
    };
    expect(
      formatTrackingSetSummary('distance_weight', { weight: 20, reps: 0, distanceM: 30 }, options)
    ).toBe('30 m · 44.1 lb');
    expect(
      formatTrackingSetSummary(
        'distance_duration',
        { weight: 0, reps: 0, distanceM: 5000, durationS: 1500 },
        options
      )
    ).toBe('5 km · 25:00');
  });

  it('formats display-unit summaries for coach text', () => {
    expect(
      formatTrackingDisplaySummary(
        'duration',
        { weight: 0, reps: 0, durationS: 45 },
        { unit: 'kg', units: 'metric', locale: 'en-US' }
      )
    ).toBe('0:45');
    expect(formatTrackingFieldHeaderWeight('bodyweight_weighted', 'kg')).toBe('+kg');
    expect(formatTrackingFieldHeaderWeight('bodyweight_assisted', 'lb')).toBe('-lb');
  });
});

describe('tracking value validation', () => {
  it('needs time for duration and ignores stale reps and weight', () => {
    expect(trackingValuesProblem('duration', { weight: 50, reps: 12, durationS: 45 })).toBeNull();
    expect(trackingValuesProblem('duration', { weight: 50, reps: 12 })).toBe('duration');
    expect(trackingValuesProblem('duration', { durationS: 0 })).toBe('duration');
  });

  it('needs distance and time for distance_duration', () => {
    expect(
      trackingValuesProblem('distance_duration', { distanceM: 5000, durationS: 1500 })
    ).toBeNull();
    expect(trackingValuesProblem('distance_duration', { durationS: 1500 })).toBe('distance');
    expect(trackingValuesProblem('distance_duration', { distanceM: 5000 })).toBe('duration');
  });

  it('accepts assistance above body weight and validates required load fields', () => {
    expect(trackingValuesProblem('bodyweight_assisted', { weight: 500, reps: 8 })).toBeNull();
    expect(trackingValuesProblem('bodyweight_weighted', { weight: 10, reps: 0 })).toBe('reps');
    expect(trackingValuesProblem('reps_only', { weight: 10, reps: 12 })).toBeNull();
    expect(trackingValuesProblem('weight_reps', { weight: 0, reps: 10 })).toBeNull();
  });
});
