import { useRouter } from 'expo-router';
import { ChartColumn, Dumbbell, Share2, TriangleAlert } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import ViewExerciseModal from '@/components/modals/ViewExerciseModal';
import { MainExercisesCard } from '@/components/stats/MainExercisesCard';
import { MonthReportsCard } from '@/components/stats/MonthReportsCard';
import type { MuscleRadarDatum } from '@/components/stats/MuscleRadar';
import { MuscleSplitCard } from '@/components/stats/MuscleSplitCard';
import { MUSCLE_GROUP_LABEL_KEYS, STATS_PERIOD_LABEL_KEYS } from '@/components/stats/statsCopy';
import { StatsShareSheet } from '@/components/stats/StatsShareSheet';
import { StatsTotalsCard } from '@/components/stats/StatsTotalsCard';
import { useTrainingStats } from '@/components/stats/useTrainingStats';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { IconButton } from '@/components/theme/IconButton';
import { ListRow } from '@/components/theme/ListRow';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { useAppLock } from '@/context/AppLockContext';
import type { TrainingStatsDataset } from '@/database/repositories/TrainingStatsRepository';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { isStrengthWorkout } from '@/utils/trainingStats/day';
import { mainExercisesInPeriod } from '@/utils/trainingStats/mainExercises';
import { MUSCLE_GROUPS, muscleGroupStats } from '@/utils/trainingStats/muscles';
import { STATS_PERIODS, type StatsPeriod } from '@/utils/trainingStats/periods';
import { comparePeriodTotals } from '@/utils/trainingStats/totals';

const MAIN_EXERCISES_SHOWN = 5;

type StatisticsBodyProps = {
  dataset: TrainingStatsDataset;
  isLoading: boolean;
  failed: boolean;
  onRetry: () => void;
  shareOpen: boolean;
  onCloseShare: () => void;
};

function StatisticsBody({
  dataset,
  isLoading,
  failed,
  onRetry,
  shareOpen,
  onCloseShare,
}: StatisticsBodyProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const today = useLocalToday();
  const { units } = useSettings();
  const { width } = useWindowDimensions();
  const [period, setPeriod] = useState<StatsPeriod>('30d');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null);
  const workouts = dataset.workouts;
  const hasStrengthWorkouts = workouts.some(isStrengthWorkout);
  const context = useMemo(
    () => ({
      bodyWeightKg: dataset.bodyWeightKg,
      countBothExerciseIds: dataset.countBothExerciseIds,
    }),
    [dataset.bodyWeightKg, dataset.countBothExerciseIds]
  );
  const comparison = useMemo(
    () => comparePeriodTotals({ workouts, period, today, context }),
    [workouts, period, today, context]
  );
  const muscleStats = useMemo(
    () => muscleGroupStats({ workouts, period, today }),
    [workouts, period, today]
  );
  const previousMuscleStats = useMemo(() => {
    if (!comparison.range.previous) {
      return null;
    }

    return muscleGroupStats({
      workouts,
      period,
      today: comparison.range.previous.endExclusive - 1,
    });
  }, [workouts, period, comparison.range.previous]);
  const mainExercises = useMemo(
    () => mainExercisesInPeriod({ workouts, period, today }),
    [workouts, period, today]
  );
  const radarData = useMemo<MuscleRadarDatum[]>(
    () =>
      MUSCLE_GROUPS.map((group) => {
        const previous = previousMuscleStats?.weeklyAverage[group];
        return {
          key: group,
          label: t(MUSCLE_GROUP_LABEL_KEYS[group]),
          value: muscleStats.weeklyAverage[group],
          ...(previous === undefined ? {} : { previous }),
        };
      }),
    [muscleStats, previousMuscleStats, t]
  );

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center" testID="stats-loading">
        <ActivityIndicator size="large" color={theme.colors.accent.primary} />
      </View>
    );
  }

  if (failed) {
    return (
      <View className="flex-1 px-4 pt-6" testID="stats-error">
        <ErrorStateCard
          icon={TriangleAlert}
          title={t('stats.error.title')}
          description={t('stats.error.description')}
          onButtonPress={onRetry}
        />
      </View>
    );
  }

  if (!hasStrengthWorkouts) {
    return (
      <View className="flex-1 px-4 pt-6" testID="stats-empty">
        <EmptyStateCard
          icon={Dumbbell}
          title={t('stats.empty.title')}
          description={t('stats.empty.description')}
          buttonLabel={t('stats.empty.button')}
          onButtonPress={() => router.navigate('/app/workout/workouts')}
        />
      </View>
    );
  }

  const periodOptions = STATS_PERIODS.map((option) => ({
    label: t(STATS_PERIOD_LABEL_KEYS[option]),
    value: option,
  }));
  const radarSize = Math.min(300, Math.max(220, width - 96));
  const openMuscleSets = () => {
    router.navigate(`/app/workout/muscle-sets?period=${period}` as never);
  };

  return (
    <>
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="gap-5 px-4 py-4 pb-24">
          <SegmentedControl
            options={periodOptions}
            value={period}
            onValueChange={(value) => setPeriod(value as StatsPeriod)}
            variant="pill"
            fullWidth
          />
          {comparison.totals.workouts === 0 ? (
            <Text className="text-sm text-text-secondary" testID="stats-empty-period">
              {t('stats.emptyPeriod')}
            </Text>
          ) : null}
          <StatsTotalsCard comparison={comparison} units={units} />
          <MuscleSplitCard
            data={radarData}
            period={period}
            hasPrevious={comparison.previous !== null}
            radarSize={radarSize}
            totalSets={muscleStats.totalSets}
            onPress={openMuscleSets}
          />
          <MainExercisesCard
            exercises={mainExercises.slice(0, MAIN_EXERCISES_SHOWN)}
            onOpen={setSelectedExerciseId}
          />
          <MonthReportsCard workouts={workouts} />
          <ListRow
            title={t('stats.progress.title')}
            subtitle={t('stats.progress.description')}
            icon={ChartColumn}
            onPress={() => router.navigate('/app/progress')}
            variant="card"
            testID="stats-open-progress"
          />
        </View>
      </ScrollView>

      <StatsShareSheet
        visible={shareOpen}
        onClose={onCloseShare}
        comparison={comparison}
        radarData={radarData}
        period={period}
        units={units}
      />
      {selectedExerciseId === null ? null : (
        <ViewExerciseModal
          visible={true}
          exerciseId={selectedExerciseId}
          onClose={() => setSelectedExerciseId(null)}
        />
      )}
    </>
  );
}

export default function WorkoutStatisticsScreen() {
  const { t } = useTranslation();
  const { isLocked } = useAppLock();
  const locked = isLocked('workout');
  const { data, isLoading, failed, retry } = useTrainingStats(!locked);
  const [shareOpen, setShareOpen] = useState(false);
  const canShare = !locked && !isLoading && !failed && data.workouts.some(isStrengthWorkout);

  return (
    <MasterLayout>
      <ScreenHeader
        title={t('stats.title')}
        lockArea="workout"
        actions={
          canShare ? (
            <IconButton
              icon={Share2}
              variant="header"
              accessibilityLabel={t('stats.share.action')}
              onPress={() => setShareOpen(true)}
              testID="stats-share"
            />
          ) : null
        }
      />
      <AreaLockGate area="workout">
        <StatisticsBody
          dataset={data}
          isLoading={isLoading}
          failed={failed}
          onRetry={retry}
          shareOpen={shareOpen}
          onCloseShare={() => setShareOpen(false)}
        />
      </AreaLockGate>
    </MasterLayout>
  );
}
