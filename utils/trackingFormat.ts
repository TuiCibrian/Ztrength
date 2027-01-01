import type { Units } from '@/constants/settings';

import {
  distanceFieldScale,
  type ExerciseTrackingType,
  parseExerciseTrackingType,
  resolvedTrackingType,
  type TrackingField,
  trackingFields,
  type TrackingValues,
  weightFieldKind,
} from './exerciseTracking';
import { formatAppDecimal, formatAppInteger } from './formatAppNumber';
import { displayWeightKgNumeric, formatDisplayWeightKg } from './formatDisplayWeight';
import { getDecimalSeparator, parseStrictLocalizedNumber } from './localizedDecimalInput';
import {
  displayDistanceToMeters,
  getDistanceUnitLabel,
  getShortDistanceUnitLabel,
  metersToDisplayDistance,
  metersToShortDistance,
  shortDistanceToMeters,
} from './unitConversion';

export function formatTrackingDurationClock(totalSeconds: number): string {
  const rounded = Math.max(0, Math.round(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function parseTrackingDurationClock(text: string | null | undefined): number | null {
  const trimmed = (text ?? '').trim();
  if (!trimmed) {
    return null;
  }

  const hoursMatch = /^(\d+):([0-5]\d):([0-5]\d)$/.exec(trimmed);
  if (hoursMatch) {
    return Number(hoursMatch[1]) * 3600 + Number(hoursMatch[2]) * 60 + Number(hoursMatch[3]);
  }

  const minutesMatch = /^(\d+):([0-5]\d)$/.exec(trimmed);
  if (minutesMatch) {
    return Number(minutesMatch[1]) * 60 + Number(minutesMatch[2]);
  }

  return null;
}

export function sanitizeTrackingDurationText(raw: string): string {
  const filtered = raw.replace(/[^0-9:]/g, '');
  let colons = 0;
  let result = '';
  for (const character of filtered) {
    if (character === ':') {
      if (colons >= 2) {
        continue;
      }

      colons++;
    }

    result += character;
  }

  return result;
}

export function stepTrackingDurationText(
  text: string | null | undefined,
  deltaSeconds: number
): string {
  const current = parseTrackingDurationClock(text) ?? 0;
  return formatTrackingDurationClock(Math.max(0, current + deltaSeconds));
}

export function formatTrackingDistance(
  type: ExerciseTrackingType | string | null | undefined,
  distanceM: number,
  units: Units,
  locale: string
): string {
  if (distanceFieldScale(type) === 'short') {
    return `${formatAppDecimal(locale, metersToShortDistance(distanceM, units), 1)} ${getShortDistanceUnitLabel(units)}`;
  }

  return `${formatAppDecimal(locale, metersToDisplayDistance(distanceM, units), 2)} ${getDistanceUnitLabel(units)}`;
}

export function trackingDistanceInput(
  type: ExerciseTrackingType | string | null | undefined,
  distanceM: number,
  units: Units,
  locale: string
): string {
  const value =
    distanceFieldScale(type) === 'short'
      ? metersToShortDistance(distanceM, units)
      : metersToDisplayDistance(distanceM, units);
  return formatAppDecimal(locale, value, 2);
}

export function parseTrackingDistanceInput(
  type: ExerciseTrackingType | string | null | undefined,
  text: string | null | undefined,
  units: Units,
  locale: string
): number | null {
  const parsed = parseStrictLocalizedNumber(text ?? '', getDecimalSeparator(locale));
  if (parsed === null) {
    return null;
  }

  return distanceFieldScale(type) === 'short'
    ? shortDistanceToMeters(parsed, units)
    : displayDistanceToMeters(parsed, units);
}

export function formatTrackingWeightSigned(
  type: ExerciseTrackingType | string | null | undefined,
  weightKg: number,
  units: Units,
  locale: string,
  weightUnit: string
): string {
  const kind = weightFieldKind(type);
  const numeric = formatDisplayWeightKg(locale, units, weightKg);
  let sign = '';
  if (kind === 'added' && weightKg > 0) {
    sign = '+';
  } else if (kind === 'assisted' && weightKg > 0) {
    sign = '-';
  }

  return `${sign}${numeric} ${weightUnit}`;
}

export function formatTrackingFieldValue(
  type: ExerciseTrackingType | string | null | undefined,
  field: TrackingField,
  values: TrackingValues,
  options: { units: Units; locale: string; weightUnit: string }
): string {
  if (field === 'weight') {
    return formatDisplayWeightKg(options.locale, options.units, values.weight ?? 0);
  }

  if (field === 'reps') {
    return formatAppInteger(options.locale, values.reps ?? 0, { useGrouping: false });
  }

  if (field === 'duration') {
    return values.durationS == null ? '' : formatTrackingDurationClock(values.durationS);
  }

  if (values.distanceM == null) {
    return '';
  }

  return formatTrackingDistance(type, values.distanceM, options.units, options.locale);
}

export function formatTrackingSetSummary(
  type: ExerciseTrackingType | string | null | undefined,
  values: TrackingValues,
  options: {
    units: Units;
    distanceUnits?: Units;
    locale: string;
    weightUnit: string;
    repsLabel?: string;
  }
): string {
  const parsed = parseExerciseTrackingType(type);
  const resolved = resolvedTrackingType(parsed, values);
  const { units, locale, weightUnit } = options;
  const distanceUnits = options.distanceUnits ?? units;
  const reps = values.reps ?? 0;
  const weight = values.weight ?? 0;

  if (resolved === null) {
    return `${formatDisplayWeightKg(locale, units, weight)} ${weightUnit} × ${formatAppInteger(locale, reps, { useGrouping: false })}`;
  }

  const fields = trackingFields(resolved);
  const parts = fields.map((field) => {
    if (field === 'weight') {
      return formatTrackingWeightSigned(resolved, weight, units, locale, weightUnit);
    }

    if (field === 'reps') {
      return formatAppInteger(locale, reps, { useGrouping: false });
    }

    if (field === 'duration') {
      return formatTrackingDurationClock(values.durationS ?? 0);
    }

    return formatTrackingDistance(resolved, values.distanceM ?? 0, distanceUnits, locale);
  });

  if (fields.includes('reps') && fields.includes('weight')) {
    return `${parts[fields.indexOf('weight')]} × ${parts[fields.indexOf('reps')]}`;
  }

  if (fields.length === 1 && fields[0] === 'reps') {
    return `${parts[0]} ${options.repsLabel ?? 'reps'}`;
  }

  return parts.join(' · ');
}

export function formatTrackingDisplaySummary(
  type: ExerciseTrackingType | string | null | undefined,
  values: { weight: number; reps: number; durationS?: number | null; distanceM?: number | null },
  options: { unit: string; units: Units; distanceUnits?: Units; locale: string; repsLabel?: string }
): string | null {
  const parsed = parseExerciseTrackingType(type);
  if (!parsed) {
    return null;
  }

  const resolved = resolvedTrackingType(parsed, {
    weight: values.weight,
    reps: values.reps,
    durationS: values.durationS,
    distanceM: values.distanceM,
  });
  if (!resolved) {
    return null;
  }

  const fields = trackingFields(resolved);
  const distanceUnits = options.distanceUnits ?? options.units;
  const weightText = formatAppDecimal(options.locale, values.weight, 1);
  const parts = fields.map((field) => {
    if (field === 'weight') {
      const kind = weightFieldKind(resolved);
      let sign = '';
      if (kind === 'added' && values.weight > 0) {
        sign = '+';
      } else if (kind === 'assisted' && values.weight > 0) {
        sign = '-';
      }

      return `${sign}${weightText} ${options.unit}`;
    }

    if (field === 'reps') {
      return formatAppInteger(options.locale, values.reps, { useGrouping: false });
    }

    if (field === 'duration') {
      return formatTrackingDurationClock(values.durationS ?? 0);
    }

    return formatTrackingDistance(parsed, values.distanceM ?? 0, distanceUnits, options.locale);
  });
  if (fields.includes('weight') && fields.includes('reps')) {
    return `${parts[fields.indexOf('weight')]} x ${parts[fields.indexOf('reps')]}`;
  }

  if (fields.length === 1 && fields[0] === 'reps') {
    return `${parts[0]} ${options.repsLabel ?? 'reps'}`;
  }

  return parts.join(' · ');
}

export function formatTrackingFieldHeaderWeight(
  type: ExerciseTrackingType | string | null | undefined,
  weightUnit: string
): string {
  const kind = weightFieldKind(type);
  if (kind === 'added') {
    return `+${weightUnit}`;
  }

  if (kind === 'assisted') {
    return `-${weightUnit}`;
  }

  return weightUnit;
}

export function trackingInputWeightDisplay(weightKg: number, units: Units, locale: string): string {
  const value = displayWeightKgNumeric(weightKg, units);
  return new Intl.NumberFormat(locale, {
    useGrouping: false,
    maximumFractionDigits: 2,
  }).format(value);
}
