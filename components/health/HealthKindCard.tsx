import { ChevronRight, Heart } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import type { GlucoseUnit } from '@/constants/settings';
import type { HealthReadingKind } from '@/database/v13Schema';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import {
  averageBloodPressure,
  buildHealthChart,
  formatBloodPressureValue,
  formatChartTick,
  formatGlucoseMoment,
  formatGlucoseValue,
  formatHealthDay,
  formatHealthWeekday,
  formatHealthWhen,
  formatPulseValue,
  HEALTH_KIND_LABEL_KEYS,
  type HealthNumberKit,
  type HealthReadingItem,
} from '@/utils/healthReadings';
import { healthRules } from '@/utils/rules/health';

import { HealthLineChart } from './HealthLineChart';

type HealthKindCardProps = {
  kind: HealthReadingKind;
  readings: readonly HealthReadingItem[];
  glucoseUnit: GlucoseUnit;
  onOpen: () => void;
};

export function HealthKindCard({ kind, readings, glucoseUnit, onOpen }: HealthKindCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useDateFnsLocale();
  const { formatInteger, formatDecimal } = useFormatAppNumber();
  const now = new Date();
  const numbers: HealthNumberKit = { formatInteger, formatDecimal };
  const title = t(HEALTH_KIND_LABEL_KEYS[kind]);

  const latestPressure = readings.find(
    (reading) =>
      kind === 'blood_pressure' &&
      typeof reading.systolic === 'number' &&
      typeof reading.diastolic === 'number'
  );
  const latestValue =
    kind === 'blood_pressure'
      ? undefined
      : readings.find((reading) => typeof reading.value === 'number');

  if (kind === 'blood_pressure') {
    const average = latestPressure
      ? averageBloodPressure(readings.slice(0, healthRules.cardChartPoints))
      : null;
    const value = latestPressure
      ? formatBloodPressureValue(
          latestPressure.systolic as number,
          latestPressure.diastolic as number,
          numbers
        )
      : '';
    const meta = latestPressure
      ? t('health.pressureMeta', {
          unit: t('health.units.pressure'),
          when: formatHealthWhen(
            latestPressure.measuredAt,
            now,
            locale,
            t,
            latestPressure.timezone
          ),
        })
      : '';
    const chartPoints = buildHealthChart(readings, kind, glucoseUnit, healthRules.cardChartPoints);

    return (
      <GenericCard
        variant="flat"
        isPressable={Boolean(latestPressure)}
        onPress={latestPressure ? onOpen : undefined}
        accessibilityRole={latestPressure ? 'button' : undefined}
        accessibilityLabel={
          latestPressure
            ? [title, value, meta, average ? t('health.average', { value }) : null]
                .filter(Boolean)
                .join(', ')
            : undefined
        }
      >
        <View className="p-4" testID="health-card-blood_pressure">
          <View className="mb-2 flex-row items-start justify-between gap-3">
            <Text className="min-w-0 flex-1 text-base font-semibold text-text-primary">
              {title}
            </Text>
            {average ? (
              <Text
                className="shrink-0 text-sm text-text-secondary"
                testID="health-pressure-average"
              >
                {t('health.average', {
                  value: formatBloodPressureValue(average.systolic, average.diastolic, numbers),
                })}
              </Text>
            ) : null}
          </View>
          {latestPressure ? (
            <>
              <View className="flex-row flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <Text
                  className="text-2xl font-bold tabular-nums text-text-primary"
                  testID="health-pressure-latest"
                >
                  {value}
                </Text>
                <Text className="text-sm text-text-secondary">{meta}</Text>
              </View>
              {chartPoints.length > 0 ? (
                <View className="mt-2">
                  <HealthLineChart
                    points={chartPoints}
                    formatValue={(tick) =>
                      formatChartTick(tick, 'blood_pressure', glucoseUnit, numbers)
                    }
                    formatXLabel={(measuredAt, timezone) =>
                      formatHealthWeekday(measuredAt, locale, timezone)
                    }
                    accessibilityLabel={t('health.chart.a11y', { kind: title })}
                    testID="health-pressure-chart"
                  />
                </View>
              ) : null}
            </>
          ) : (
            <Text className="text-sm text-text-secondary">{t('health.emptyKind')}</Text>
          )}
        </View>
      </GenericCard>
    );
  }

  let valueLabel = '';
  if (latestValue && typeof latestValue.value === 'number') {
    valueLabel =
      kind === 'glucose'
        ? formatGlucoseValue(latestValue.value, glucoseUnit, t, numbers)
        : formatPulseValue(latestValue.value, t, numbers);
  }

  const moment =
    kind === 'glucose' && latestValue ? formatGlucoseMoment(latestValue.context, t) : null;
  let subtitle = '';
  if (latestValue) {
    if (kind === 'glucose') {
      const when = formatHealthWhen(latestValue.measuredAt, now, locale, t, latestValue.timezone);
      subtitle = moment ? t('health.withMoment', { moment, when }) : when;
    } else if (latestValue.source === 'health') {
      subtitle = t('health.pulseFromWatch', {
        day: formatHealthDay(latestValue.measuredAt, now, locale, t, latestValue.timezone),
      });
    } else {
      subtitle = formatHealthWhen(latestValue.measuredAt, now, locale, t, latestValue.timezone);
    }
  }

  return (
    <GenericCard
      variant="flat"
      isPressable={Boolean(latestValue)}
      onPress={latestValue ? onOpen : undefined}
      accessibilityRole={latestValue ? 'button' : undefined}
      accessibilityLabel={
        latestValue ? [title, valueLabel, subtitle].filter(Boolean).join(', ') : undefined
      }
    >
      <View className="p-4" testID={`health-card-${kind}`}>
        <Text className="mb-2 text-base font-semibold text-text-primary">{title}</Text>
        {latestValue ? (
          <View className="flex-row items-center gap-3">
            {kind === 'resting_pulse' ? (
              <Heart size={theme.iconSize.lg} color={theme.colors.text.secondary} />
            ) : null}
            <View className="min-w-0 flex-1">
              <Text
                className="text-base font-medium tabular-nums text-text-primary"
                testID={`health-${kind}-latest`}
              >
                {valueLabel}
              </Text>
              <Text className="text-sm text-text-secondary">{subtitle}</Text>
            </View>
            <ChevronRight size={theme.iconSize.md} color={theme.colors.text.secondary} />
          </View>
        ) : (
          <Text className="text-sm text-text-secondary">{t('health.emptyKind')}</Text>
        )}
      </View>
    </GenericCard>
  );
}
