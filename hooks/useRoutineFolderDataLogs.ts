import { useMemo } from 'react';

import type RoutineFolder from '@/database/models/RoutineFolder';
import { RoutineFolderService } from '@/database/services/RoutineFolderService';
import { localDayStartFromUtcMs } from '@/utils/calendarDate';

import { BATCH_SIZE } from './paginationConstants';
import {
  type DataLogDayGroup,
  type DataLogEntry,
  usePaginatedDataLog,
  type UsePaginatedDataLogResult,
} from './usePaginatedDataLog';
import { useTheme } from './useTheme';

export type RoutineFolderDataDisplayItem = {
  id: string;
  name: string;
  icon: string;
  iconColor: string;
  iconBgColor: string;
  orderIndex: number;
};

export type RoutineFolderDataDayGroup = DataLogDayGroup<RoutineFolderDataDisplayItem>;

type RoutineFolderDataContext = { iconColor: string; iconBgColor: string };

function presentFolder(
  folder: RoutineFolder,
  { iconColor, iconBgColor }: RoutineFolderDataContext
): RoutineFolderDataDisplayItem {
  return {
    id: folder.id,
    name: folder.name,
    icon: 'folder',
    iconColor,
    iconBgColor,
    orderIndex: folder.orderIndex,
  };
}

function readFolder(folder: RoutineFolder): DataLogEntry<RoutineFolder> {
  return {
    source: folder,
    dateTimestamp: localDayStartFromUtcMs(folder.createdAt),
  };
}

function fetchPage({ limit, offset }: { limit: number; offset: number }) {
  return RoutineFolderService.getPaginated(limit, offset);
}

export interface UseRoutineFolderDataLogsParams {
  visible?: boolean;
  batchSize?: number;
  searchQuery?: string;
}

export type UseRoutineFolderDataLogsResult =
  UsePaginatedDataLogResult<RoutineFolderDataDisplayItem>;

const EMPTY_QUERY = {};

export function useRoutineFolderDataLogs({
  visible = true,
  batchSize = BATCH_SIZE,
  searchQuery = '',
}: UseRoutineFolderDataLogsParams = {}): UseRoutineFolderDataLogsResult {
  const theme = useTheme();
  const context = useMemo<RoutineFolderDataContext>(
    () => ({
      iconColor: theme.colors.accent.primary,
      iconBgColor: theme.colors.accent.primary10,
    }),
    [theme]
  );

  return usePaginatedDataLog({
    visible,
    batchSize,
    query: EMPTY_QUERY,
    searchQuery,
    searchMode: 'client',
    context,
    fetchPage,
    read: readFolder,
    present: presentFolder,
  });
}
