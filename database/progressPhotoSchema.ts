import type { TableSchemaSpec } from '@nozbe/watermelondb/Schema';

export const progressPhotoTable: TableSchemaSpec = {
  name: 'progress_photos',
  columns: [
    { name: 'date', type: 'number', isIndexed: true },
    { name: 'timezone', type: 'string', isOptional: true },
    { name: 'photo', type: 'string' },
    { name: 'created_at', type: 'number' },
    { name: 'updated_at', type: 'number' },
    { name: 'deleted_at', type: 'number', isOptional: true },
  ],
};
