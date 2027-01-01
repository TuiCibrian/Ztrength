import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import WorkoutLog from '@/database/models/WorkoutLog';
import { TrainingStatsRepository } from '@/database/repositories/TrainingStatsRepository';
import { WorkoutService } from '@/database/services/WorkoutService';
import { localDayStartFromUtcMs } from '@/utils/calendarDate';
import {
  type DataLogFilterState,
  EMPTY_FILTERS,
  selectedDateRange,
  workoutHistoryListFilters,
} from '@/utils/dataLogFilters';

import { BATCH_SIZE } from './paginationConstants';
import {
  type DataLogDayGroup,
  type DataLogPageRequest,
  usePaginatedDataLog,
  type UsePaginatedDataLogResult,
} from './usePaginatedDataLog';
import { useTheme } from './useTheme';

export type WorkoutLogDataDisplayItem = {
  id: string;
  name: string;
  icon: string;
  iconColor: string;
  iconBgColor: string;
  isCompleted: boolean;
  totalVolume?: number;
};

export type WorkoutLogDataDayGroup = DataLogDayGroup<WorkoutLogDataDisplayItem>;

type IconColors = { color: string; bg: string };
type WorkoutLogDataContext = { t: TFunction; iconColors: IconColors };
type WorkoutLogDataRow = { log: WorkoutLog; totalVolume: number | undefined };

function present(
  { log, totalVolume }: WorkoutLogDataRow,
  { t, iconColors }: WorkoutLogDataContext
): WorkoutLogDataDisplayItem {
  return {
    id: log.id,
    name: log.workoutName || t('workoutLog.manageWorkoutLogData.unknownWorkout'),
    icon: 'fitness-center',
    iconColor: iconColors.color,
    iconBgColor: iconColors.bg,
    isCompleted: !!log.completedAt,
    totalVolume,
  };
}

function read(row: WorkoutLogDataRow) {
  return { source: row, dateTimestamp: localDayStartFromUtcMs(row.log.startedAt) };
}

async function fetchPage({
  limit,
  offset,
  query,
  search,
}: DataLogPageRequest<DataLogFilterState>): Promise<WorkoutLogDataRow[]> {
  const range = selectedDateRange(query);
  const logs = await WorkoutService.getWorkoutHistory(
    range && { startDate: range.startDate, endDate: range.endDate },
    limit,
    offset,
    { ...workoutHistoryListFilters(query), searchTerm: search }
  );
  if (logs.length === 0) {
    return [];
  }

  const volumes = await TrainingStatsRepository.fetchShownVolumesForLogs(logs);
  return logs.map((log) => ({ log, totalVolume: volumes.get(log.id) ?? 0 }));
}

export interface UseWorkoutLogDataLogsParams {
  visible?: boolean;
  batchSize?: number;
  searchQuery?: string;
  filters?: DataLogFilterState;
}

export type UseWorkoutLogDataLogsResult = UsePaginatedDataLogResult<WorkoutLogDataDisplayItem>;

export function useWorkoutLogDataLogs({
  visible = true,
  batchSize = BATCH_SIZE,
  searchQuery = '',
  filters = EMPTY_FILTERS.workoutLog,
}: UseWorkoutLogDataLogsParams = {}): UseWorkoutLogDataLogsResult {
  const theme = useTheme();
  const { t } = useTranslation();
  const context = useMemo<WorkoutLogDataContext>(
    () => ({
      t,
      iconColors: { color: theme.colors.accent.primary, bg: theme.colors.accent.primary10 },
    }),
    [theme, t]
  );

  return usePaginatedDataLog({
    visible,
    batchSize,
    query: filters,
    searchQuery,
    searchMode: 'query',
    context,
    fetchPage,
    read,
    present,
  });
}
