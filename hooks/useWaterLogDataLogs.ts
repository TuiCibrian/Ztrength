import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { Units } from '@/constants/settings';
import type WaterLog from '@/database/models/WaterLog';
import { WaterService } from '@/database/services/WaterService';
import { calendarDateFromRecordDay } from '@/utils/calendarDate';
import { formatWaterInUnits } from '@/utils/water/volume';

import { BATCH_SIZE } from './paginationConstants';
import {
  type DataLogDayGroup,
  type DataLogEntry,
  usePaginatedDataLog,
  type UsePaginatedDataLogResult,
} from './usePaginatedDataLog';
import { useSettings } from './useSettings';
import { useTheme } from './useTheme';

export type WaterLogDataDisplayItem = {
  id: string;
  name: string;
  icon: string;
  iconColor: string;
  iconBgColor: string;
  amountMl: number;
  volumeLabel: string;
};

export type WaterLogDataDayGroup = DataLogDayGroup<WaterLogDataDisplayItem>;

type WaterLogDataContext = {
  t: TFunction;
  units: Units;
  locale: string;
  iconColor: string;
  iconBgColor: string;
};

function containerLabel(log: WaterLog, { t }: WaterLogDataContext): string {
  if (log.containerName) {
    return log.containerName;
  }

  if (log.containerDrawing) {
    return t(`nutrition.water.containerNames.${log.containerDrawing}`);
  }

  return t('nutrition.water.otherAmount');
}

function presentLog(log: WaterLog, context: WaterLogDataContext): WaterLogDataDisplayItem {
  return {
    id: log.id,
    name: containerLabel(log, context),
    icon: 'water-drop',
    iconColor: context.iconColor,
    iconBgColor: context.iconBgColor,
    amountMl: log.amountMl,
    volumeLabel: formatWaterInUnits(context.locale, log.amountMl, context.units),
  };
}

async function readLog(log: WaterLog): Promise<DataLogEntry<WaterLog>> {
  return {
    source: log,
    dateTimestamp: calendarDateFromRecordDay(log.loggedAt, log.timezone).getTime(),
  };
}

function fetchPage({ limit, offset }: { limit: number; offset: number }) {
  return WaterService.getPaginated(limit, offset);
}

export interface UseWaterLogDataLogsParams {
  visible?: boolean;
  batchSize?: number;
  searchQuery?: string;
}

export type UseWaterLogDataLogsResult = UsePaginatedDataLogResult<WaterLogDataDisplayItem>;

const EMPTY_QUERY = {};

export function useWaterLogDataLogs({
  visible = true,
  batchSize = BATCH_SIZE,
  searchQuery = '',
}: UseWaterLogDataLogsParams = {}): UseWaterLogDataLogsResult {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { units } = useSettings();
  const context = useMemo<WaterLogDataContext>(
    () => ({
      t,
      units,
      locale: i18n.resolvedLanguage ?? i18n.language,
      iconColor: theme.colors.status.info,
      iconBgColor: theme.colors.status.info10,
    }),
    [t, i18n.resolvedLanguage, i18n.language, units, theme]
  );

  return usePaginatedDataLog({
    visible,
    batchSize,
    query: EMPTY_QUERY,
    searchQuery,
    searchMode: 'client',
    context,
    fetchPage,
    read: readLog,
    present: presentLog,
  });
}
