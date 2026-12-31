import { addColumns, createTable } from '@nozbe/watermelondb/Schema/migrations';

import { progressPhotoTable } from '@/database/progressPhotoSchema';

export default {
  toVersion: 51,
  steps: [
    addColumns({
      table: 'users',
      columns: [{ name: 'avatar_photo', type: 'string', isOptional: true }],
    }),
    createTable(progressPhotoTable),
  ],
};
