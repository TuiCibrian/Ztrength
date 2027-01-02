import type { ColumnSchema, TableSchemaSpec } from '@nozbe/watermelondb/Schema';

export const HEALTH_READING_KINDS = ['blood_pressure', 'glucose', 'resting_pulse'] as const;
export type HealthReadingKind = (typeof HEALTH_READING_KINDS)[number];

export const HEALTH_READING_SOURCES = ['manual', 'health'] as const;
export type HealthReadingSource = (typeof HEALTH_READING_SOURCES)[number];

export const routineFoldersTable: TableSchemaSpec = {
  name: 'routine_folders',
  columns: [
    { name: 'name', type: 'string' },
    { name: 'order_index', type: 'number' },
    { name: 'created_at', type: 'number' },
    { name: 'updated_at', type: 'number' },
    { name: 'deleted_at', type: 'number', isOptional: true },
  ],
};

export const workoutTemplateFolderColumns: ColumnSchema[] = [
  { name: 'folder_id', type: 'string', isOptional: true, isIndexed: true },
  { name: 'folder_order', type: 'number', isOptional: true },
];

export const restDaysTable: TableSchemaSpec = {
  name: 'rest_days',
  columns: [
    { name: 'date', type: 'number', isIndexed: true },
    { name: 'timezone', type: 'string' },
    { name: 'created_at', type: 'number' },
    { name: 'updated_at', type: 'number' },
    { name: 'deleted_at', type: 'number', isOptional: true },
  ],
};

export const healthReadingsTable: TableSchemaSpec = {
  name: 'health_readings',
  columns: [
    { name: 'kind', type: 'string', isIndexed: true },
    { name: 'measured_at', type: 'number', isIndexed: true },
    { name: 'timezone', type: 'string' },
    { name: 'source', type: 'string' },
    { name: 'source_record_id', type: 'string', isOptional: true, isIndexed: true },
    { name: 'systolic', type: 'string', isOptional: true },
    { name: 'diastolic', type: 'string', isOptional: true },
    { name: 'value', type: 'string', isOptional: true },
    { name: 'context', type: 'string', isOptional: true },
    { name: 'note', type: 'string', isOptional: true },
    { name: 'created_at', type: 'number' },
    { name: 'updated_at', type: 'number' },
    { name: 'deleted_at', type: 'number', isOptional: true },
  ],
};

export const exerciseUserSettingsCountBothColumns: ColumnSchema[] = [
  { name: 'count_both', type: 'boolean', isOptional: true },
];

export const v13Tables: TableSchemaSpec[] = [
  routineFoldersTable,
  restDaysTable,
  healthReadingsTable,
];
