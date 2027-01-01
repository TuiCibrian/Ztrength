import type { Units } from '@/constants/settings';
import {
  distanceFieldScale,
  type ExerciseTrackingType,
  type TrackingValues,
  type WeightFieldKind,
} from '@/utils/exerciseTracking';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import {
  formatTrackingDistance,
  formatTrackingDurationClock,
  formatTrackingSetSummary,
  formatTrackingWeightSigned,
} from '@/utils/trackingFormat';
import type { ExerciseMeasure } from '@/utils/trainingStats/exercise';
import {
  kgToDisplay,
  metersToDisplayDistance,
  metersToShortDistance,
} from '@/utils/unitConversion';

export type ExerciseFormatContext = {
  locale: string;
  trackingType: ExerciseTrackingType | string | null | undefined;
  exerciseUnits: Units;
  accountUnits: Units;
  weightUnit: string;
  accountWeightUnit: string;
  repsLabel: string;
  formatInteger: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatGroupedInteger: (value: number) => string;
  formatRoundedDecimal: (value: number, digits: number) => string;
};

export const MEASURE_LABEL_KEYS = {
  topWeight: 'exercises.viewExercise.measures.topWeight',
  leastHelp: 'exercises.viewExercise.measures.leastHelp',
  estimated1RM: 'exercises.viewExercise.measures.estimated1RM',
  volume: 'exercises.viewExercise.measures.volume',
  reps: 'exercises.viewExercise.measures.reps',
  duration: 'exercises.viewExercise.measures.duration',
  distance: 'exercises.viewExercise.measures.distance',
} as const;

export function measureLabelKey(measure: ExerciseMeasure, weightKind: WeightFieldKind): string {
  if (measure === 'topWeight' && weightKind === 'assisted') {
    return MEASURE_LABEL_KEYS.leastHelp;
  }

  return MEASURE_LABEL_KEYS[measure];
}

export function measureChartValue(
  measure: ExerciseMeasure,
  value: number,
  context: ExerciseFormatContext
): number {
  if (measure === 'topWeight' || measure === 'estimated1RM') {
    return kgToDisplay(value, context.exerciseUnits);
  }

  if (measure === 'volume') {
    return kgToDisplay(value, context.accountUnits);
  }

  if (measure === 'distance') {
    return distanceFieldScale(context.trackingType) === 'short'
      ? metersToShortDistance(value, context.accountUnits)
      : metersToDisplayDistance(value, context.accountUnits);
  }

  return value;
}

export function formatVolumeKg(kg: number, context: ExerciseFormatContext): string {
  const display = kgToDisplay(kg, context.accountUnits);
  const whole = Math.round(display);
  const text =
    Math.abs(display - whole) < 0.005
      ? context.formatGroupedInteger(whole)
      : formatDisplayWeightKg(context.locale, context.accountUnits, kg);
  return `${text} ${context.accountWeightUnit}`;
}

export function measureValueText(
  measure: ExerciseMeasure,
  value: number,
  context: ExerciseFormatContext
): string {
  if (measure === 'topWeight') {
    return formatTrackingWeightSigned(
      context.trackingType,
      value,
      context.exerciseUnits,
      context.locale,
      context.weightUnit
    );
  }

  if (measure === 'estimated1RM') {
    return `${formatDisplayWeightKg(context.locale, context.exerciseUnits, value)} ${context.weightUnit}`;
  }

  if (measure === 'volume') {
    return formatVolumeKg(value, context);
  }

  if (measure === 'reps') {
    return `${context.formatInteger(value, { useGrouping: false })} ${context.repsLabel}`;
  }

  if (measure === 'duration') {
    return formatTrackingDurationClock(value);
  }

  return formatTrackingDistance(context.trackingType, value, context.accountUnits, context.locale);
}

export function measureAxisText(
  measure: ExerciseMeasure,
  displayValue: number,
  context: ExerciseFormatContext
): string {
  if (measure === 'reps') {
    return context.formatInteger(displayValue);
  }

  if (measure === 'duration') {
    return formatTrackingDurationClock(displayValue);
  }

  return context.formatRoundedDecimal(displayValue, 1);
}

export function formatExerciseWeight(kg: number, context: ExerciseFormatContext): string {
  return formatTrackingWeightSigned(
    context.trackingType,
    kg,
    context.exerciseUnits,
    context.locale,
    context.weightUnit
  );
}

export function formatExerciseEstimated1RM(kg: number, context: ExerciseFormatContext): string {
  return `${formatDisplayWeightKg(context.locale, context.exerciseUnits, kg)} ${context.weightUnit}`;
}

export function formatExerciseDistance(meters: number, context: ExerciseFormatContext): string {
  return formatTrackingDistance(context.trackingType, meters, context.accountUnits, context.locale);
}

export function formatSetValues(set: TrackingValues, context: ExerciseFormatContext): string {
  return formatTrackingSetSummary(context.trackingType, set, {
    units: context.exerciseUnits,
    distanceUnits: context.accountUnits,
    locale: context.locale,
    weightUnit: context.weightUnit,
    repsLabel: context.repsLabel,
  });
}

export function formatShortDate(locale: string, timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
  });
}

export function formatDayHeading(locale: string, dayStart: number): string {
  const text = new Date(dayStart).toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}
