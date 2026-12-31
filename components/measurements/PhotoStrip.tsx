import { Lock, Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { PhotoTile } from '@/components/measurements/PhotoTile';
import { SkinPressable } from '@/components/skin/SkinBox';
import { TextButton } from '@/components/theme/TextButton';
import type { ProgressPhotoItem } from '@/hooks/useProgressPhotos';
import { useTheme } from '@/hooks/useTheme';
import { formatLocalCalendarMonthDayShortIntl } from '@/utils/calendarDate';

const SHOWN_PHOTOS = 3;

type PhotoStripProps = {
  photos: ProgressPhotoItem[];
  onAdd: () => void;
  onOpen: (id: string) => void;
  onSeeAll: () => void;
};

export function PhotoStrip({ photos, onAdd, onOpen, onSeeAll }: PhotoStripProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const latest = photos.slice(0, SHOWN_PHOTOS).reverse();

  return (
    <View className="gap-2 px-4">
      <View className="flex-row items-center gap-2">
        <Text className="min-w-0 flex-1 text-sm font-semibold text-text-secondary">
          {t('measurements.photos.title')}
        </Text>
        {photos.length > 0 ? (
          <View className="shrink-0">
            <TextButton
              label={t('measurements.photos.seeAll')}
              tone="inherit"
              onPress={onSeeAll}
              testID="measurements-see-all-photos"
            />
          </View>
        ) : null}
      </View>
      {photos.length === 0 ? (
        <SkinPressable
          accessibilityRole="button"
          accessibilityLabel={t('measurements.photos.addTile')}
          onPress={onAdd}
          testID="measurements-add-photo"
          className="items-center gap-2 rounded-control bg-bg-card px-4 py-6 active:opacity-70"
        >
          <Plus size={theme.iconSize.lg} color={theme.colors.text.primary} />
          <Text className="text-center font-semibold text-text-primary">
            {t('measurements.photos.emptyTitle')}
          </Text>
          <View className="flex-row items-center gap-1.5">
            <Lock size={theme.iconSize.xs} color={theme.colors.text.secondary} />
            <Text className="shrink text-center text-sm text-text-secondary">
              {t('measurements.photos.emptyHint')}
            </Text>
          </View>
        </SkinPressable>
      ) : (
        <View className="flex-row gap-2">
          {latest.map((photo) => {
            const label = formatLocalCalendarMonthDayShortIntl(photo.date, locale);

            return (
              <View key={photo.id} className="flex-1">
                <PhotoTile
                  uri={photo.uri}
                  label={label}
                  accessibilityLabel={t('measurements.photos.photoOf', { date: label })}
                  onPress={() => onOpen(photo.id)}
                />
              </View>
            );
          })}
          <View className="flex-1">
            <SkinPressable
              accessibilityRole="button"
              accessibilityLabel={t('measurements.photos.addTile')}
              onPress={onAdd}
              testID="measurements-add-photo"
              className="w-full items-center justify-center rounded-control bg-bg-card active:opacity-70"
              style={{ aspectRatio: 3 / 4 }}
            >
              <Plus size={theme.iconSize.lg} color={theme.colors.text.primary} />
            </SkinPressable>
          </View>
          {Array.from({ length: SHOWN_PHOTOS - latest.length }, (_, index) => (
            <View key={index} className="flex-1" />
          ))}
        </View>
      )}
    </View>
  );
}
