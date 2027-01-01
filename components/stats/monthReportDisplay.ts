import type { Locale } from 'date-fns';
import { format, startOfMonth } from 'date-fns';

import type { Units } from '@/constants/settings';
import { formatLocalCalendarMonthKey, parseLocalCalendarDate } from '@/utils/calendarDate';
import type { RecordKind } from '@/utils/exerciseRecords';
import { formatAppInteger } from '@/utils/formatAppNumber';
import { formatDisplayVolumeKg } from '@/utils/formatDisplayWeight';
import {
  formatTrackingDistance,
  formatTrackingDurationClock,
  formatTrackingSetSummary,
  formatTrackingWeightSigned,
} from '@/utils/trackingFormat';
import type { ExerciseRecord } from '@/utils/trainingStats/records';

export const RECORD_TYPE_LABEL_KEYS: Record<RecordKind, string> = {
  weight: 'weeklyReview.prTypes.weight',
  least_help: 'weeklyReview.prTypes.least_help',
  reps: 'weeklyReview.prTypes.reps',
  one_rep_max: 'weeklyReview.prTypes.one_rep_max',
  volume: 'weeklyReview.prTypes.volume',
  distance: 'weeklyReview.prTypes.distance',
  duration: 'weeklyReview.prTypes.duration',
};

export type MonthRecordOptions = {
  exerciseUnits: Units;
  accountUnits: Units;
  locale: string;
  exerciseWeightUnit: string;
  accountWeightUnit: string;
  repsLabel: string;
};

export type MonthRecordValues = {
  newValue: string;
  previousValue: string;
};

function capitalized(label: string): string {
  return label.charAt(0).toLocaleUpperCase() + label.slice(1);
}

export function monthKeyOf(month: number): string {
  return formatLocalCalendarMonthKey(new Date(month));
}

export function monthFromParam(value: string | string[] | undefined, today: number): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw && /^\d{4}-\d{2}$/.test(raw)) {
    const parsed = parseLocalCalendarDate(`${raw}-01`);
    if (!Number.isNaN(parsed.getTime()) && formatLocalCalendarMonthKey(parsed) === raw) {
      return parsed.getTime();
    }
  }

  return startOfMonth(new Date(today)).getTime();
}

export function monthTitle(month: number, locale: Locale): string {
  return capitalized(format(new Date(month), 'LLLL yyyy', { locale }));
}

export function shortMonthTitle(month: number, locale: Locale): string {
  return capitalized(format(new Date(month), 'LLL yyyy', { locale }));
}

export function monthName(month: number, locale: Locale): string {
  return format(new Date(month), 'LLLL', { locale });
}

function previousRecordSummary(
  record: ExerciseRecord,
  options: MonthRecordOptions,
  values: ExerciseRecord['previousBest'] | ExerciseRecord['newRecord']
): string {
  return formatTrackingSetSummary(
    record.trackingType ?? null,
    {
      weight: values.weight,
      reps: values.reps,
      durationS: values.durationS,
      distanceM: values.distanceM,
    },
    {
      units: options.exerciseUnits,
      distanceUnits: options.accountUnits,
      locale: options.locale,
      weightUnit: options.exerciseWeightUnit,
      repsLabel: options.repsLabel,
    }
  );
}

export function formatMonthRecord(
  record: ExerciseRecord,
  options: MonthRecordOptions
): MonthRecordValues {
  const { exerciseUnits, accountUnits, locale, exerciseWeightUnit, accountWeightUnit } = options;
  const next = record.newRecord;
  const previous = record.previousBest;
  const weightValue = (value: number) =>
    formatTrackingWeightSigned(
      record.trackingType,
      value,
      exerciseUnits,
      locale,
      exerciseWeightUnit
    );
  const repsValue = (value: number) =>
    `${formatAppInteger(locale, value, { useGrouping: false })} ${options.repsLabel}`;
  const volumeValue = (value: number) =>
    `${formatDisplayVolumeKg(locale, accountUnits, value)} ${accountWeightUnit}`;

  switch (record.type) {
    case 'weight':
    case 'least_help':
      return {
        newValue: weightValue(next.weight),
        previousValue: weightValue(previous.weight),
      };
    case 'reps':
      return {
        newValue: repsValue(next.reps),
        previousValue: repsValue(previous.reps),
      };
    case 'duration':
      return {
        newValue: formatTrackingDurationClock(next.durationS ?? 0),
        previousValue: formatTrackingDurationClock(previous.durationS ?? 0),
      };
    case 'distance':
      return {
        newValue: formatTrackingDistance(
          record.trackingType,
          next.distanceM ?? 0,
          accountUnits,
          locale
        ),
        previousValue: formatTrackingDistance(
          record.trackingType,
          previous.distanceM ?? 0,
          accountUnits,
          locale
        ),
      };
    case 'volume':
      return {
        newValue: volumeValue(next.volume),
        previousValue: volumeValue(previous.volume),
      };
    case 'one_rep_max':
      return {
        newValue: previousRecordSummary(record, options, next),
        previousValue: previousRecordSummary(record, options, previous),
      };
  }
}
