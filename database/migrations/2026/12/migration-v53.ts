import { addColumns, createTable } from '@nozbe/watermelondb/Schema/migrations';

import {
  customActivitiesTable,
  healthActivityDecisionsTable,
  waterContainersTable,
  waterLogsTable,
} from '@/database/waterActivitySchema';

export default {
  toVersion: 53,
  steps: [
    addColumns({
      table: 'workout_logs',
      columns: [
        { name: 'effort', type: 'string', isOptional: true },
        { name: 'calories_source', type: 'string', isOptional: true },
        { name: 'calories_estimate_weight_kg', type: 'number', isOptional: true },
      ],
    }),
    createTable(waterContainersTable),
    createTable(waterLogsTable),
    createTable(customActivitiesTable),
    createTable(healthActivityDecisionsTable),
  ],
};
