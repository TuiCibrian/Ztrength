import { format } from 'date-fns';
import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { ScreenLayout } from '@/components/ScreenLayout';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { PastWorkoutFlow } from '@/components/workout/pastWorkout/PastWorkoutFlow';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { formatLocalCalendarDayIso, localCalendarDayFromParam } from '@/utils/calendarDate';

export default function PastWorkoutRoute() {
  const { t } = useTranslation();
  const locale = useDateFnsLocale();
  const params = useLocalSearchParams<{ date?: string }>();
  const day = useMemo(() => localCalendarDayFromParam(params.date), [params.date]);
  const dayIso = formatLocalCalendarDayIso(day);
  const title = format(day, 'PPPP', { locale }) || t('pastWorkout.addPastWorkout');

  return (
    <ScreenLayout>
      <ScreenHeader title={title} lockArea="workout" testID="past-workout-header" />
      <AreaLockGate area="workout">
        <PastWorkoutFlow key={dayIso} day={day} />
      </AreaLockGate>
    </ScreenLayout>
  );
}
