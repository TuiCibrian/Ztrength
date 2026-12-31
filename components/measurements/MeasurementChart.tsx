import { ChevronDown } from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, useWindowDimensions, View } from 'react-native';

import { LineChart } from '@/components/charts/LineChart';
import { MEASUREMENT_COPY, measurementUnitLabel } from '@/components/measurements/measurementCopy';
import { Button } from '@/components/theme/Button';
import { TextButton } from '@/components/theme/TextButton';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { type MeasurementDay, useMeasurementValues } from '@/hooks/useMeasurementHistory';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { getXAxisLabels } from '@/utils/chartUtils';
import { displayMeasurement, type MeasurementType } from '@/utils/measurementForm';
import {
  chartScale,
  downsample,
  entriesInRange,
  evenTicks,
  formatDayKey,
  type MeasurementRange,
  monthTicks,
} from '@/utils/measurementSeries';

const CHART_HEIGHT = 140;
const LABEL_WIDTH = 40;
const MIN_MONTH_LABELS = 5;
const MONTHS_IN_YEAR = 12;

export const RANGE_KEYS: Record<MeasurementRange, { labelKey: string }> = {
  '3m': { labelKey: 'measurements.range.threeMonths' },
  '1y': { labelKey: 'measurements.range.year' },
  all: { labelKey: 'measurements.range.all' },
};

type MeasurementChartProps = {
  type: MeasurementType;
  days: MeasurementDay[];
  range: MeasurementRange;
  today: number;
  onPickRange: () => void;
  onAdd: () => void;
};

export function MeasurementChart({
  type,
  days,
  range,
  today,
  onPickRange,
  onAdd,
}: MeasurementChartProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const { units } = useSettings();
  const { width } = useWindowDimensions();
  const { formatDecimal } = useFormatAppNumber();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const sampled = useMemo(
    () => downsample(entriesInRange(days, range, today).reverse()),
    [days, range, today]
  );
  const values = useMeasurementValues(type, sampled);
  const points = sampled.flatMap((entry) => {
    const value = values.get(entry.record.id);

    return value === undefined
      ? []
      : [{ x: entry.dayKey, y: displayMeasurement(type, value, units) }];
  });
  const name = t(MEASUREMENT_COPY[type].nameKey);
  const unit = measurementUnitLabel(type, units);
  const format = (value: number) => formatDecimal(value, 1);

  const renderPlot = () => {
    if (days.length === 0) {
      return (
        <View className="items-center gap-3 py-6" testID="measurements-empty">
          <Text className="text-center text-sm text-text-secondary">
            {t('measurements.chart.empty')}
          </Text>
          <View className="flex-row justify-center">
            <Button label={t('measurements.add')} size="sm" onPress={onAdd} />
          </View>
        </View>
      );
    }

    if (sampled.length === 0) {
      return (
        <Text className="py-8 text-center text-sm text-text-secondary">
          {t('measurements.chart.emptyRange')}
        </Text>
      );
    }

    if (points.length < 2) {
      return points.length === 1 && sampled.length === 1 ? (
        <View className="items-center gap-1 py-6">
          <Text className="text-4xl font-bold tabular-nums text-text-primary">
            {`${format(points[0].y)} ${unit}`}
          </Text>
          <Text className="text-center text-sm text-text-secondary">
            {t('measurements.chart.oneValue')}
          </Text>
        </View>
      ) : (
        <View style={{ height: CHART_HEIGHT }} />
      );
    }

    const { xDomain, yDomain, yTicks } = chartScale(points);
    const first = points[0].x;
    const last = points[points.length - 1].x;
    const months = monthTicks([first, last]);
    const monthFormat = new Intl.DateTimeFormat(locale, {
      month: 'short',
      timeZone: 'UTC',
      ...(months.length > MONTHS_IN_YEAR ? { year: '2-digit' } : {}),
    });
    const xLabels = getXAxisLabels(
      months.length >= MIN_MONTH_LABELS ? months : evenTicks([first, last]),
      (x) =>
        months.length >= MIN_MONTH_LABELS ? monthFormat.format(x) : formatDayKey(x, locale, false),
      undefined,
      width
    );

    return (
      <View className="flex-row gap-1">
        <View className="justify-between" style={{ width: LABEL_WIDTH, height: CHART_HEIGHT }}>
          {yTicks.map((tick) => (
            <Text key={tick} className="text-xs tabular-nums text-text-tertiary" numberOfLines={1}>
              {format(tick)}
            </Text>
          ))}
        </View>
        <View className="min-w-0 flex-1">
          <View
            pointerEvents="none"
            className="absolute inset-x-0 top-0 justify-between"
            style={{ height: CHART_HEIGHT }}
          >
            {yTicks.map((tick) => (
              <View key={tick} className="h-px bg-border-light" />
            ))}
          </View>
          <LineChart
            data={points}
            scatterData={points}
            scatterColor={theme.colors.text.primary}
            lineColor={theme.colors.text.primary}
            areaColor="transparent"
            lineWidth={2}
            height={CHART_HEIGHT}
            xDomain={xDomain}
            yDomain={yDomain}
            xAxisLabels={xLabels}
            interpolation="linear"
            showGridLines={false}
            showLastPoint={false}
            marginTop={0}
            marginBottom={8}
            accessibilityLabel={t('measurements.chart.accessibility', { name })}
            tooltipFormatter={(point) =>
              `${formatDayKey(point.x, locale)}\n${format(point.y)} ${unit}`
            }
          />
        </View>
      </View>
    );
  };

  return (
    <View className="gap-2 px-4">
      <View className="flex-row items-center gap-2">
        <Text className="min-w-0 flex-1 text-lg font-bold text-text-primary">
          {name} <Text className="text-sm font-normal text-text-secondary">({unit})</Text>
        </Text>
        <View className="shrink-0">
          <TextButton
            label={t(RANGE_KEYS[range].labelKey)}
            tone="inherit"
            icon={ChevronDown}
            iconPosition="right"
            onPress={onPickRange}
            testID="measurements-range"
          />
        </View>
      </View>
      {renderPlot()}
    </View>
  );
}
