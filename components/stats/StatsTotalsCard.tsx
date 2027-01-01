import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import type { Units } from '@/constants/settings';
import { useDurationLabel } from '@/hooks/useDurationLabel';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { StatsPeriodComparison } from '@/utils/trainingStats/totals';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';

type TotalsCell = {
  key: string;
  label: string;
  value: string;
  diffDirection: number | null;
  diffValue: string;
};

type TotalsCellViewProps = {
  cell: TotalsCell;
};

function TotalsCellView({ cell }: TotalsCellViewProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  let diff: string | null = null;
  if (cell.diffDirection !== null) {
    if (cell.diffDirection > 0) {
      diff = t('stats.diff.more', { value: cell.diffValue });
    } else if (cell.diffDirection < 0) {
      diff = t('stats.diff.less', { value: cell.diffValue });
    } else {
      diff = t('stats.diff.same');
    }
  }

  return (
    <View className="min-w-0 flex-1">
      <Text className="text-sm text-text-secondary">{cell.label}</Text>
      <Text
        className="text-xl font-bold tabular-nums text-text-primary"
        numberOfLines={1}
        testID={`stats-total-${cell.key}`}
      >
        {cell.value}
      </Text>
      {diff === null ? null : (
        <Text
          className="text-xs font-medium"
          style={{
            color:
              (cell.diffDirection ?? 0) > 0
                ? theme.colors.status.green
                : theme.colors.text.secondary,
          }}
          testID={`stats-diff-${cell.key}`}
        >
          {diff}
        </Text>
      )}
    </View>
  );
}

type StatsTotalsCardProps = {
  comparison: StatsPeriodComparison;
  units: Units;
};

export function StatsTotalsCard({ comparison, units }: StatsTotalsCardProps) {
  const { t } = useTranslation();
  const durationLabel = useDurationLabel();
  const { formatGroupedInteger } = useFormatAppNumber();
  const totals = comparison.totals;
  const difference = comparison.difference;
  const unit = t(getWeightUnitI18nKey(units));
  const volume = formatGroupedInteger(Math.round(kgToDisplay(totals.volumeKg, units)));
  const cells: TotalsCell[] = [
    {
      key: 'workouts',
      label: t('stats.totals.workouts'),
      value: formatGroupedInteger(totals.workouts),
      diffDirection: difference ? difference.workouts : null,
      diffValue: difference ? formatGroupedInteger(Math.abs(difference.workouts)) : '',
    },
    {
      key: 'duration',
      label: t('stats.totals.duration'),
      value: durationLabel(totals.durationMs / 1000, { coarse: true }),
      diffDirection: difference ? difference.durationMs : null,
      diffValue: difference
        ? durationLabel(Math.abs(difference.durationMs) / 1000, { coarse: true })
        : '',
    },
    {
      key: 'volume',
      label: t('stats.totals.volume'),
      value: `${volume} ${unit}`,
      diffDirection: difference ? difference.volumeKg : null,
      diffValue: difference
        ? `${formatGroupedInteger(Math.round(kgToDisplay(Math.abs(difference.volumeKg), units)))} ${unit}`
        : '',
    },
    {
      key: 'sets',
      label: t('stats.totals.sets'),
      value: formatGroupedInteger(totals.sets),
      diffDirection: difference ? difference.sets : null,
      diffValue: difference ? formatGroupedInteger(Math.abs(difference.sets)) : '',
    },
  ];

  return (
    <GenericCard variant="flat">
      <View className="p-4">
        <View className="flex-row">
          {cells.slice(0, 2).map((cell) => (
            <TotalsCellView key={cell.key} cell={cell} />
          ))}
        </View>
        <View className="mt-4 flex-row">
          {cells.slice(2).map((cell) => (
            <TotalsCellView key={cell.key} cell={cell} />
          ))}
        </View>
      </View>
    </GenericCard>
  );
}
