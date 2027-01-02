import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { type TableQueryResult, useTableQuery } from '@/hooks/useTableQuery';
import type { ConsistencyGoalPeriod } from '@/utils/trainingProfile';

const NO_GOALS: ConsistencyGoalPeriod[] = [];
const GOAL_TABLES = ['exercise_goals'];

export function useConsistencyGoalHistory(
  enabled = true
): TableQueryResult<ConsistencyGoalPeriod[]> {
  return useTableQuery({
    tables: GOAL_TABLES,
    load: () => ExerciseGoalService.getConsistencyGoals(),
    empty: NO_GOALS,
    scope: 'useConsistencyGoalHistory',
    enabled,
  });
}
