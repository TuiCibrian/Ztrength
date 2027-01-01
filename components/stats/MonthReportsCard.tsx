import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { monthKeyOf, monthTitle, shortMonthTitle } from '@/components/stats/monthReportDisplay';
import { useTrainingStatsData } from '@/components/stats/useTrainingStatsData';
import { Button } from '@/components/theme/Button';
import { Chip } from '@/components/theme/Chip';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useTheme } from '@/hooks/useTheme';
import { monthsWithWorkouts } from '@/utils/trainingStats/monthReport';
import type { StatsWorkout } from '@/utils/trainingStats/types';

type MonthReportsCardViewProps = {
  workouts: readonly StatsWorkout[] | null;
  isLoading: boolean;
  failed: boolean;
  onRetry: () => void;
  onOpenMonth: (monthKey: string) => void;
};

export function MonthReportsCardView({
  workouts,
  isLoading,
  failed,
  onRetry,
  onOpenMonth,
}: MonthReportsCardViewProps) {
  const { t } = useTranslation();
  const locale = useDateFnsLocale();
  const theme = useTheme();
  const months = useMemo(() => (workouts === null ? [] : monthsWithWorkouts(workouts)), [workouts]);

  return (
    <GenericCard variant="flat">
      <View className="gap-3 p-4" testID="month-reports-card">
        <View className="gap-1">
          <Text className="text-base font-semibold text-text-primary">
            {t('monthReport.statistics.title')}
          </Text>
          <Text className="text-sm text-text-secondary">
            {t('monthReport.statistics.subtitle')}
          </Text>
        </View>
        {isLoading ? (
          <View className="flex-row items-center gap-2 py-2">
            <ActivityIndicator color={theme.colors.accent.primary} />
            <Text className="text-sm text-text-secondary">{t('common.loading')}</Text>
          </View>
        ) : null}
        {!isLoading && failed ? (
          <View className="gap-2 py-1">
            <Text className="text-sm text-text-secondary">
              {t('monthReport.statistics.loadFailed')}
            </Text>
            <View className="self-start">
              <Button
                label={t('common.tryAgain')}
                variant="secondary"
                size="sm"
                width="auto"
                onPress={onRetry}
                testID="month-reports-retry"
              />
            </View>
          </View>
        ) : null}
        {!isLoading && !failed && months.length === 0 ? (
          <Text className="text-sm text-text-secondary">{t('monthReport.statistics.empty')}</Text>
        ) : null}
        {!isLoading && !failed && months.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {months.map((month) => (
              <Chip
                key={month}
                label={shortMonthTitle(month, locale)}
                role="button"
                variant="outline"
                onPress={() => onOpenMonth(monthKeyOf(month))}
                accessibilityLabel={t('monthReport.statistics.openMonth', {
                  month: monthTitle(month, locale),
                })}
                testID={`month-reports-month-${monthKeyOf(month)}`}
              />
            ))}
          </ScrollView>
        ) : null}
      </View>
    </GenericCard>
  );
}

export type MonthReportsCardProps = {
  workouts?: readonly StatsWorkout[];
};

export function MonthReportsCard({ workouts: providedWorkouts }: MonthReportsCardProps = {}) {
  const router = useRouter();
  const { dataset, isLoading, failed, retry } = useTrainingStatsData(
    providedWorkouts === undefined
  );
  const workouts = providedWorkouts ?? dataset?.workouts ?? null;
  const openMonth = (monthKey: string) => {
    router.push(`/app/workout/month-report?month=${monthKey}`);
  };

  return (
    <MonthReportsCardView
      workouts={workouts}
      isLoading={isLoading}
      failed={failed}
      onRetry={retry}
      onOpenMonth={openMonth}
    />
  );
}
