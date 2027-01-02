import { addColumns, createTable } from '@nozbe/watermelondb/Schema/migrations';

import { fastsTable, mealStepsTable, recipeMealMetaColumns } from '@/database/fastingRecipeSchema';

export default {
  toVersion: 54,
  steps: [
    addColumns({
      table: 'meals',
      columns: recipeMealMetaColumns,
    }),
    createTable(mealStepsTable),
    createTable(fastsTable),
  ],
};
