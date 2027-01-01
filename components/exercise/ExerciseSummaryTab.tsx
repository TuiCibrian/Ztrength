import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { LineChart } from '@/components/charts/LineChart';
import {
  StrengthHowItWorks,
  StrengthLevelSummary,
} from '@/components/strength/StrengthLevelSummary';
import { Chip } from '@/components/theme/Chip';
import type { ExerciseStrengthGrade } from '@/database/repositories/StrengthLevelRepository';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import {
  getPaddedYDomain,
  getTimeSeriesXDomain,
  getXAxisLabels,
  getYAxisLabels,
} from '@/utils/chartUtils';
import type { ExerciseMeasure, ExerciseStats } from '@/utils/trainingStats/exercise';
import { getWeightUnitI18nKey } from '@/utils/units';

import {
  type ExerciseFormatContext,
  formatExerciseDistance,
  formatExerciseEstimated1RM,
  formatExerciseWeight,
  formatSetValues,
  formatShortDate,
  formatVolumeKg,
  measureAxisText,
  measureChartValue,
  measureLabelKey,
  measureValueText,
} from './exerciseFormat';

type ExerciseSummaryTabProps = {
  exerciseId: string;
  stats: ExerciseStats;
  avgFrequency: { value: number; unit: string };
  strengthGrade?: ExerciseStrengthGrade;
};

type RecordRow = {
  key: string;
  label: string;
  hint?: string;
  value: string;
};

export function ExerciseSummaryTab({
  exerciseId,
  stats,
  avgFrequency,
  strengthGrade,
}: ExerciseSummaryTabProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { units } = useSettings();
  const { unitsFor } = useExerciseUserSettings();
  const { locale, formatInteger, formatGroupedInteger, formatRoundedDecimal } =
    useFormatAppNumber();
  const measuresKey = stats.measures.join('|');
  const [selectedMeasure, setSelectedMeasure] = useKeyedState<ExerciseMeasure>(
    (previous) =>
      previous && stats.measures.includes(previous.value)
        ? previous.value
        : (stats.measures[0] ?? 'topWeight'),
    [stats.exerciseId, measuresKey]
  );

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

  const series = stats.series[selectedMeasure] ?? [];
  const points = series.map((point) => ({
    x: point.date,
    y: measureChartValue(selectedMeasure, point.value, context),
  }));
  const latestPoint = series[series.length - 1];
  const latestText = latestPoint
    ? measureValueText(selectedMeasure, latestPoint.value, context)
    : '—';
  const latestDate = latestPoint ? formatShortDate(locale, latestPoint.date) : '';
  const firstDate = points[0]?.x ?? 0;
  const lastDate = points[points.length - 1]?.x ?? 0;
  const monthOnly = lastDate - firstDate > 45 * 24 * 60 * 60 * 1000;
  const xAxisLabels = getXAxisLabels(points, (x) =>
    new Date(x).toLocaleDateString(locale, {
      day: monthOnly ? undefined : 'numeric',
      month: 'short',
    })
  );
  const yDomain = getPaddedYDomain(points);
  const yAxisLabels = getYAxisLabels(yDomain[0], yDomain[1], 3, (value) =>
    measureAxisText(selectedMeasure, value, context)
  );
  const rawByDate = new Map(series.map((point) => [point.date, point.value]));

  const recordRows: RecordRow[] = [];
  if (stats.measures.includes('topWeight') && stats.bests.topWeight) {
    recordRows.push({
      key: 'topWeight',
      label: t(
        stats.weightKind === 'assisted'
          ? 'exercises.viewExercise.records.leastHelp'
          : 'exercises.viewExercise.records.highestWeight'
      ),
      value: formatExerciseWeight(stats.bests.topWeight.weight, context),
    });
  }

  if (
    stats.measures.includes('estimated1RM') &&
    stats.bests.estimated1RM &&
    stats.bests.estimated1RM.valueKg > 0
  ) {
    const { set, valueKg } = stats.bests.estimated1RM;
    recordRows.push({
      key: 'estimated1RM',
      label: t('exercises.viewExercise.records.estimated1RM'),
      hint: formatSetValues(set, context),
      value: formatExerciseEstimated1RM(valueKg, context),
    });
  }

  if (
    stats.measures.includes('volume') &&
    stats.bests.bestSetVolume &&
    stats.bests.bestSetVolume.volumeKg > 0
  ) {
    const { set } = stats.bests.bestSetVolume;
    recordRows.push({
      key: 'bestSet',
      label: t('exercises.viewExercise.records.bestSet'),
      hint: stats.measures.includes('topWeight')
        ? t('exercises.viewExercise.records.bestSetHint')
        : undefined,
      value: formatSetValues(set, context),
    });
  }

  if (
    stats.measures.includes('volume') &&
    stats.bests.bestDayVolume &&
    stats.bests.bestDayVolume.volumeKg > 0
  ) {
    recordRows.push({
      key: 'bestDayVolume',
      label: t('exercises.viewExercise.records.bestDayVolume'),
      value: formatVolumeKg(stats.bests.bestDayVolume.volumeKg, context),
    });
  }

  if (
    !stats.measures.includes('topWeight') &&
    stats.measures.includes('reps') &&
    stats.bests.reps &&
    stats.bests.reps.reps > 0
  ) {
    recordRows.push({
      key: 'maxReps',
      label: t('exercises.viewExercise.records.maxReps'),
      value: `${formatInteger(stats.bests.reps.reps, { useGrouping: false })} ${context.repsLabel}`,
    });
  }

  if (
    stats.measures.includes('duration') &&
    stats.bests.duration &&
    stats.bests.duration.durationS > 0
  ) {
    recordRows.push({
      key: 'longestDuration',
      label: t('exercises.viewExercise.records.longestDuration'),
      value: measureValueText('duration', stats.bests.duration.durationS, context),
    });
  }

  if (
    stats.measures.includes('distance') &&
    stats.bests.distance &&
    stats.bests.distance.distanceM > 0
  ) {
    recordRows.push({
      key: 'longestDistance',
      label: t('exercises.viewExercise.records.longestDistance'),
      value: formatExerciseDistance(stats.bests.distance.distanceM, context),
    });
  }

  return (
    <View className="gap-4 px-4 pb-10 pt-2">
      <View className="flex-row flex-wrap gap-2">
        {stats.measures.map((measure) => (
          <Chip
            key={measure}
            label={t(measureLabelKey(measure, stats.weightKind))}
            selected={selectedMeasure === measure}
            onPress={() => setSelectedMeasure(measure)}
            role="radio"
            testID={`exercise-measure-${measure}`}
          />
        ))}
      </View>

      <GenericCard variant="flat">
        <View className="p-4">
          <View className="mb-2 flex-row items-baseline justify-between gap-2">
            <Text
              className="pr-1 text-2xl font-bold tabular-nums"
              style={[{ color: theme.colors.text.primary }, displayFont]}
            >
              {latestText}
            </Text>
            <Text className="text-sm text-text-secondary">{latestDate}</Text>
          </View>
          {points.length > 0 ? (
            <LineChart
              data={points}
              height={180}
              xDomain={getTimeSeriesXDomain(points)}
              yDomain={yDomain}
              xAxisLabels={xAxisLabels}
              yAxisLabels={yAxisLabels}
              lineColor={theme.colors.accent.primary}
              areaColor={theme.colors.accent.primary20}
              marginTop={8}
              marginBottom={8}
              accessibilityLabel={t('exercises.viewExercise.chart.a11y', {
                measure: t(measureLabelKey(selectedMeasure, stats.weightKind)),
              })}
              tooltipFormatter={(point) => {
                const rawValue = rawByDate.get(point.x) ?? point.y;
                return `${formatShortDate(locale, point.x)} · ${measureValueText(selectedMeasure, rawValue, context)}`;
              }}
            />
          ) : (
            <Text className="text-sm text-text-secondary">
              {t('exercises.viewExercise.chart.empty')}
            </Text>
          )}
        </View>
      </GenericCard>

      {recordRows.length > 0 ? (
        <GenericCard variant="flat">
          <View className="p-4">
            <Text className="mb-2 text-base font-semibold text-text-primary">
              {t('exercises.viewExercise.records.title')}
            </Text>
            {recordRows.map((row) => (
              <View key={row.key} className="flex-row items-center justify-between gap-3 py-1.5">
                <View className="min-w-0 flex-1">
                  <Text className="text-sm text-text-secondary">{row.label}</Text>
                  {row.hint ? <Text className="text-xs text-text-tertiary">{row.hint}</Text> : null}
                </View>
                <Text className="shrink-0 text-sm font-semibold tabular-nums text-text-primary">
                  {row.value}
                </Text>
              </View>
            ))}
          </View>
        </GenericCard>
      ) : null}

      {strengthGrade ? (
        <View className="gap-3">
          <Text className="text-lg font-semibold text-text-primary">
            {t('strengthLevels.title')}
          </Text>
          <GenericCard variant="flat">
            <View className="gap-4 p-4">
              <StrengthLevelSummary
                exerciseId={exerciseId}
                grade={strengthGrade.grade}
                estimated1RmKg={strengthGrade.estimated1RmKg}
              />
              <StrengthHowItWorks />
            </View>
          </GenericCard>
        </View>
      ) : null}

      {stats.bestByReps.length > 0 ? (
        <View className="gap-2">
          <GenericCard variant="flat">
            <View className="p-4">
              <Text className="mb-2 text-base font-semibold text-text-primary">
                {t('exercises.viewExercise.bestByReps.title')}
              </Text>
              {stats.bestByReps.map((row) => (
                <View key={row.reps} className="flex-row items-center gap-3 py-1.5">
                  <Text className="w-8 text-sm font-semibold tabular-nums text-text-secondary">
                    {formatInteger(row.reps, { useGrouping: false })}
                  </Text>
                  <Text className="flex-1 text-sm font-semibold tabular-nums text-text-primary">
                    {formatExerciseWeight(row.weight, context)}
                  </Text>
                  <Text className="text-xs text-text-tertiary">
                    {formatShortDate(locale, row.date)}
                  </Text>
                </View>
              ))}
            </View>
          </GenericCard>
          <Text className="text-xs text-text-tertiary">
            {t('exercises.viewExercise.bestByReps.note')}
          </Text>
        </View>
      ) : null}

      <GenericCard variant="flat">
        <View className="p-4">
          <Text className="mb-1 text-xs font-medium text-text-secondary">
            {t('exercises.viewExercise.avgFrequency')}
          </Text>
          <View className="flex-row items-baseline gap-2">
            <Text
              className="pr-1 text-2xl font-bold tabular-nums"
              style={[{ color: theme.colors.status.indigoLight }, displayFont]}
            >
              {formatRoundedDecimal(avgFrequency.value, 1)}
            </Text>
            <Text className="text-base text-text-secondary">
              {t(`exercises.frequency.${avgFrequency.unit}`)}
            </Text>
          </View>
        </View>
      </GenericCard>
    </View>
  );
}
