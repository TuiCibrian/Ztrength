import { useMemo } from 'react';

import type CustomActivity from '@/database/models/CustomActivity';
import { CustomActivityService } from '@/database/services/CustomActivityService';
import type { ActivityEffort } from '@/utils/activityEnergy';
import { localDayStartFromUtcMs } from '@/utils/calendarDate';

import { BATCH_SIZE } from './paginationConstants';
import {
  type DataLogDayGroup,
  type DataLogEntry,
  usePaginatedDataLog,
  type UsePaginatedDataLogResult,
} from './usePaginatedDataLog';
import { useTheme } from './useTheme';

export type CustomActivityDataDisplayItem = {
  id: string;
  name: string;
  icon: string;
  iconColor: string;
  iconBgColor: string;
  drawing: string;
  intensity: ActivityEffort;
};

export type CustomActivityDataDayGroup = DataLogDayGroup<CustomActivityDataDisplayItem>;

const ICON_BY_DRAWING: Record<string, string> = {
  walk: 'directions-walk',
  run: 'directions-run',
  cycling: 'directions-bike',
  swimming: 'pool',
  football: 'sports-soccer',
  padel: 'sports-tennis',
  tennis: 'sports-tennis',
  hiking: 'hiking',
  basketball: 'sports-basketball',
  volleyball: 'sports-volleyball',
  badminton: 'sports-tennis',
  table_tennis: 'sports-tennis',
  rowing: 'rowing',
  elliptical: 'fitness-center',
  dancing: 'music-note',
  yoga: 'self-improvement',
  pilates: 'self-improvement',
  climbing: 'terrain',
  martial_arts: 'sports-martial-arts',
  boxing: 'sports-mma',
  skiing: 'downhill-skiing',
  snowboarding: 'snowboarding',
  skating: 'ice-skating',
  golf: 'golf-course',
  handball: 'sports-handball',
};

type CustomActivityDataContext = { iconColor: string; iconBgColor: string };

function presentActivity(
  activity: CustomActivity,
  { iconColor, iconBgColor }: CustomActivityDataContext
): CustomActivityDataDisplayItem {
  return {
    id: activity.id,
    name: activity.name,
    icon: ICON_BY_DRAWING[activity.drawing] ?? 'directions-run',
    iconColor,
    iconBgColor,
    drawing: activity.drawing,
    intensity: activity.intensity,
  };
}

function readActivity(activity: CustomActivity): DataLogEntry<CustomActivity> {
  return {
    source: activity,
    dateTimestamp: localDayStartFromUtcMs(activity.createdAt),
  };
}

function fetchPage({ limit, offset }: { limit: number; offset: number }) {
  return CustomActivityService.getPaginated(limit, offset);
}

export interface UseCustomActivityDataLogsParams {
  visible?: boolean;
  batchSize?: number;
  searchQuery?: string;
}

export type UseCustomActivityDataLogsResult =
  UsePaginatedDataLogResult<CustomActivityDataDisplayItem>;

const EMPTY_QUERY = {};

export function useCustomActivityDataLogs({
  visible = true,
  batchSize = BATCH_SIZE,
  searchQuery = '',
}: UseCustomActivityDataLogsParams = {}): UseCustomActivityDataLogsResult {
  const theme = useTheme();
  const context = useMemo<CustomActivityDataContext>(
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
    read: readActivity,
    present: presentActivity,
  });
}
