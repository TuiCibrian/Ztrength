import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View, type ViewInstance } from 'react-native';

import { MuscleRadar, type MuscleRadarDatum } from '@/components/stats/MuscleRadar';
import { STATS_LEGEND_KEYS, STATS_PERIOD_LABEL_KEYS } from '@/components/stats/statsCopy';
import type { Units } from '@/constants/settings';
import { useDurationLabel } from '@/hooks/useDurationLabel';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { StatsPeriod } from '@/utils/trainingStats/periods';
import type { StatsPeriodComparison } from '@/utils/trainingStats/totals';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';

type StatsShareCardProps = {
  captureRef: RefObject<ViewInstance | null>;
  comparison: StatsPeriodComparison;
  radarData: readonly MuscleRadarDatum[];
  period: StatsPeriod;
  units: Units;
  radarSize: number;
};

function ShareTotalsRow({
  label,
  value,
  testID,
}: {
  label: string;
  value: string;
  testID: string;
}) {
  const theme = useTheme();

  return (
    <View className="w-1/2 py-1 pr-2">
      <Text
        allowFontScaling={false}
        className="text-xs"
        style={{ color: theme.colors.text.secondary }}
      >
        {label}
      </Text>
      <Text
        allowFontScaling={false}
        className="text-lg font-bold tabular-nums"
        numberOfLines={1}
        style={{ color: theme.colors.text.primary }}
        testID={testID}
      >
        {value}
      </Text>
    </View>
  );
}

export function StatsShareCard({
  captureRef,
  comparison,
  radarData,
  period,
  units,
  radarSize,
}: StatsShareCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const durationLabel = useDurationLabel();
  const { formatGroupedInteger } = useFormatAppNumber();
  const totals = comparison.totals;
  const unit = t(getWeightUnitI18nKey(units));
  const legend = STATS_LEGEND_KEYS[period];
  const hasPrevious = radarData.some((item) => item.previous !== undefined);
  const hasRadar = radarData.some((item) => item.value > 0 || (item.previous ?? 0) > 0);

  return (
    <View
      ref={captureRef}
      collapsable={false}
      testID="stats-share-card"
      style={{
        width: 330,
        backgroundColor: theme.colors.background.card,
        borderRadius: theme.borderRadius.card,
        padding: 20,
        gap: 14,
      }}
    >
      <View className="gap-1">
        <Text
          allowFontScaling={false}
          className="text-lg font-semibold"
          style={{ color: theme.colors.text.primary }}
        >
          {t('stats.title')}
        </Text>
        <Text
          allowFontScaling={false}
          className="text-sm"
          style={{ color: theme.colors.text.secondary }}
        >
          {t(STATS_PERIOD_LABEL_KEYS[period])}
        </Text>
      </View>
      <View className="flex-row flex-wrap">
        <ShareTotalsRow
          label={t('stats.totals.workouts')}
          value={formatGroupedInteger(totals.workouts)}
          testID="stats-share-total-workouts"
        />
        <ShareTotalsRow
          label={t('stats.totals.duration')}
          value={durationLabel(totals.durationMs / 1000, { coarse: true })}
          testID="stats-share-total-duration"
        />
        <ShareTotalsRow
          label={t('stats.totals.volume')}
          value={`${formatGroupedInteger(Math.round(kgToDisplay(totals.volumeKg, units)))} ${unit}`}
          testID="stats-share-total-volume"
        />
        <ShareTotalsRow
          label={t('stats.totals.sets')}
          value={formatGroupedInteger(totals.sets)}
          testID="stats-share-total-sets"
        />
      </View>
      {hasRadar ? (
        <>
          <View className="items-center">
            <MuscleRadar data={radarData} size={radarSize} testID="stats-share-radar" />
          </View>
          <View className="flex-row flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <View className="flex-row items-center gap-1.5">
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: theme.borderRadius.tag,
                  backgroundColor: theme.colors.accent.primary,
                }}
              />
              <Text
                allowFontScaling={false}
                className="text-xs"
                style={{ color: theme.colors.text.secondary }}
              >
                {t(legend.current)}
              </Text>
            </View>
            {hasPrevious && legend.previous ? (
              <View className="flex-row items-center gap-1.5">
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: theme.borderRadius.tag,
                    borderWidth: 1,
                    borderStyle: 'dashed',
                    borderColor: theme.colors.text.tertiary,
                  }}
                />
                <Text
                  allowFontScaling={false}
                  className="text-xs"
                  style={{ color: theme.colors.text.secondary }}
                >
                  {t(legend.previous)}
                </Text>
              </View>
            ) : null}
          </View>
        </>
      ) : null}
    </View>
  );
}
