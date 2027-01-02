import { differenceInCalendarDays, format, type Locale } from 'date-fns';
import type { TFunction } from 'i18next';

import type { GlucoseUnit } from '@/constants/settings';
import type { HealthReadingKind, HealthReadingSource } from '@/database/v13Schema';
import {
  calendarDateFromRecordDay,
  formatLocalCalendarDayIso,
  wallClockDateInTimezone,
} from '@/utils/calendarDate';
import { healthRules } from '@/utils/rules/health';

export const HEALTH_READING_KIND_ORDER: readonly HealthReadingKind[] = [
  'blood_pressure',
  'glucose',
  'resting_pulse',
];

export const GLUCOSE_MOMENTS = ['fasting', 'before_eating', 'after_eating', 'other'] as const;

export type GlucoseMoment = (typeof GLUCOSE_MOMENTS)[number];

export type HealthReadingItem = {
  id: string;
  kind: HealthReadingKind;
  measuredAt: number;
  timezone: string;
  source: HealthReadingSource;
  systolic?: number;
  diastolic?: number;
  value?: number;
  context?: string;
  note?: string;
};

export type HealthReadingImport = {
  kind: HealthReadingKind;
  sourceRecordId: string;
  measuredAt: number;
  timezone: string;
  systolic?: number;
  diastolic?: number;
  value?: number;
  context?: GlucoseMoment;
};

export type HealthNumberKit = {
  formatInteger: (value: number) => string;
  formatDecimal: (value: number, maxFractionDigits: number) => string;
};

export type HealthChartPoint = {
  measuredAt: number;
  timezone?: string;
  value: number;
};

export type HealthChartScale = {
  min: number;
  max: number;
  ticks: number[];
};

export type TypingMistakeField = 'systolic' | 'diastolic' | 'value';

export const HEALTH_KIND_LABEL_KEYS: Record<HealthReadingKind, string> = {
  blood_pressure: 'health.kinds.blood_pressure',
  glucose: 'health.kinds.glucose',
  resting_pulse: 'health.kinds.resting_pulse',
};

export const GLUCOSE_MOMENT_LABEL_KEYS: Record<GlucoseMoment, string> = {
  fasting: 'health.moments.fasting',
  before_eating: 'health.moments.before_eating',
  after_eating: 'health.moments.after_eating',
  other: 'health.moments.other',
};

export function glucoseDisplayValue(mgdl: number, unit: GlucoseUnit): number {
  return unit === 'mmoll' ? mgdl / healthRules.glucoseMgdlPerMmol : mgdl;
}

export function glucoseToMgDl(displayValue: number, unit: GlucoseUnit): number {
  return unit === 'mmoll' ? displayValue * healthRules.glucoseMgdlPerMmol : displayValue;
}

export function roundGlucoseMgDl(value: number): number {
  return Math.round(value * 100) / 100;
}

export function knownGlucoseMoment(value: string | null | undefined): GlucoseMoment | null {
  const trimmed = value?.trim();
  return trimmed && (GLUCOSE_MOMENTS as readonly string[]).includes(trimmed)
    ? (trimmed as GlucoseMoment)
    : null;
}

export function glucoseMomentFromRelation(relation: number | null | undefined): GlucoseMoment {
  if (relation === 2) {
    return 'fasting';
  }

  if (relation === 3) {
    return 'before_eating';
  }

  if (relation === 4) {
    return 'after_eating';
  }

  return 'other';
}

export function formatGlucoseMoment(context: string | undefined, t: TFunction): string | null {
  const trimmed = context?.trim();
  if (!trimmed) {
    return null;
  }

  const known = knownGlucoseMoment(trimmed);
  return known ? t(GLUCOSE_MOMENT_LABEL_KEYS[known]) : trimmed;
}

export function averageBloodPressure(
  readings: readonly Pick<HealthReadingItem, 'systolic' | 'diastolic'>[]
): { systolic: number; diastolic: number } | null {
  const usable = readings.filter(
    (reading): reading is { systolic: number; diastolic: number } =>
      typeof reading.systolic === 'number' &&
      Number.isFinite(reading.systolic) &&
      typeof reading.diastolic === 'number' &&
      Number.isFinite(reading.diastolic)
  );
  if (usable.length === 0) {
    return null;
  }

  const systolic = usable.reduce((sum, reading) => sum + reading.systolic, 0) / usable.length;
  const diastolic = usable.reduce((sum, reading) => sum + reading.diastolic, 0) / usable.length;
  return { systolic: Math.round(systolic), diastolic: Math.round(diastolic) };
}

export function healthChartValue(
  reading: HealthReadingItem,
  kind: HealthReadingKind,
  glucoseUnit: GlucoseUnit
): number | null {
  if (reading.kind !== kind) {
    return null;
  }

  if (kind === 'blood_pressure') {
    return typeof reading.systolic === 'number' && Number.isFinite(reading.systolic)
      ? reading.systolic
      : null;
  }

  if (typeof reading.value !== 'number' || !Number.isFinite(reading.value)) {
    return null;
  }

  return kind === 'glucose' ? glucoseDisplayValue(reading.value, glucoseUnit) : reading.value;
}

export function buildHealthChart(
  readings: readonly HealthReadingItem[],
  kind: HealthReadingKind,
  glucoseUnit: GlucoseUnit,
  limit: number
): HealthChartPoint[] {
  const points: HealthChartPoint[] = [];
  for (const reading of readings) {
    const value = healthChartValue(reading, kind, glucoseUnit);
    if (value !== null) {
      points.push({ measuredAt: reading.measuredAt, timezone: reading.timezone, value });
    }
  }

  return points.sort((a, b) => a.measuredAt - b.measuredAt).slice(-limit);
}

const NICE_STEPS = [1, 2, 2.5, 5, 10];

function niceStep(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) {
    return 1;
  }

  const exponent = Math.floor(Math.log10(raw));
  const magnitude = 10 ** exponent;
  const fraction = raw / magnitude;
  const chosen = NICE_STEPS.find((candidate) => candidate >= fraction) ?? 10;
  return chosen * magnitude;
}

function stepIndex(step: number): number {
  const exponent = Math.floor(Math.log10(step));
  const magnitude = 10 ** exponent;
  const fraction = step / magnitude;
  return NICE_STEPS.findIndex((candidate) => Math.abs(candidate - fraction) < 1e-9);
}

function nextNiceStep(step: number): number {
  const exponent = Math.floor(Math.log10(step));
  const magnitude = 10 ** exponent;
  const index = stepIndex(step);
  if (index >= 0 && index < NICE_STEPS.length - 1) {
    return NICE_STEPS[index + 1] * magnitude;
  }

  return 10 * magnitude;
}

function previousNiceStep(step: number): number {
  const exponent = Math.floor(Math.log10(step));
  const magnitude = 10 ** exponent;
  const index = stepIndex(step);
  if (index > 0) {
    return NICE_STEPS[index - 1] * magnitude;
  }

  return (NICE_STEPS[NICE_STEPS.length - 1] * magnitude) / 10;
}

function tidy(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

export function healthChartScale(values: readonly number[]): HealthChartScale | null {
  if (values.length === 0) {
    return null;
  }

  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  let low = rawMin;
  let high = rawMax;
  if (high === low) {
    const padding = Math.max(1, Math.abs(high) * 0.1);
    low -= padding;
    high += padding;
  } else {
    const padding = (high - low) * 0.15;
    low -= padding;
    high += padding;
  }

  let step = niceStep((high - low) / 2);
  let start = Math.floor(low / step) * step;
  let end = Math.ceil(high / step) * step;
  for (let guard = 0; guard < 12; guard += 1) {
    const intervals = Math.round((end - start) / step);
    if (intervals === 2) {
      break;
    }

    step = intervals > 2 ? nextNiceStep(step) : previousNiceStep(step);
    start = Math.floor(low / step) * step;
    end = Math.ceil(high / step) * step;
  }

  const interval = Math.round((end - start) / step) === 2 ? step : (end - start) / 2;
  return {
    min: tidy(start),
    max: tidy(end),
    ticks: [tidy(start), tidy(start + interval), tidy(end)],
  };
}

export function typingMistakeFields(input: {
  kind: HealthReadingKind;
  systolic?: number | null;
  diastolic?: number | null;
  value?: number | null;
  glucoseUnit: GlucoseUnit;
}): TypingMistakeField[] {
  const limits = healthRules.typingMistakes;
  const outside = (value: number | null | undefined, bounds: { min: number; max: number }) =>
    typeof value === 'number' &&
    Number.isFinite(value) &&
    (value < bounds.min || value > bounds.max);
  const fields: TypingMistakeField[] = [];

  if (input.kind === 'blood_pressure') {
    if (outside(input.systolic, limits.systolic)) {
      fields.push('systolic');
    }

    if (outside(input.diastolic, limits.diastolic)) {
      fields.push('diastolic');
    }

    return fields;
  }

  if (input.kind === 'glucose') {
    if (typeof input.value === 'number' && Number.isFinite(input.value)) {
      const mgdl = glucoseToMgDl(input.value, input.glucoseUnit);
      if (outside(mgdl, limits.glucoseMgDl)) {
        fields.push('value');
      }
    }

    return fields;
  }

  if (outside(input.value, limits.pulse)) {
    fields.push('value');
  }

  return fields;
}

export function parseHealthInputNumber(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }

  const value = Number(normalized);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function formatBloodPressureValue(
  systolic: number,
  diastolic: number,
  numbers: HealthNumberKit
): string {
  return `${numbers.formatInteger(Math.round(systolic))} / ${numbers.formatInteger(Math.round(diastolic))}`;
}

export function formatGlucoseValue(
  mgdl: number,
  unit: GlucoseUnit,
  t: TFunction,
  numbers: HealthNumberKit
): string {
  const value = glucoseDisplayValue(mgdl, unit);
  const text =
    unit === 'mmoll' ? numbers.formatDecimal(value, 1) : numbers.formatInteger(Math.round(value));
  const label = t(unit === 'mmoll' ? 'health.units.glucoseMmol' : 'health.units.glucoseMgdl');
  return `${text} ${label}`;
}

export function formatPulseValue(bpm: number, t: TFunction, numbers: HealthNumberKit): string {
  return `${numbers.formatInteger(Math.round(bpm))} ${t('health.units.pulse')}`;
}

export function formatChartTick(
  value: number,
  kind: HealthReadingKind,
  unit: GlucoseUnit,
  numbers: HealthNumberKit
): string {
  if (kind === 'glucose' && unit === 'mmoll') {
    return numbers.formatDecimal(value, 1);
  }

  return Number.isInteger(value) ? numbers.formatInteger(value) : numbers.formatDecimal(value, 1);
}

function relativeHealthDays(measuredAt: number, now: Date, timezone?: string | null): number {
  const day = calendarDateFromRecordDay(measuredAt, timezone);
  return differenceInCalendarDays(now, day);
}

export function formatHealthWhen(
  measuredAt: number,
  now: Date,
  locale: Locale,
  t: TFunction,
  timezone?: string | null
): string {
  const date = wallClockDateInTimezone(measuredAt, timezone);
  const time = format(date, 'p', { locale });
  const days = relativeHealthDays(measuredAt, now, timezone);
  if (days === 0) {
    return t('health.when.today', { time });
  }

  if (days === 1) {
    return t('health.when.yesterday', { time });
  }

  return t('health.when.date', { date: format(date, 'PP', { locale }), time });
}

export function formatHealthDay(
  measuredAt: number,
  now: Date,
  locale: Locale,
  t: TFunction,
  timezone?: string | null
): string {
  const date = wallClockDateInTimezone(measuredAt, timezone);
  const days = relativeHealthDays(measuredAt, now, timezone);
  if (days === 0) {
    return t('health.when.dayToday');
  }

  if (days === 1) {
    return t('health.when.dayYesterday');
  }

  return format(date, 'PP', { locale });
}

function spreadGroupIndices(count: number, maxLabels: number): number[] {
  if (count <= maxLabels) {
    return Array.from({ length: count }, (_, index) => index);
  }

  if (maxLabels <= 1) {
    return [count - 1];
  }

  return [
    ...new Set(
      Array.from({ length: maxLabels }, (_, index) =>
        Math.round((index * (count - 1)) / (maxLabels - 1))
      )
    ),
  ];
}

export function healthChartLabelIndices(
  points: readonly Pick<HealthChartPoint, 'measuredAt' | 'timezone'>[],
  maxLabels = 4
): number[] {
  if (points.length === 0) {
    return [];
  }

  const dayOrder: string[] = [];
  const lastIndexByDay = new Map<string, number>();
  points.forEach((point, index) => {
    const day = formatLocalCalendarDayIso(
      calendarDateFromRecordDay(point.measuredAt, point.timezone)
    );
    if (!lastIndexByDay.has(day)) {
      dayOrder.push(day);
    }

    lastIndexByDay.set(day, index);
  });

  return spreadGroupIndices(dayOrder.length, Math.max(1, maxLabels)).map(
    (dayIndex) => lastIndexByDay.get(dayOrder[dayIndex]) as number
  );
}

export function formatHealthWeekday(
  measuredAt: number,
  locale: Locale,
  timezone?: string | null
): string {
  const date = wallClockDateInTimezone(measuredAt, timezone);
  return format(date, 'EEEEE', { locale }).toLocaleUpperCase(locale.code);
}

export function healthConnectReadRange(now: number): { startTime: number; endTime: number } {
  const dayMs = 24 * 60 * 60 * 1000;
  return {
    startTime: now - healthRules.healthConnectLookbackDays * dayMs,
    endTime: now,
  };
}
