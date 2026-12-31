import { useTranslation } from 'react-i18next';
import { Image, Text, View } from 'react-native';

import type { ProgressPhotoItem } from '@/hooks/useProgressPhotos';
import { formatLocalCalendarDayNumericIntl } from '@/utils/calendarDate';

export function PhotoCompare({ photos }: { photos: ProgressPhotoItem[] }) {
  const { i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? i18n.language;

  return (
    <View className="flex-row gap-2 p-3" testID="photo-compare">
      {[...photos]
        .sort((a, b) => a.date - b.date)
        .map((photo) => (
          <View key={photo.id} className="min-w-0 flex-1 gap-2">
            <Image
              source={{ uri: photo.uri }}
              className="w-full rounded-control bg-bg-card"
              style={{ aspectRatio: 3 / 4 }}
              resizeMode="contain"
            />
            <Text className="text-center text-sm font-semibold tabular-nums text-text-primary">
              {formatLocalCalendarDayNumericIntl(photo.date, locale)}
            </Text>
          </View>
        ))}
    </View>
  );
}
