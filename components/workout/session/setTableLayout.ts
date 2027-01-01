import type { TrackingField } from '@/utils/exerciseTracking';

export const SET_TABLE_COLUMNS = {
  set: 40,
  weight: 60,
  reps: 48,
  duration: 64,
  distance: 64,
  check: 44,
} as const;

export const COMPACT_SET_TABLE_WIDTH = 320;

export type SetTableColumn =
  'set' | 'previous' | 'spacer' | 'weight' | 'reps' | 'duration' | 'distance' | 'check';

const FIELD_COLUMN: Record<TrackingField, SetTableColumn> = {
  weight: 'weight',
  reps: 'reps',
  duration: 'duration',
  distance: 'distance',
};

export const DEFAULT_SET_TABLE_FIELDS: readonly TrackingField[] = ['weight', 'reps'];

export function fieldTableColumns(fields: readonly TrackingField[]): SetTableColumn[] {
  return fields.map((field) => FIELD_COLUMN[field]);
}

export function isCompactSetTable(width: number, fontScale: number): boolean {
  return width / fontScale < COMPACT_SET_TABLE_WIDTH;
}

export function entryLineColumns(
  compact: boolean,
  fields: readonly TrackingField[] = DEFAULT_SET_TABLE_FIELDS
): SetTableColumn[] {
  const columns = fieldTableColumns(fields);
  return compact
    ? ['set', 'spacer', ...columns, 'check']
    : ['set', 'previous', ...columns, 'check'];
}
