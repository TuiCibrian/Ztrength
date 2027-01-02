import type { ColumnSchema, TableSchemaSpec } from '@nozbe/watermelondb/Schema';

export const recipeMealMetaColumns: ColumnSchema[] = [
  { name: 'total_minutes', type: 'number', isOptional: true },
  { name: 'difficulty', type: 'string', isOptional: true },
];

export const mealStepsTable: TableSchemaSpec = {
  name: 'meal_steps',
  columns: [
    { name: 'meal_id', type: 'string', isIndexed: true },
    { name: 'step_order', type: 'number' },
    { name: 'text', type: 'string' },
    { name: 'timer_seconds', type: 'number', isOptional: true },
    { name: 'created_at', type: 'number' },
    { name: 'updated_at', type: 'number' },
    { name: 'deleted_at', type: 'number', isOptional: true },
  ],
};

export const fastsTable: TableSchemaSpec = {
  name: 'fasts',
  columns: [
    { name: 'plan_id', type: 'string' },
    { name: 'target_minutes', type: 'number' },
    { name: 'started_at', type: 'number', isIndexed: true },
    { name: 'ended_at', type: 'number', isOptional: true },
    { name: 'timezone', type: 'string' },
    { name: 'created_at', type: 'number' },
    { name: 'updated_at', type: 'number' },
    { name: 'deleted_at', type: 'number', isOptional: true },
  ],
};
