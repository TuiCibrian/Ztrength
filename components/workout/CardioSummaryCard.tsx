import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { Sticker } from '@/components/skin/Sticker';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useTheme } from '@/hooks/useTheme';
import { activityIcon } from '@/utils/activityCatalogue';
import { tiltFor } from '@/utils/skin';

type CardioSummaryCardProps = {
  activity: string;
  name?: string;
  distance?: string | null;
  pace?: string | null;
  time?: string;
  energy?: string | null;
};

function Figure({ label, value }: { label: string; value: string }) {
  const displayFont = useDisplayFont();
  return (
    <View className="min-w-0">
      <Text className="text-xs font-semibold text-text-tertiary">{label}</Text>
      <Text
        className="text-base font-semibold tabular-nums text-text-primary"
        style={displayFont}
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
}

export function CardioSummaryCard({
  activity,
  name,
  distance,
  pace,
  time,
  energy,
}: CardioSummaryCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const Icon = activityIcon(activity);

  return (
    <SkinBox
      tone="info"
      className="flex-row items-center gap-4 rounded-card p-4"
      style={{ backgroundColor: theme.colors.background.ink5 }}
      testID="cardio-summary"
    >
      <Sticker
        size={theme.size['12']}
        tone="paper"
        tilt={tiltFor(0)}
        flatClassName="h-12 w-12 items-center justify-center rounded-full"
        flatStyle={{ backgroundColor: theme.colors.accent.primary10 }}
        flatInk={theme.colors.accent.primary}
      >
        {(ink) => <Icon size={theme.iconSize.lg} color={ink} />}
      </Sticker>
      <View className="min-w-0 flex-1 gap-2">
        {name ? (
          <Text className="text-base font-semibold text-text-primary" numberOfLines={2}>
            {name}
          </Text>
        ) : null}
        <View className="flex-row flex-wrap gap-x-6 gap-y-2">
          {time ? <Figure label={t('workoutDetail.totalTime')} value={time} /> : null}
          {distance ? <Figure label={t('cardio.distance')} value={distance} /> : null}
          {pace ? <Figure label={t('cardio.pace')} value={pace} /> : null}
          {energy ? <Figure label={t('workoutDetail.calories')} value={energy} /> : null}
        </View>
      </View>
    </SkinBox>
  );
}
