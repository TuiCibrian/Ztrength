import type { Units } from '@/constants/settings';
import type { NewMetric } from '@/database/services/UserMetricService';
import { isPlausibleBodyValue, parseBodyText } from '@/utils/bodyLimits';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';
import { nutritionRules } from '@/utils/rules/nutrition';
import { getTimezoneAt } from '@/utils/timezone';
import {
  displayValueToMetric,
  metricValueToDisplay,
  storedHeightToCm,
  storedWeightToKg,
} from '@/utils/unitConversion';

export const MEASUREMENT_FIELDS = [
  'weight',
  'body_fat',
  'neck',
  'shoulders',
  'chest',
  'waist',
  'hips',
  'arms',
  'thighs',
  'calves',
] as const;

export type MeasurementType = (typeof MEASUREMENT_FIELDS)[number];

export type MeasurementValues = Partial<Record<MeasurementType, number>>;

export type MeasurementTexts = Partial<Record<MeasurementType, string>>;

export const MEASUREMENT_PILLS: readonly MeasurementType[] = [
  'weight',
  'body_fat',
  'chest',
  'waist',
  'hips',
  'arms',
  'thighs',
  'calves',
  'neck',
  'shoulders',
];

export function storedMeasurementUnit(type: MeasurementType): 'kg' | '%' | 'cm' {
  if (type === 'weight') {
    return 'kg';
  }

  return type === 'body_fat' ? '%' : 'cm';
}

export function storedToMetric(type: MeasurementType, value: number, unit?: string): number {
  if (type === 'weight') {
    return storedWeightToKg(value, unit);
  }

  return type === 'body_fat' ? value : storedHeightToCm(value, unit);
}

export function displayMeasurement(type: MeasurementType, metric: number, units: Units): number {
  return roundToDecimalPlaces(metricValueToDisplay(metric, type, units), 1);
}

function limitsFor(type: MeasurementType): { min: number; max: number } {
  const { weightKg, bodyFatPercent, girthCm } = nutritionRules.bodyLimits;
  if (type === 'weight') {
    return weightKg;
  }

  return type === 'body_fat' ? bodyFatPercent : girthCm;
}

export function isPlausibleMeasurement(type: MeasurementType, metric: number): boolean {
  if (type === 'weight') {
    return isPlausibleBodyValue('weight', metric);
  }

  const { min, max } = limitsFor(type);
  const value = roundToDecimalPlaces(metric, 1);

  return value >= min && value <= max;
}

export function measurementDisplayRange(
  type: MeasurementType,
  units: Units
): { min: number; max: number } {
  const { min, max } = limitsFor(type);

  return {
    min: Math.ceil(metricValueToDisplay(min, type, units)),
    max: Math.floor(metricValueToDisplay(max, type, units)),
  };
}

export function readMeasurementForm({
  typed,
  shown,
  units,
}: {
  typed: MeasurementTexts;
  shown: MeasurementTexts;
  units: Units;
}): { values: MeasurementValues; invalid: MeasurementType[] } {
  const values: MeasurementValues = {};
  const invalid: MeasurementType[] = [];

  for (const type of MEASUREMENT_FIELDS) {
    const text = typed[type]?.trim();
    if (!text) {
      continue;
    }

    const parsed = parseBodyText(text);
    const before = shown[type];
    if (parsed !== null && before !== undefined && parsed === parseBodyText(before)) {
      continue;
    }

    const metric = parsed === null ? null : displayValueToMetric(parsed, type, units);
    if (metric === null || !isPlausibleMeasurement(type, metric)) {
      invalid.push(type);
      continue;
    }

    values[type] = metric;
  }

  return { values, invalid };
}

export function planMeasurementWrites({
  values,
  existing,
  day,
  now,
}: {
  values: MeasurementValues;
  existing: Partial<Record<MeasurementType, string>>;
  day: number;
  now: number;
}): { creates: NewMetric[]; updates: { id: string; value: number; unit: string }[] } {
  const isToday = new Date(day).toDateString() === new Date(now).toDateString();
  const date = isToday ? now : day;
  const creates: NewMetric[] = [];
  const updates: { id: string; value: number; unit: string }[] = [];

  for (const type of MEASUREMENT_FIELDS) {
    const value = values[type];
    if (value === undefined) {
      continue;
    }

    const unit = storedMeasurementUnit(type);
    const id = existing[type];
    if (id) {
      updates.push({ id, value, unit });
    } else {
      creates.push({ type, value, unit, date, timezone: getTimezoneAt(date) });
    }
  }

  return { creates, updates };
}
