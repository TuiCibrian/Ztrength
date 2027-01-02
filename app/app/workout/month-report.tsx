import { addMonths, startOfMonth } from 'date-fns';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight, CircleAlert, Download, Share2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, Text, View } from 'react-native';

import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { ScreenLayout } from '@/components/ScreenLayout';
import { monthFromParam, monthKeyOf, monthTitle } from '@/components/stats/monthReportDisplay';
import { MonthReportView } from '@/components/stats/MonthReportView';
import { useTrainingStatsData } from '@/components/stats/useTrainingStatsData';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { IconButton } from '@/components/theme/IconButton';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { useAppLock } from '@/context/AppLockContext';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useWeekStart } from '@/hooks/useWeekStart';
import { monthReport } from '@/utils/trainingStats/monthReport';

export default function MonthReportScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const locale = useDateFnsLocale();
  const today = useLocalToday();
  const { units } = useSettings();
  const { isLocked, pending } = useAppLock();
  const { month: monthParam } = useLocalSearchParams<{ month?: string }>();
  const locked = pending || isLocked('workout');
  const month = monthFromParam(monthParam, today);
  const monthLabel = monthTitle(month, locale);
  const weekStartsOn = useWeekStart();
  const { dataset, isLoading, failed, retry } = useTrainingStatsData(!locked);
  const [shareOpen, setShareOpen] = useState(false);
  const report = useMemo(
    () =>
      dataset
        ? monthReport({
            workouts: dataset.workouts,
            month,
            today,
            weekStartsOn,
            context: {
              bodyWeightKg: dataset.bodyWeightKg,
              countBothExerciseIds: dataset.countBothExerciseIds,
            },
            consistencyGoals: dataset.consistencyGoals,
          })
        : null,
    [dataset, month, today, weekStartsOn]
  );
  const monthStart = startOfMonth(new Date(month)).getTime();
  const currentMonthStart = startOfMonth(new Date(today)).getTime();
  const canGoNext = monthStart < currentMonthStart;
  const canShare = !locked && report !== null && report.totals.workouts > 0;

  const changeMonth = (delta: -1 | 1) => {
    router.setParams({ month: monthKeyOf(addMonths(new Date(month), delta).getTime()) });
  };

  const goToCurrentMonth = () => {
    router.setParams({ month: monthKeyOf(currentMonthStart) });
  };

  return (
    <ScreenLayout>
      <ScreenHeader
        title={monthLabel}
        lockArea="workout"
        center={
          <View className="flex-row items-center justify-center gap-1">
            <IconButton
              icon={ChevronLeft}
              variant="ghost"
              size="sm"
              accessibilityLabel={t('monthReport.previousMonth')}
              onPress={() => changeMonth(-1)}
              testID="month-report-prev"
            />
            <Text
              className="min-w-0 shrink text-center text-lg font-semibold text-text-primary"
              numberOfLines={1}
            >
              {monthLabel}
            </Text>
            <IconButton
              icon={ChevronRight}
              variant="ghost"
              size="sm"
              accessibilityLabel={t('monthReport.nextMonth')}
              onPress={() => changeMonth(1)}
              disabled={!canGoNext}
              testID="month-report-next"
            />
          </View>
        }
        actions={
          canShare ? (
            <IconButton
              icon={Platform.OS === 'web' ? Download : Share2}
              variant="header"
              accessibilityLabel={
                Platform.OS === 'web' ? t('common.a11y.downloadImage') : t('common.a11y.shareImage')
              }
              onPress={() => setShareOpen(true)}
              testID="month-report-share"
            />
          ) : null
        }
      />
      <AreaLockGate area="workout">
        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color={theme.colors.accent.primary} />
          </View>
        ) : null}
        {failed ? (
          <View className="p-4">
            <ErrorStateCard
              icon={CircleAlert}
              title={t('monthReport.title')}
              description={t('monthReport.loadFailed')}
              onButtonPress={retry}
            />
          </View>
        ) : null}
        {!failed && dataset && report ? (
          <MonthReportView
            workouts={dataset.workouts}
            month={month}
            monthLabel={monthLabel}
            today={today}
            weekStartsOn={weekStartsOn}
            locale={locale}
            units={units}
            report={report}
            onGoToCurrentMonth={goToCurrentMonth}
            shareOpen={shareOpen}
            onCloseShare={() => setShareOpen(false)}
          />
        ) : null}
      </AreaLockGate>
    </ScreenLayout>
  );
}
