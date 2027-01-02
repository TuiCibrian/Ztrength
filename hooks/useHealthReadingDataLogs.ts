import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { HealthReadingPlainFields } from '@/database/healthReadingCrypto';
import type HealthReading from '@/database/models/HealthReading';
import { HealthReadingService } from '@/database/services/HealthReadingService';
import type { HealthReadingKind } from '@/database/v13Schema';
import { calendarDateFromRecordDay } from '@/utils/calendarDate';

import { BATCH_SIZE } from './paginationConstants';
import {
  type DataLogDayGroup,
  type DataLogEntry,
  usePaginatedDataLog,
  type UsePaginatedDataLogResult,
} from './usePaginatedDataLog';
import { useTheme } from './useTheme';

export type HealthReadingDataSource = {
  row: HealthReading;
  plain: HealthReadingPlainFields;
};

export type HealthReadingDataDisplayItem = {
  id: string;
  name: string;
  icon: string;
  iconColor: string;
  iconBgColor: string;
  kind: HealthReadingKind;
  systolic?: number;
  diastolic?: number;
  value?: number;
  context?: string;
  note?: string;
};

export type HealthReadingDataDayGroup = DataLogDayGroup<HealthReadingDataDisplayItem>;

type HealthReadingDataContext = {
  t: (key: string) => string;
  iconColors: Record<HealthReadingKind, { iconColor: string; iconBgColor: string }>;
};

function presentReading(
  { row, plain }: HealthReadingDataSource,
  { t, iconColors }: HealthReadingDataContext
): HealthReadingDataDisplayItem {
  const colors = iconColors[row.kind];
  return {
    id: row.id,
    name: t(`bodyMetrics.manageHealthReadingData.kinds.${row.kind}`),
    icon: row.kind === 'glucose' ? 'water-drop' : 'favorite',
    iconColor: colors.iconColor,
    iconBgColor: colors.iconBgColor,
    kind: row.kind,
    systolic: row.kind === 'blood_pressure' ? plain.systolic : undefined,
    diastolic: row.kind === 'blood_pressure' ? plain.diastolic : undefined,
    value: row.kind === 'blood_pressure' ? undefined : plain.value,
    context: plain.context,
    note: plain.note,
  };
}

async function readReading(row: HealthReading): Promise<DataLogEntry<HealthReadingDataSource>> {
  return {
    source: { row, plain: await row.getDecrypted() },
    dateTimestamp: calendarDateFromRecordDay(row.measuredAt, row.timezone).getTime(),
  };
}

function fetchPage({ limit, offset }: { limit: number; offset: number }) {
  return HealthReadingService.getPaginated(limit, offset);
}

export interface UseHealthReadingDataLogsParams {
  visible?: boolean;
  batchSize?: number;
  searchQuery?: string;
}

export type UseHealthReadingDataLogsResult =
  UsePaginatedDataLogResult<HealthReadingDataDisplayItem>;

const EMPTY_QUERY = {};

export function useHealthReadingDataLogs({
  visible = true,
  batchSize = BATCH_SIZE,
  searchQuery = '',
}: UseHealthReadingDataLogsParams = {}): UseHealthReadingDataLogsResult {
  const theme = useTheme();
  const { t } = useTranslation();
  const context = useMemo<HealthReadingDataContext>(
    () => ({
      t,
      iconColors: {
        blood_pressure: {
          iconColor: theme.colors.status.error,
          iconBgColor: theme.colors.status.error10,
        },
        glucose: {
          iconColor: theme.colors.status.info,
          iconBgColor: theme.colors.status.info10,
        },
        resting_pulse: {
          iconColor: theme.colors.status.error,
          iconBgColor: theme.colors.status.error10,
        },
      },
    }),
    [t, theme]
  );

  return usePaginatedDataLog({
    visible,
    batchSize,
    query: EMPTY_QUERY,
    searchQuery,
    searchMode: 'client',
    context,
    fetchPage,
    read: readReading,
    present: presentReading,
  });
}
