import { RestDayService } from '@/database/services/RestDayService';
import { type TableQueryResult, useTableQuery } from '@/hooks/useTableQuery';
import { calendarDateFromRecordDay } from '@/utils/calendarDate';

const NO_REST_DAYS: number[] = [];
const REST_DAY_TABLES = ['rest_days'];

export function useRestDays(enabled = true): TableQueryResult<number[]> {
  return useTableQuery({
    tables: REST_DAY_TABLES,
    load: async () =>
      (await RestDayService.list()).map((row) =>
        calendarDateFromRecordDay(row.date, row.timezone).getTime()
      ),
    empty: NO_REST_DAYS,
    scope: 'useRestDays',
    enabled,
  });
}
