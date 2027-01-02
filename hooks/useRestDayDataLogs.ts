import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type RestDay from '@/database/models/RestDay';
import { RestDayService } from '@/database/services/RestDayService';
import { calendarDateFromRecordDay, formatLocalCalendarDayNumericIntl } from '@/utils/calendarDate';

import { BATCH_SIZE } from './paginationConstants';
import {
  type DataLogDayGroup,
  type DataLogEntry,
  usePaginatedDataLog,
  type UsePaginatedDataLogResult,
} from './usePaginatedDataLog';
import { useTheme } from './useTheme';

export type RestDayDataDisplayItem = {
  id: string;
  name: string;
  icon: string;
  iconColor: string;
  iconBgColor: string;
  dayLabel: string;
};

export type RestDayDataDayGroup = DataLogDayGroup<RestDayDataDisplayItem>;

type RestDayDataContext = { locale: string; iconColor: string; iconBgColor: string };

function presentRestDay(
  day: RestDay,
  { locale, iconColor, iconBgColor }: RestDayDataContext
): RestDayDataDisplayItem {
  const calendarDate = calendarDateFromRecordDay(day.date, day.timezone);
  const dayLabel = formatLocalCalendarDayNumericIntl(calendarDate, locale);
  return {
    id: day.id,
    name: dayLabel,
    icon: 'event-busy',
    iconColor,
    iconBgColor,
    dayLabel,
  };
}

function readRestDay(day: RestDay): DataLogEntry<RestDay> {
  return {
    source: day,
    dateTimestamp: calendarDateFromRecordDay(day.date, day.timezone).getTime(),
  };
}

function fetchPage({ limit, offset }: { limit: number; offset: number }) {
  return RestDayService.getPaginated(limit, offset);
}

export interface UseRestDayDataLogsParams {
  visible?: boolean;
  batchSize?: number;
  searchQuery?: string;
}

export type UseRestDayDataLogsResult = UsePaginatedDataLogResult<RestDayDataDisplayItem>;

const EMPTY_QUERY = {};

export function useRestDayDataLogs({
  visible = true,
  batchSize = BATCH_SIZE,
  searchQuery = '',
}: UseRestDayDataLogsParams = {}): UseRestDayDataLogsResult {
  const theme = useTheme();
  const { i18n } = useTranslation();
  const context = useMemo<RestDayDataContext>(
    () => ({
      locale: i18n.resolvedLanguage ?? i18n.language,
      iconColor: theme.colors.status.info,
      iconBgColor: theme.colors.status.info10,
    }),
    [i18n.resolvedLanguage, i18n.language, theme]
  );

  return usePaginatedDataLog({
    visible,
    batchSize,
    query: EMPTY_QUERY,
    searchQuery,
    searchMode: 'client',
    context,
    fetchPage,
    read: readRestDay,
    present: presentRestDay,
  });
}
