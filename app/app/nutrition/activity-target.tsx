import { useLocalSearchParams } from 'expo-router';

import { ActivityTargetScreen } from '@/components/nutrition/ActivityTargetScreen';
import { useLocalToday } from '@/hooks/useLocalToday';
import { localCalendarDayFromParam, localCalendarDayRelation } from '@/utils/calendarDate';

export default function ActivityTargetRoute() {
  const { date: dateParam } = useLocalSearchParams<{ date?: string }>();
  const date = localCalendarDayFromParam(dateParam);
  const today = useLocalToday();
  const isToday = localCalendarDayRelation(date, new Date(today)) === 'today';

  return <ActivityTargetScreen date={date} isToday={isToday} />;
}
