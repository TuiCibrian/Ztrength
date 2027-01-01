import { Trophy } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { Button } from '@/components/theme/Button';
import { BATCH_SIZE } from '@/hooks/paginationConstants';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { setTypeMarkColor } from '@/utils/setTypeMark';
import type { ExerciseHistorySet, ExerciseStats } from '@/utils/trainingStats/exercise';
import { getWeightUnitI18nKey } from '@/utils/units';
import { workoutSetBadgeKey } from '@/utils/workoutSetCompletion';

import { type ExerciseFormatContext, formatDayHeading, formatSetValues } from './exerciseFormat';

type ExerciseHistoryTabProps = {
  exerciseId: string;
  stats: ExerciseStats;
  workoutNames: Readonly<Record<string, string>>;
  onOpenWorkout: (workoutId: string) => void;
};

export function ExerciseHistoryTab({
  exerciseId,
  stats,
  workoutNames,
  onOpenWorkout,
}: ExerciseHistoryTabProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { units } = useSettings();
  const { unitsFor } = useExerciseUserSettings();
  const { locale, formatInteger, formatGroupedInteger, formatRoundedDecimal } =
    useFormatAppNumber();
  const daysKey = `${stats.exerciseId}:${stats.days.length}:${stats.days[0]?.day ?? ''}`;
  const [visibleCount, setVisibleCount] = useKeyedState<number>(() => BATCH_SIZE, [daysKey]);

  const exerciseUnits = unitsFor(exerciseId);
  const context: ExerciseFormatContext = {
    locale,
    trackingType: stats.trackingType,
    exerciseUnits,
    accountUnits: units,
    weightUnit: t(getWeightUnitI18nKey(exerciseUnits)),
    accountWeightUnit: t(getWeightUnitI18nKey(units)),
    repsLabel: t('workoutSession.repsShort'),
    formatInteger,
    formatGroupedInteger,
    formatRoundedDecimal,
  };

  const visibleDays = stats.days.slice(0, visibleCount);
  const hasMore = stats.days.length > visibleCount;

  const rowsForSets = (sets: readonly ExerciseHistorySet[]) => {
    let workingNumber = 0;
    return sets.map((set) => {
      const badgeKey = workoutSetBadgeKey(set.setType);
      if (!badgeKey) {
        workingNumber += 1;
      }

      return {
        set,
        badgeKey,
        number: workingNumber,
        text: formatSetValues(
          {
            weight: set.weight,
            reps: set.reps,
            durationS: set.durationS,
            distanceM: set.distanceM,
          },
          context
        ),
        hasRecord: set.recordKinds.length > 0,
      };
    });
  };

  return (
    <View className="gap-3 px-4 pb-10 pt-2">
      {visibleDays.flatMap((day) =>
        day.workouts.map((workout) => {
          const name = workoutNames[workout.workoutId] || t('workouts.unnamed');
          return (
            <GenericCard
              key={`${day.day}:${workout.workoutId}`}
              variant="flat"
              isPressable
              accessibilityRole="button"
              accessibilityLabel={t('exercises.viewExercise.history.openWorkout', { name })}
              onPress={() => onOpenWorkout(workout.workoutId)}
            >
              <View className="p-4">
                <View className="mb-2 flex-row items-baseline justify-between gap-2">
                  <Text className="flex-1 text-sm font-semibold text-text-primary">
                    {formatDayHeading(locale, day.day)}
                  </Text>
                  <Text className="shrink-0 text-xs text-text-secondary">{name}</Text>
                </View>
                <View className="gap-1">
                  {rowsForSets(workout.sets).map(({ set, badgeKey, number, text, hasRecord }) => {
                    const markColor = setTypeMarkColor(theme, set.setType);
                    return (
                      <View
                        key={set.id}
                        className="flex-row items-center gap-3 py-1"
                        testID={`exercise-history-set-${set.id}`}
                      >
                        <View
                          className="h-6 w-6 items-center justify-center rounded-full"
                          style={{ backgroundColor: theme.colors.background.tint }}
                        >
                          <Text
                            className="text-xs font-semibold"
                            style={{ color: markColor ?? theme.colors.text.secondary }}
                          >
                            {badgeKey ? t(badgeKey) : number}
                          </Text>
                        </View>
                        <Text className="flex-1 text-sm font-medium tabular-nums text-text-primary">
                          {text}
                        </Text>
                        {hasRecord ? (
                          <Trophy
                            testID="exercise-history-record-cup"
                            size={theme.iconSize.md}
                            color={theme.colors.accent.primary}
                            accessibilityLabel={t('exercises.viewExercise.history.record')}
                          />
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              </View>
            </GenericCard>
          );
        })
      )}

      {hasMore ? (
        <Button
          label={t('common.loadMore')}
          variant="secondary"
          size="md"
          width="full"
          onPress={() => setVisibleCount((count) => count + BATCH_SIZE)}
          testID="exercise-history-load-more"
        />
      ) : null}
    </View>
  );
}
