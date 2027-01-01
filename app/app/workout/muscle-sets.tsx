import { useLocalSearchParams } from 'expo-router';
import { WifiOff } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import { MUSCLE_LABEL_KEYS } from '@/components/progress/muscleLoadCopy';
import { MuscleBodyMap } from '@/components/stats/MuscleBodyMap';
import { MuscleBreakdown } from '@/components/stats/MuscleBreakdown';
import { MuscleGroupBars } from '@/components/stats/MuscleGroupBars';
import {
  MUSCLE_GROUP_LABEL_KEYS,
  MUSCLE_PERIOD_LABEL_KEYS,
} from '@/components/stats/muscleSetsCopy';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { useAppLock } from '@/context/AppLockContext';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useMuscleSetsData } from '@/hooks/useMuscleSetsData';
import { useTheme } from '@/hooks/useTheme';
import type { MuscleSlug } from '@/utils/muscleGroupMapping';
import {
  muscleExerciseBreakdown,
  type MuscleExerciseContribution,
  type MuscleGroupKey,
  muscleGroupStats,
  muscleSlugStats,
} from '@/utils/trainingStats/muscles';
import { STATS_PERIODS, type StatsPeriod } from '@/utils/trainingStats/periods';
import type { WeeklyAverageDisplay } from '@/utils/trainingStats/weeklyAverage';

type MuscleSelection =
  { kind: 'group'; group: MuscleGroupKey } | { kind: 'slug'; slug: MuscleSlug };

const PERIOD_OPTIONS = STATS_PERIODS.map((period) => ({
  value: period,
  label: MUSCLE_PERIOD_LABEL_KEYS[period],
}));

function parsePeriodParam(value: string | string[] | undefined): StatsPeriod {
  const raw = Array.isArray(value) ? value[0] : value;
  return STATS_PERIODS.includes(raw as StatsPeriod) ? (raw as StatsPeriod) : '30d';
}

function MuscleSetsContent() {
  const { t } = useTranslation();
  const theme = useTheme();
  const today = useLocalToday();
  const { isLocked } = useAppLock();
  const { formatInteger } = useFormatAppNumber();
  const { data, isLoading, hasError, retry } = useMuscleSetsData(!isLocked('workout'));
  const { period: periodParam } = useLocalSearchParams<{ period?: string }>();
  const routePeriod = parsePeriodParam(periodParam);
  const [period, setPeriod] = useKeyedState<StatsPeriod>(() => routePeriod, [routePeriod]);
  const [selection, setSelection] = useState<MuscleSelection | null>(null);

  const groupStats = useMemo(
    () => muscleGroupStats({ workouts: data.workouts, period, today }),
    [data.workouts, period, today]
  );
  const slugStats = useMemo(
    () => muscleSlugStats({ workouts: data.workouts, period, today }),
    [data.workouts, period, today]
  );
  const breakdown = useMemo(
    () => muscleExerciseBreakdown({ workouts: data.workouts, period, today }),
    [data.workouts, period, today]
  );

  if (isLoading) {
    return (
      <View testID="muscle-sets-loading" className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color={theme.colors.accent.primary} />
      </View>
    );
  }

  if (hasError) {
    return (
      <View className="flex-1 items-center justify-center px-6">
        <ErrorStateCard
          icon={WifiOff}
          title={t('muscleSets.error.title')}
          description={t('muscleSets.error.description')}
          buttonLabel={t('common.tryAgain')}
          onButtonPress={retry}
        />
      </View>
    );
  }

  let selectionLabel = '';
  let selectionShown: WeeklyAverageDisplay | null = null;
  let selectionTotal = 0;
  let selectionItems: readonly MuscleExerciseContribution[] = [];
  if (selection?.kind === 'group') {
    selectionLabel = t(MUSCLE_GROUP_LABEL_KEYS[selection.group]);
    selectionShown = groupStats.shown[selection.group];
    selectionTotal = groupStats.sets[selection.group];
    selectionItems = breakdown.groups[selection.group];
  } else if (selection?.kind === 'slug') {
    selectionLabel = t(MUSCLE_LABEL_KEYS[selection.slug]);
    selectionShown = slugStats.shown[selection.slug];
    selectionTotal = slugStats.sets[selection.slug];
    selectionItems = breakdown.slugs[selection.slug];
  }

  return (
    <View className="flex-1">
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="gap-4 px-4 py-4">
          <SegmentedControl
            options={PERIOD_OPTIONS.map((option) => ({
              value: option.value,
              label: t(option.label),
            }))}
            value={period}
            onValueChange={(value) => setPeriod(value as StatsPeriod)}
            variant="pill"
            fullWidth
          />

          {groupStats.totalSets === 0 ? (
            <GenericCard variant="flat">
              <View className="items-center gap-2 p-6" testID="muscle-sets-empty">
                <Text className="text-center text-base font-semibold text-text-primary">
                  {t('muscleSets.empty.title')}
                </Text>
                <Text className="text-center text-sm leading-5 text-text-secondary">
                  {t('muscleSets.empty.description')}
                </Text>
              </View>
            </GenericCard>
          ) : (
            <>
              <MuscleBodyMap
                stats={slugStats}
                onSelectSlug={(slug) => setSelection({ kind: 'slug', slug })}
              />
              <MuscleGroupBars
                stats={groupStats}
                onSelectGroup={(group) => setSelection({ kind: 'group', group })}
              />
              <Text className="px-1 text-xs leading-4 text-text-tertiary">
                {t('muscleSets.note')}
              </Text>
            </>
          )}
        </View>
      </ScrollView>

      <MuscleBreakdown
        visible={selection !== null}
        title={selectionLabel}
        subtitle={
          selectionShown
            ? t('muscleSets.breakdown.weekly', {
                count: selectionShown.value,
                value: formatInteger(selectionShown.value),
              })
            : ''
        }
        total={selectionTotal}
        items={selectionItems}
        onClose={() => setSelection(null)}
      />
    </View>
  );
}

export default function MuscleSetsScreen() {
  const { t } = useTranslation();

  return (
    <MasterLayout>
      <ScreenHeader title={t('muscleSets.title')} lockArea="workout" />
      <AreaLockGate area="workout">
        <MuscleSetsContent />
      </AreaLockGate>
    </MasterLayout>
  );
}
