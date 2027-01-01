import { startOfMonth, subMonths } from 'date-fns';
import { useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { monthKeyOf, monthName } from '@/components/stats/monthReportDisplay';
import { Button } from '@/components/theme/Button';
import { IconButton } from '@/components/theme/IconButton';
import { SETTINGS } from '@/constants/settingDefinitions';
import { useAppLock } from '@/context/AppLockContext';
import { SettingsService } from '@/database/services/SettingsService';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useTrainingWorkoutInMonth } from '@/hooks/useTrainingProfile';
import { handleError } from '@/utils/handleError';
import { trainingRules } from '@/utils/rules/training';

export function MonthReportHomeCard() {
  const { t } = useTranslation();
  const router = useRouter();
  const locale = useDateFnsLocale();
  const today = useLocalToday();
  const { isLocked, pending } = useAppLock();
  const locked = pending || isLocked('workout');
  const dayOfMonth = new Date(today).getDate();
  const offered = dayOfMonth >= 1 && dayOfMonth <= trainingRules.monthReport.offerLastDay;
  const previousMonth = startOfMonth(subMonths(new Date(today), 1)).getTime();
  const previousMonthKey = monthKeyOf(previousMonth);
  const { data: hasWorkout, isLoading } = useTrainingWorkoutInMonth(
    previousMonth,
    !locked && offered
  );
  const {
    value: dismissedMonth,
    isLoading: isDismissedLoading,
    failed,
  } = useKeyedAsync<string, string>(
    !locked && offered ? previousMonthKey : null,
    () => SettingsService.get(SETTINGS.monthReportDismissedMonth),
    '',
    { scope: 'MonthReportHomeCard.dismissed' }
  );
  const [hidden, setHidden] = useKeyedState<boolean>(() => false, [previousMonthKey]);

  if (
    !offered ||
    locked ||
    isLoading ||
    isDismissedLoading ||
    failed ||
    hidden ||
    !hasWorkout ||
    dismissedMonth === previousMonthKey
  ) {
    return null;
  }

  const openReport = () => {
    router.push(`/app/workout/month-report?month=${previousMonthKey}`);
  };

  const dismiss = () => {
    setHidden(true);
    void SettingsService.set(SETTINGS.monthReportDismissedMonth, previousMonthKey).catch(
      (error: unknown) => {
        handleError(error, 'MonthReportHomeCard.dismiss');
      }
    );
  };

  return (
    <GenericCard variant="flat">
      <View className="gap-3 p-4" testID="month-report-home-card">
        <View className="gap-1 pr-8">
          <Text className="text-base font-semibold text-text-primary">
            {t('monthReport.homeCard.title', { month: monthName(previousMonth, locale) })}
          </Text>
          <Text className="text-sm text-text-secondary">{t('monthReport.homeCard.body')}</Text>
        </View>
        <Button
          label={t('monthReport.homeCard.open')}
          variant="secondary"
          size="md"
          width="full"
          onPress={openReport}
          testID="month-report-home-open"
        />
        <View className="absolute right-1 top-1">
          <IconButton
            icon={X}
            variant="ghost"
            size="sm"
            accessibilityLabel={t('monthReport.homeCard.dismiss')}
            onPress={dismiss}
            testID="month-report-home-dismiss"
          />
        </View>
      </View>
    </GenericCard>
  );
}
