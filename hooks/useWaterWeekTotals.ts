import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { WaterService } from '@/database/services/WaterService';
import { formatLocalCalendarDayIso, localCalendarDayFromParam } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { weekDaysFromMonday, weekElapsedDays } from '@/utils/water/week';
import { weeklyAverageMl } from '@/utils/water/weeklyAverage';

import { subscribeToWaterDataChanges } from './waterObservers';

export function useWaterWeekTotals(date: Date) {
  const dayKey = formatLocalCalendarDayIso(date);
  const selectedDay = useMemo(() => localCalendarDayFromParam(dayKey), [dayKey]);
  const days = useMemo(() => weekDaysFromMonday(selectedDay), [selectedDay]);
  const elapsedDays = weekElapsedDays(selectedDay);
  const [state, setState] = useState<{ dayKey: string; totals: number[] } | null>(null);
  const requestRef = useRef(0);

  const reload = useCallback(async () => {
    const request = ++requestRef.current;
    try {
      const totals = await Promise.all(
        days.map((day, index) =>
          index < elapsedDays ? WaterService.getTotalForDayMl(day) : Promise.resolve(0)
        )
      );
      if (request !== requestRef.current) {
        return;
      }

      setState({ dayKey, totals });
    } catch (error) {
      handleError(error, 'useWaterWeekTotals', { showSnackbar: false });
      if (request !== requestRef.current) {
        return;
      }

      setState({ dayKey, totals: days.map(() => 0) });
    }
  }, [dayKey, days, elapsedDays]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  useEffect(
    () =>
      subscribeToWaterDataChanges(() => {
        void reload();
      }),
    [reload]
  );

  const totals = state?.dayKey === dayKey ? state.totals : days.map(() => 0);
  const averageMl = weeklyAverageMl(totals.slice(0, elapsedDays));

  return {
    days,
    totals,
    elapsedDays,
    averageMl,
    isLoading: state?.dayKey !== dayKey,
    reload,
  };
}
