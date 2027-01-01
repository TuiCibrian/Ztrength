import { Trophy } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { useSkinInk } from '@/components/skin/SkinBox';
import { formatMonthRecord, RECORD_TYPE_LABEL_KEYS } from '@/components/stats/monthReportDisplay';
import type { Units } from '@/constants/settings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { ExerciseRecord } from '@/utils/trainingStats/records';
import { getWeightUnitI18nKey } from '@/utils/units';

type MonthReportRecordsCardProps = {
  records: readonly ExerciseRecord[];
  accountUnits: Units;
  unitsFor: (exerciseId: string | undefined) => Units;
};

function RecordRow({
  record,
  exerciseUnits,
  accountUnits,
  showBorder,
}: {
  record: ExerciseRecord;
  exerciseUnits: Units;
  accountUnits: Units;
  showBorder: boolean;
}) {
  const { t } = useTranslation();
  const { locale } = useFormatAppNumber();
  const theme = useTheme();
  const trophyColor = useSkinInk('success', theme.colors.accent.primary);
  const exerciseWeightUnit = t(getWeightUnitI18nKey(exerciseUnits));
  const accountWeightUnit = t(getWeightUnitI18nKey(accountUnits));
  const { newValue, previousValue } = formatMonthRecord(record, {
    exerciseUnits,
    accountUnits,
    locale,
    exerciseWeightUnit,
    accountWeightUnit,
    repsLabel: t('workoutSession.repsShort'),
  });
  const typeLabel = t(RECORD_TYPE_LABEL_KEYS[record.type]);
  const hadEarlierMark = record.previousBest.date > 0;

  return (
    <View
      className={`flex-row items-start gap-3 py-3 ${showBorder ? 'border-t border-border-light' : ''}`}
      testID={`month-record-${record.exerciseId}-${record.type}-${record.date}`}
    >
      <Trophy size={theme.iconSize.lg} color={trophyColor} />
      <View className="min-w-0 flex-1">
        <Text className="text-base font-semibold text-text-primary" numberOfLines={2}>
          {record.exerciseName}
        </Text>
        <Text className="text-xs text-text-secondary">
          {hadEarlierMark
            ? t('monthReport.recordBefore', { type: typeLabel, value: previousValue })
            : typeLabel}
        </Text>
      </View>
      <Text className="ml-auto shrink-0 text-base font-semibold tabular-nums text-text-primary">
        {newValue}
      </Text>
    </View>
  );
}

export function MonthReportRecordsCard({
  records,
  accountUnits,
  unitsFor,
}: MonthReportRecordsCardProps) {
  const { t } = useTranslation();

  return (
    <GenericCard variant="flat">
      <View className="p-4" testID="month-records">
        <Text className="text-base font-semibold text-text-primary">
          {t('monthReport.records')}
        </Text>
        {records.length === 0 ? (
          <Text className="mt-2 text-sm text-text-secondary">{t('monthReport.noRecords')}</Text>
        ) : (
          <View className="mt-1">
            {records.map((record, index) => (
              <RecordRow
                key={`${record.exerciseId}-${record.type}-${record.setId ?? index}-${record.date}`}
                record={record}
                exerciseUnits={unitsFor(record.exerciseId)}
                accountUnits={accountUnits}
                showBorder={index > 0}
              />
            ))}
          </View>
        )}
      </View>
    </GenericCard>
  );
}
