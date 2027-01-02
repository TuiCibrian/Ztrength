import { enUS } from 'date-fns/locale/en-US';
import { es } from 'date-fns/locale/es';

import {
  averageBloodPressure,
  buildHealthChart,
  formatBloodPressureValue,
  formatChartTick,
  formatGlucoseMoment,
  formatGlucoseValue,
  formatHealthDay,
  formatHealthWeekday,
  formatHealthWhen,
  formatPulseValue,
  glucoseDisplayValue,
  glucoseMomentFromRelation,
  glucoseToMgDl,
  healthChartLabelIndices,
  healthChartScale,
  healthConnectReadRange,
  HEALTH_KIND_LABEL_KEYS,
  type HealthNumberKit,
  type HealthReadingItem,
  knownGlucoseMoment,
  parseHealthInputNumber,
  roundGlucoseMgDl,
  typingMistakeFields,
} from '@/utils/healthReadings';

const TRANSLATIONS: Record<string, string> = {
  'health.units.pressure': 'mmHg',
  'health.units.pulse': 'ppm',
  'health.units.glucoseMgdl': 'mg/dl',
  'health.units.glucoseMmol': 'mmol/l',
  'health.moments.fasting': 'Fasting',
  'health.moments.before_eating': 'Before eating',
  'health.moments.after_eating': 'After eating',
  'health.moments.other': 'Other',
  'health.when.today': 'today {{time}}',
  'health.when.yesterday': 'yesterday {{time}}',
  'health.when.date': '{{date}}, {{time}}',
  'health.when.dayToday': 'today',
  'health.when.dayYesterday': 'yesterday',
};

const t = (key: string, values?: Record<string, unknown>) => {
  let text = TRANSLATIONS[key] ?? key;
  for (const [name, value] of Object.entries(values ?? {})) {
    text = text.replace(`{{${name}}}`, String(value));
  }

  return text;
};

const numbers: HealthNumberKit = {
  formatInteger: (value) => String(Math.round(value)),
  formatDecimal: (value, digits) => String(Number(value.toFixed(digits))),
};

const measureTime = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute, 0).getTime();

function reading(
  overrides: Partial<HealthReadingItem> & { id: string; kind: HealthReadingItem['kind'] }
): HealthReadingItem {
  return {
    measuredAt: measureTime(31, 8, 10),
    timezone: '+00:00',
    source: 'manual',
    ...overrides,
  };
}

describe('health reading units', () => {
  it('uses 18.0156 to move glucose between mg/dl and mmol/l', () => {
    expect(glucoseDisplayValue(94, 'mgdl')).toBe(94);
    expect(glucoseDisplayValue(94, 'mmoll')).toBeCloseTo(5.2177, 4);
    expect(glucoseToMgDl(5.2, 'mmoll')).toBeCloseTo(93.68112, 5);
    expect(glucoseToMgDl(94, 'mgdl')).toBe(94);
    expect(roundGlucoseMgDl(93.68112)).toBe(93.68);
  });

  it('formats each kind with its unit and the app formatters', () => {
    expect(formatBloodPressureValue(121.4, 78.5, numbers)).toBe('121 / 79');
    expect(formatPulseValue(58.4, t as never, numbers)).toBe('58 ppm');
    expect(formatGlucoseValue(94.2, 'mgdl', t as never, numbers)).toBe('94 mg/dl');
    expect(formatGlucoseValue(94.2, 'mmoll', t as never, numbers)).toBe('5.2 mmol/l');
    expect(formatChartTick(5.2, 'glucose', 'mmoll', numbers)).toBe('5.2');
    expect(formatChartTick(120, 'blood_pressure', 'mgdl', numbers)).toBe('120');
    expect(HEALTH_KIND_LABEL_KEYS.glucose).toBe('health.kinds.glucose');
  });

  it('knows the four glucose moments and maps Health Connect relations', () => {
    expect(knownGlucoseMoment('fasting')).toBe('fasting');
    expect(knownGlucoseMoment('before_eating')).toBe('before_eating');
    expect(knownGlucoseMoment('after_eating')).toBe('after_eating');
    expect(knownGlucoseMoment('other')).toBe('other');
    expect(knownGlucoseMoment('snack')).toBeNull();
    expect(knownGlucoseMoment('')).toBeNull();

    expect(glucoseMomentFromRelation(2)).toBe('fasting');
    expect(glucoseMomentFromRelation(3)).toBe('before_eating');
    expect(glucoseMomentFromRelation(4)).toBe('after_eating');
    expect(glucoseMomentFromRelation(1)).toBe('other');
    expect(glucoseMomentFromRelation(undefined)).toBe('other');

    expect(formatGlucoseMoment('fasting', t as never)).toBe('Fasting');
    expect(formatGlucoseMoment('after lunch', t as never)).toBe('after lunch');
    expect(formatGlucoseMoment('', t as never)).toBeNull();
  });
});

describe('health reading summaries and charts', () => {
  it('averages the displayed blood pressure readings', () => {
    const readings = [
      { systolic: 121, diastolic: 78 },
      { systolic: 119, diastolic: 77 },
      { systolic: 123, diastolic: 80 },
      { systolic: 121, diastolic: 79 },
      { systolic: 126, diastolic: 82 },
      { systolic: 122, diastolic: 78 },
      { systolic: 124, diastolic: 80 },
    ];

    expect(averageBloodPressure(readings)).toEqual({ systolic: 122, diastolic: 79 });
    expect(averageBloodPressure([])).toBeNull();
    expect(averageBloodPressure([{ systolic: undefined, diastolic: 80 }])).toBeNull();
  });

  it('builds each chart chronologically and converts glucose to the chosen unit', () => {
    const glucose = [
      reading({ id: 'g2', kind: 'glucose', value: 100, measuredAt: measureTime(31, 9) }),
      reading({ id: 'g1', kind: 'glucose', value: 90, measuredAt: measureTime(30, 9) }),
      reading({ id: 'p1', kind: 'resting_pulse', value: 60 }),
    ];

    expect(buildHealthChart(glucose, 'glucose', 'mgdl', 7)).toEqual([
      { measuredAt: measureTime(30, 9), timezone: '+00:00', value: 90 },
      { measuredAt: measureTime(31, 9), timezone: '+00:00', value: 100 },
    ]);
    expect(buildHealthChart(glucose, 'glucose', 'mmoll', 1)).toEqual([
      { measuredAt: measureTime(31, 9), timezone: '+00:00', value: 100 / 18.0156 },
    ]);
    expect(buildHealthChart(glucose, 'blood_pressure', 'mgdl', 7)).toEqual([]);
  });

  it('scales the chart with three tidy ticks', () => {
    expect(healthChartScale([124, 122, 126, 121, 123, 119, 121])).toEqual({
      min: 110,
      max: 130,
      ticks: [110, 120, 130],
    });
    expect(healthChartScale([])).toBeNull();

    const single = healthChartScale([60]);
    expect(single?.min).toBeLessThan(60);
    expect(single?.max).toBeGreaterThan(60);
    expect(single?.ticks).toHaveLength(3);
    expect(single?.ticks[1]).toBeCloseTo(60, 1);

    const mmol = healthChartScale([4.8, 5.2, 5.5]);
    expect(mmol?.ticks).toHaveLength(3);
    expect(mmol?.ticks[0] ?? 0).toBeLessThan(4.8);
    expect(mmol?.ticks[2] ?? 0).toBeGreaterThan(5.5);
  });

  it('asks about typos outside the plausible limits without blocking', () => {
    expect(
      typingMistakeFields({
        kind: 'blood_pressure',
        systolic: 120,
        diastolic: 80,
        glucoseUnit: 'mgdl',
      })
    ).toEqual([]);
    expect(
      typingMistakeFields({
        kind: 'blood_pressure',
        systolic: 1200,
        diastolic: 8,
        glucoseUnit: 'mgdl',
      })
    ).toEqual(['systolic', 'diastolic']);
    expect(typingMistakeFields({ kind: 'glucose', value: 94, glucoseUnit: 'mgdl' })).toEqual([]);
    expect(typingMistakeFields({ kind: 'glucose', value: 900, glucoseUnit: 'mgdl' })).toEqual([
      'value',
    ]);
    expect(typingMistakeFields({ kind: 'glucose', value: 5.2, glucoseUnit: 'mmoll' })).toEqual([]);
    expect(typingMistakeFields({ kind: 'glucose', value: 47, glucoseUnit: 'mmoll' })).toEqual([
      'value',
    ]);
    expect(typingMistakeFields({ kind: 'resting_pulse', value: 58, glucoseUnit: 'mgdl' })).toEqual(
      []
    );
    expect(typingMistakeFields({ kind: 'resting_pulse', value: 580, glucoseUnit: 'mgdl' })).toEqual(
      ['value']
    );
  });

  it('parses typed numbers with a dot or comma and refuses nonsense', () => {
    expect(parseHealthInputNumber('94')).toBe(94);
    expect(parseHealthInputNumber(' 5,2 ')).toBe(5.2);
    expect(parseHealthInputNumber('5.2')).toBe(5.2);
    expect(parseHealthInputNumber('')).toBeNull();
    expect(parseHealthInputNumber('0')).toBeNull();
    expect(parseHealthInputNumber('-5')).toBeNull();
    expect(parseHealthInputNumber('abc')).toBeNull();
    expect(parseHealthInputNumber('5.2.3')).toBeNull();
  });

  it('labels each chart day once and spreads the labels across days', () => {
    const points = [
      { measuredAt: measureTime(28, 8) },
      { measuredAt: measureTime(28, 20) },
      { measuredAt: measureTime(29, 8) },
      { measuredAt: measureTime(30, 8) },
    ];
    expect(healthChartLabelIndices(points)).toEqual([1, 2, 3]);
    expect(healthChartLabelIndices(points.slice(0, 2))).toEqual([1]);

    const week = Array.from({ length: 7 }, (_, index) => ({
      measuredAt: measureTime(25 + index, 8),
    }));
    expect(healthChartLabelIndices(week)).toEqual([0, 2, 4, 6]);
    expect(healthChartLabelIndices([])).toEqual([]);
  });

  it('formats the weekday initial in capitals', () => {
    const thursday = measureTime(31, 8);
    expect(formatHealthWeekday(thursday, es)).toBe('J');
    expect(formatHealthWeekday(thursday, enUS)).toBe('T');
  });

  it('shows readings in their stored timezone and groups chart labels by that day', () => {
    const storedDec30 = Date.UTC(2026, 11, 30, 9, 30);
    const storedDec31 = Date.UTC(2026, 11, 30, 10, 30);
    const now = new Date(2026, 11, 30, 12, 0);

    expect(formatHealthWhen(storedDec30, now, enUS, t as never, '+14:00')).toMatch(
      /^today .*11:30/
    );
    expect(formatHealthDay(storedDec30, now, enUS, t as never, '+14:00')).toBe('today');
    expect(formatHealthWhen(storedDec31, now, enUS, t as never, '+14:00')).toContain('12:30');
    expect(formatHealthWhen(storedDec31, now, enUS, t as never, '+14:00')).not.toMatch(/^today/);
    expect(formatHealthDay(storedDec31, now, enUS, t as never, '+14:00')).not.toBe('today');
    expect(formatHealthWeekday(storedDec31, enUS, '+14:00')).toBe('T');
    expect(formatHealthWeekday(storedDec31, enUS, '+00:00')).toBe('W');

    const points = [
      { measuredAt: storedDec30, timezone: '+14:00' },
      { measuredAt: storedDec30 + 15 * 60 * 1000, timezone: '+14:00' },
      { measuredAt: storedDec31, timezone: '+14:00' },
    ];
    expect(healthChartLabelIndices(points)).toEqual([1, 2]);
  });

  it('names relative days and the Health Connect lookback', () => {
    const now = new Date(2026, 11, 31, 19, 10);
    const today = measureTime(31, 8, 10);
    const yesterday = measureTime(30, 8, 10);
    const older = measureTime(20, 8, 10);

    expect(formatHealthWhen(today, now, enUS, t as never)).toMatch(/^today .*8:10/);
    expect(formatHealthWhen(yesterday, now, enUS, t as never)).toMatch(/^yesterday .*8:10/);
    expect(formatHealthWhen(older, now, enUS, t as never)).toContain('8:10');
    expect(formatHealthDay(today, now, enUS, t as never)).toBe('today');
    expect(formatHealthDay(yesterday, now, enUS, t as never)).toBe('yesterday');
    expect(formatHealthDay(older, now, enUS, t as never)).toContain('2026');

    const nowMs = Date.UTC(2026, 11, 31, 12, 0, 0);
    const range = healthConnectReadRange(nowMs);
    expect(range.endTime).toBe(nowMs);
    expect(range.startTime).toBe(nowMs - 30 * 24 * 60 * 60 * 1000);
  });
});
