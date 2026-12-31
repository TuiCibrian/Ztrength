import {
  displayMeasurement,
  planMeasurementWrites,
  readMeasurementForm,
  storedToMetric,
} from '@/utils/measurementForm';

describe('readMeasurementForm', () => {
  it('reads only the fields that were typed, with a decimal comma', () => {
    const result = readMeasurementForm({
      typed: { weight: '75,4', waist: '', chest: '   ' },
      shown: {},
      units: 'metric',
    });

    expect(result).toEqual({ values: { weight: 75.4 }, invalid: [] });
  });

  it('stores imperial input in kilograms and centimetres', () => {
    const { values } = readMeasurementForm({
      typed: { weight: '165', waist: '32', body_fat: '14' },
      shown: {},
      units: 'imperial',
    });

    expect(values.weight).toBeCloseTo(74.843, 2);
    expect(values.waist).toBeCloseTo(81.28, 2);
    expect(values.body_fat).toBe(14);
  });

  it('skips a value left as it was shown', () => {
    const result = readMeasurementForm({
      typed: { weight: '165.3', waist: '33' },
      shown: { weight: '165,3', waist: '32' },
      units: 'imperial',
    });

    expect(Object.keys(result.values)).toEqual(['waist']);
  });

  it('rejects text and figures outside the plausible range', () => {
    const result = readMeasurementForm({
      typed: { weight: '20', body_fat: '80', waist: '9', neck: 'abc', arms: '36' },
      shown: {},
      units: 'metric',
    });

    expect(result.invalid).toEqual(['weight', 'body_fat', 'neck', 'waist']);
    expect(result.values).toEqual({ arms: 36 });
  });
});

describe('planMeasurementWrites', () => {
  const day = new Date(2026, 4, 3).getTime();

  it('updates what the day already has and creates the rest', () => {
    const plan = planMeasurementWrites({
      values: { weight: 75, waist: 81 },
      existing: { weight: 'w1' },
      day,
      now: new Date(2026, 4, 10, 12).getTime(),
    });

    expect(plan.updates).toEqual([{ id: 'w1', value: 75, unit: 'kg' }]);
    expect(plan.creates).toEqual([
      expect.objectContaining({ type: 'waist', value: 81, unit: 'cm', date: day }),
    ]);
  });

  it('stamps the current time on a value for today', () => {
    const now = new Date(2026, 4, 3, 18, 30).getTime();
    const plan = planMeasurementWrites({ values: { body_fat: 14 }, existing: {}, day, now });

    expect(plan.creates[0]).toMatchObject({ unit: '%', date: now });
  });
});

describe('stored values', () => {
  it('converts old units before showing them', () => {
    expect(storedToMetric('weight', 100, 'lbs')).toBeCloseTo(45.359, 2);
    expect(storedToMetric('waist', 10, 'in')).toBeCloseTo(25.4, 5);
    expect(displayMeasurement('weight', 45.359237, 'imperial')).toBe(100);
  });
});
