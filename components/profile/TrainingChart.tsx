import { format } from 'date-fns';
import { CalendarDays, ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, useWindowDimensions, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { BarChart } from '@/components/charts/BarChart';
import { Chip } from '@/components/theme/Chip';
import { TextButton } from '@/components/theme/TextButton';
import type { TrainingWorkout } from '@/database/repositories/TrainingProfileRepository';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useDurationLabel } from '@/hooks/useDurationLabel';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useTrainingReps } from '@/hooks/useTrainingProfile';
import { getXAxisLabels } from '@/utils/chartUtils';
import {
  buildBuckets,
  type ChartRange,
  isMonthlyRange,
  niceAxisMax,
  rangeStart,
  type TrainingTotals,
  type WeekStart,
  weekTotals,
} from '@/utils/trainingProfile';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';

type Metric = 'duration' | 'volume' | 'reps';

const METRIC_LABEL_KEYS = {
  duration: 'profileHome.duration',
  volume: 'profileHome.volume',
  reps: 'profileHome.repsPill',
} as const;

const RANGE_LABEL_KEYS = {
  '3m': 'profileHome.range3m',
  '1y': 'profileHome.range1y',
  all: 'profileHome.rangeAll',
} as const;

const METRICS: Metric[] = ['duration', 'volume', 'reps'];
const RANGES: ChartRange[] = ['3m', '1y', 'all'];
const CHART_HEIGHT = 128;

type TrainingChartProps = {
  workouts: readonly TrainingWorkout[];
  today: number;
  weekStartsOn: WeekStart;
};

export function TrainingChart({ workouts, today, weekStartsOn }: TrainingChartProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useDateFnsLocale();
  const durationLabel = useDurationLabel();
  const { formatInteger, formatRoundedDecimal } = useFormatAppNumber();
  const { units } = useSettings();
  const { width } = useWindowDimensions();
  const [metric, setMetric] = useState<Metric>('duration');
  const [range, setRange] = useState<ChartRange>('3m');
  const [isRangeOpen, setIsRangeOpen] = useState(false);

  const { data: reps } = useTrainingReps(
    metric === 'reps' ? rangeStart(workouts, range, today, weekStartsOn) : null
  );
  const buckets = buildBuckets({
    entries: workouts,
    range,
    today,
    weekStartsOn,
    repsByWorkout: reps,
  });

  const valueOf = (totals: TrainingTotals) => {
    if (metric === 'duration') {
      return totals.durationMinutes / 60;
    }

    return metric === 'volume' ? kgToDisplay(totals.volumeKg, units) : totals.reps;
  };

  const figureOf = (totals: TrainingTotals) => {
    if (metric === 'duration') {
      return durationLabel(totals.durationMinutes * 60, { coarse: true });
    }

    if (metric === 'volume') {
      return `${formatInteger(Math.round(valueOf(totals)))} ${t(getWeightUnitI18nKey(units))}`;
    }

    return t('profileHome.reps', { count: totals.reps });
  };

  const max = niceAxisMax(Math.max(0, ...buckets.map(valueOf)));
  const axisLabel = (value: number) => {
    if (metric === 'duration') {
      return t('profileHome.axisHours', { value: formatRoundedDecimal(value, 1) });
    }

    return value >= 1000
      ? `${formatRoundedDecimal(value / 1000, 1)}k`
      : formatRoundedDecimal(value, 1);
  };

  const data = buckets.map((bucket, index) => ({ x: index, y: valueOf(bucket) }));
  const dateLabel = (index: number) =>
    format(buckets[index].start, isMonthlyRange(range) ? 'MMM yy' : 'd MMM', { locale });

  return (
    <View className="gap-3 px-4" testID="profile-training-chart">
      <View className="flex-row items-center gap-2">
        <Text className="min-w-0 flex-1 text-sm text-text-secondary">
          <Text className="text-lg font-bold tabular-nums text-text-primary">
            {figureOf(weekTotals(workouts, today, weekStartsOn, reps))}
          </Text>
          {` ${t('profileHome.thisWeek')}`}
        </Text>
        <View className="shrink-0">
          <TextButton
            label={t(RANGE_LABEL_KEYS[range])}
            tone="inherit"
            icon={ChevronDown}
            iconPosition="right"
            onPress={() => setIsRangeOpen(true)}
            testID="profile-chart-range"
          />
        </View>
      </View>

      <View className="flex-row">
        <View className="w-10 justify-between" style={{ height: CHART_HEIGHT }}>
          {[max, max / 2, 0].map((value) => (
            <Text key={value} className="text-xs tabular-nums text-text-tertiary">
              {axisLabel(value)}
            </Text>
          ))}
        </View>
        <View className="min-w-0 flex-1">
          <BarChart
            data={data}
            height={CHART_HEIGHT}
            marginTop={0}
            marginBottom={4}
            barColor={theme.colors.text.tertiary}
            highlightLastColor={theme.colors.text.primary}
            yDomain={[0, max]}
            xAxisLabels={getXAxisLabels(data, dateLabel, locale, width)}
            tooltipFormatter={(point) => `${dateLabel(point.x)} · ${figureOf(buckets[point.x])}`}
          />
        </View>
      </View>

      <View className="flex-row flex-wrap gap-2">
        {METRICS.map((option) => (
          <Chip
            key={option}
            label={t(METRIC_LABEL_KEYS[option])}
            selected={metric === option}
            onPress={() => setMetric(option)}
            testID={`profile-metric-${option}`}
          />
        ))}
      </View>

      <BottomPopUpMenu
        visible={isRangeOpen}
        onClose={() => setIsRangeOpen(false)}
        title={t('profileHome.rangeTitle')}
        items={RANGES.map((option) => ({
          icon: CalendarDays,
          title: t(RANGE_LABEL_KEYS[option]),
          selected: range === option,
          onPress: () => {
            setRange(option);
            setIsRangeOpen(false);
          },
        }))}
      />
    </View>
  );
}
