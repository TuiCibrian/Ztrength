import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { PhotoTile } from '@/components/measurements/PhotoTile';
import type { ProgressPhotoItem } from '@/hooks/useProgressPhotos';
import {
  formatLocalCalendarMonthDayShortIntl,
  formatLocalCalendarMonthKey,
} from '@/utils/calendarDate';

type PhotoGridProps = {
  photos: ProgressPhotoItem[];
  selectedIds: readonly string[];
  onPress: (id: string) => void;
};

function groupByMonth(photos: ProgressPhotoItem[]) {
  const months = new Map<string, ProgressPhotoItem[]>();
  for (const photo of photos) {
    const key = formatLocalCalendarMonthKey(new Date(photo.date));
    months.set(key, [...(months.get(key) ?? []), photo]);
  }

  return [...months];
}

export function PhotoGrid({ photos, selectedIds, onPress }: PhotoGridProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? i18n.language;

  return (
    <View className="gap-4 px-3 py-4">
      {groupByMonth(photos).map(([month, monthPhotos]) => (
        <View key={month} className="gap-1">
          <Text className="px-1 text-sm font-semibold text-text-secondary">
            {new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(
              monthPhotos[0].date
            )}
          </Text>
          <View className="flex-row flex-wrap">
            {monthPhotos.map((photo) => {
              const label = formatLocalCalendarMonthDayShortIntl(photo.date, locale);

              return (
                <View key={photo.id} className="w-1/3 p-1">
                  <PhotoTile
                    uri={photo.uri}
                    label={label}
                    accessibilityLabel={t('measurements.photos.photoOf', { date: label })}
                    selected={selectedIds.includes(photo.id)}
                    onPress={() => onPress(photo.id)}
                    testID={`progress-photo-${photo.id}`}
                  />
                </View>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}
