import type { TableSchemaSpec } from '@nozbe/watermelondb/Schema';

export const waterContainersTable: TableSchemaSpec = {
  name: 'water_containers',
  columns: [
    { name: 'name', type: 'string', isOptional: true },
    { name: 'drawing', type: 'string' },
    { name: 'amount_ml', type: 'number' },
    { name: 'order_index', type: 'number' },
    { name: 'created_at', type: 'number' },
    { name: 'updated_at', type: 'number' },
    { name: 'deleted_at', type: 'number', isOptional: true },
  ],
};

export const waterLogsTable: TableSchemaSpec = {
  name: 'water_logs',
  columns: [
    { name: 'amount_ml', type: 'number' },
    { name: 'logged_at', type: 'number', isIndexed: true },
    { name: 'timezone', type: 'string' },
    { name: 'container_name', type: 'string', isOptional: true },
    { name: 'container_drawing', type: 'string', isOptional: true },
    { name: 'created_at', type: 'number' },
    { name: 'updated_at', type: 'number' },
    { name: 'deleted_at', type: 'number', isOptional: true },
  ],
};

export const customActivitiesTable: TableSchemaSpec = {
  name: 'custom_activities',
  columns: [
    { name: 'name', type: 'string' },
    { name: 'drawing', type: 'string' },
    { name: 'intensity', type: 'string' },
    { name: 'created_at', type: 'number' },
    { name: 'updated_at', type: 'number' },
    { name: 'deleted_at', type: 'number', isOptional: true },
  ],
};

export const healthActivityDecisionsTable: TableSchemaSpec = {
  name: 'health_activity_decisions',
  columns: [
    { name: 'source_record_id', type: 'string', isIndexed: true },
    { name: 'decision', type: 'string' },
    { name: 'workout_id', type: 'string', isOptional: true, isIndexed: true },
    { name: 'created_at', type: 'number' },
    { name: 'updated_at', type: 'number' },
    { name: 'deleted_at', type: 'number', isOptional: true },
  ],
};

export const waterActivityTables: TableSchemaSpec[] = [
  waterContainersTable,
  waterLogsTable,
  customActivitiesTable,
  healthActivityDecisionsTable,
];
