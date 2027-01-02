import { addColumns, createTable } from '@nozbe/watermelondb/Schema/migrations';

import {
  exerciseUserSettingsCountBothColumns,
  healthReadingsTable,
  restDaysTable,
  routineFoldersTable,
  workoutTemplateFolderColumns,
} from '@/database/v13Schema';

export default {
  toVersion: 55,
  steps: [
    addColumns({
      table: 'workout_templates',
      columns: workoutTemplateFolderColumns,
    }),
    addColumns({
      table: 'exercise_user_settings',
      columns: exerciseUserSettingsCountBothColumns,
    }),
    createTable(routineFoldersTable),
    createTable(restDaysTable),
    createTable(healthReadingsTable),
  ],
};
