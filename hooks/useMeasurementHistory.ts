import { Q } from '@nozbe/watermelondb';
import { useEffect, useState } from 'react';

import { database } from '@/database/database-instance';
import type UserMetric from '@/database/models/UserMetric';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { type MeasurementType, storedToMetric } from '@/utils/measurementForm';
import { type DayEntry, latestPerDay } from '@/utils/measurementSeries';

export type MeasurementDay = DayEntry<UserMetric>;

const NO_VALUES: ReadonlyMap<string, number> = new Map();

export function useMeasurementDays(type: MeasurementType): MeasurementDay[] | null {
  const [state, setState] = useState<{ type: MeasurementType; days: MeasurementDay[] } | null>(
    null
  );

  useEffect(() => {
    const subscription = database
      .get<UserMetric>('user_metrics')
      .query(
        Q.where('type', type),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('date', Q.desc),
        Q.sortBy('updated_at', Q.desc)
      )
      .observeWithColumns(['value', 'date', 'deleted_at', 'updated_at'])
      .subscribe({
        next: (records) => setState({ type, days: latestPerDay(records) }),
        error: () => setState({ type, days: [] }),
      });

    return () => subscription.unsubscribe();
  }, [type]);

  return state?.type === type ? state.days : null;
}

export function useMeasurementValues(
  type: MeasurementType,
  days: MeasurementDay[] | null
): ReadonlyMap<string, number> {
  const [cache] = useState(() => new Map<string, number>());

  const load = async (entries: MeasurementDay[]) => {
    const values = await Promise.all(
      entries.map(async ({ record, updatedAt }) => {
        const key = `${record.id}:${updatedAt}`;
        let value = cache.get(key);
        if (value === undefined) {
          const decrypted = await record.getDecrypted();
          value = storedToMetric(type, decrypted.value, decrypted.unit);
          cache.set(key, value);
        }

        return [record.id, value] as const;
      })
    );

    return new Map(values);
  };

  const { value, previous, isLoading } = useKeyedAsync(days, load, NO_VALUES, {
    scope: 'useMeasurementValues',
  });

  return isLoading ? previous : value;
}
