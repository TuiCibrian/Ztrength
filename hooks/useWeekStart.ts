import { useSettings } from '@/hooks/useSettings';
import type { WeekStart } from '@/utils/trainingProfile';
import { resolveWeekStart } from '@/utils/weekStart';

export function useWeekStart(): WeekStart {
  const { weekStart, language } = useSettings();
  return resolveWeekStart(weekStart, language);
}
