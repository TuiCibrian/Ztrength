import { Camera } from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { measurementUnitLabel } from '@/components/measurements/measurementCopy';
import { IconButton } from '@/components/theme/IconButton';
import { TextButton } from '@/components/theme/TextButton';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { type MeasurementDay, useMeasurementValues } from '@/hooks/useMeasurementHistory';
import { useSettings } from '@/hooks/useSettings';
import { displayMeasurement, type MeasurementType } from '@/utils/measurementForm';
import { formatDayKey } from '@/utils/measurementSeries';

type MeasurementHistoryProps = {
  type: MeasurementType;
  days: MeasurementDay[];
  limit: number;
  photoDays: ReadonlySet<number>;
  onLoadMore: () => void;
  onOpenEntry: (entry: MeasurementDay) => void;
  onOpenPhotos: (dayKey: number) => void;
};

export function MeasurementHistory({
  type,
  days,
  limit,
  photoDays,
  onLoadMore,
  onOpenEntry,
  onOpenPhotos,
}: MeasurementHistoryProps) {
  const { t, i18n } = useTranslation();
  const { units } = useSettings();
  const { formatDecimal } = useFormatAppNumber();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const shownDays = useMemo(() => days.slice(0, limit), [days, limit]);
  const values = useMeasurementValues(type, shownDays);

  if (days.length === 0) {
    return null;
  }

  return (
    <View className="px-4 pb-6">
      <Text className="py-2 text-sm font-semibold text-text-secondary">
        {t('measurements.history.title')}
      </Text>
      {shownDays.map((entry) => {
        const value = values.get(entry.record.id);
        const date = formatDayKey(entry.dayKey, locale);
        const text =
          value === undefined
            ? ''
            : `${formatDecimal(displayMeasurement(type, value, units), 1)} ${measurementUnitLabel(type, units)}`;

        return (
          <View
            key={entry.record.id}
            className="min-h-12 flex-row items-center gap-2 border-b border-border-light"
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => onOpenEntry(entry)}
              testID={`measurement-row-${entry.record.id}`}
              className="min-w-0 flex-1 py-3 active:opacity-70"
            >
              <Text className="font-semibold text-text-primary">{date}</Text>
            </Pressable>
            {photoDays.has(entry.dayKey) ? (
              <IconButton
                icon={Camera}
                variant="ghost"
                accessibilityLabel={t('measurements.history.photo', { date })}
                onPress={() => onOpenPhotos(entry.dayKey)}
                testID={`measurement-photos-${entry.record.id}`}
              />
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${date}, ${text}`}
              onPress={() => onOpenEntry(entry)}
              className="shrink-0 py-3 active:opacity-70"
            >
              <Text className="font-bold tabular-nums text-text-primary">{text}</Text>
            </Pressable>
          </View>
        );
      })}
      {days.length > limit ? (
        <TextButton
          label={t('common.loadMore')}
          tone="inherit"
          align="center"
          onPress={onLoadMore}
          testID="measurements-load-more"
        />
      ) : null}
    </View>
  );
}
