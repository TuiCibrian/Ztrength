import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { useDurationLabel } from '@/hooks/useDurationLabel';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { MonthReport } from '@/utils/trainingStats/monthReport';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';

type MonthReportSummaryCardProps = {
  report: MonthReport;
  units: 'metric' | 'imperial';
  inProgress: boolean;
  previousMonthLabel: string;
};

type SummaryDetail = {
  text: string;
  positive: boolean;
};

type SummaryCell = {
  key: string;
  label: string;
  value: string;
  detail: SummaryDetail | null;
};

export function MonthReportSummaryCard({
  report,
  units,
  inProgress,
  previousMonthLabel,
}: MonthReportSummaryCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatGroupedInteger, formatInteger } = useFormatAppNumber();
  const durationLabel = useDurationLabel();
  const weightUnit = t(getWeightUnitI18nKey(units));
  const volumeValue = (kg: number) =>
    `${formatGroupedInteger(Math.round(kgToDisplay(kg, units)))} ${weightUnit}`;

  const comparison = (
    difference: number,
    formatAbsolute: (absolute: number) => string
  ): SummaryDetail | null => {
    if (inProgress) {
      return null;
    }

    if (difference === 0) {
      return {
        text: t('monthReport.sameAs', { month: previousMonthLabel }),
        positive: false,
      };
    }

    const value = formatAbsolute(Math.abs(difference));
    if (difference > 0) {
      return {
        text: t('monthReport.moreThan', { value, month: previousMonthLabel }),
        positive: true,
      };
    }

    return {
      text: t('monthReport.lessThan', { value, month: previousMonthLabel }),
      positive: false,
    };
  };

  const durationValue = durationLabel(report.totals.durationMs / 1000, { coarse: true });
  const averageDuration: SummaryDetail | null =
    report.totals.averageDurationMs === null
      ? null
      : {
          text: t('monthReport.average', {
            value: durationLabel(report.totals.averageDurationMs / 1000, { coarse: true }),
          }),
          positive: false,
        };

  const cells: SummaryCell[] = [
    {
      key: 'workouts',
      label: t('monthReport.workouts'),
      value: formatInteger(report.totals.workouts),
      detail: comparison(report.difference.workouts, (absolute) => formatInteger(absolute)),
    },
    {
      key: 'duration',
      label: t('monthReport.duration'),
      value: durationValue,
      detail: averageDuration,
    },
    {
      key: 'volume',
      label: t('monthReport.volume'),
      value: volumeValue(report.totals.volumeKg),
      detail: comparison(report.difference.volumeKg, (absolute) => volumeValue(absolute)),
    },
    {
      key: 'streak',
      label: t('monthReport.streak'),
      value: t('monthReport.weeks', { count: report.weekStreak }),
      detail: null,
    },
  ];

  return (
    <GenericCard variant="flat">
      <View className="flex-row flex-wrap p-4" style={{ rowGap: 16 }} testID="month-summary">
        {cells.map((cell) => (
          <View key={cell.key} className="w-1/2 gap-1" testID={`month-summary-${cell.key}`}>
            <Text className="text-xs font-semibold text-text-secondary">{cell.label}</Text>
            <Text className="pr-2 text-xl font-bold tabular-nums text-text-primary">
              {cell.value}
            </Text>
            {cell.detail ? (
              <Text
                className="pr-2 text-xs text-text-secondary"
                style={{
                  color: cell.detail.positive
                    ? theme.colors.status.green
                    : theme.colors.text.secondary,
                }}
              >
                {cell.detail.text}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </GenericCard>
  );
}
