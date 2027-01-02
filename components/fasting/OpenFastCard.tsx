import { useRouter } from 'expo-router';
import { ChevronRight, Moon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { FASTING_ROUTE } from '@/constants/fastingRoutes';
import { useAppLock } from '@/context/AppLockContext';
import { useActiveFast } from '@/hooks/useActiveFast';
import { useTheme } from '@/hooks/useTheme';
import { fastingClock } from '@/utils/fasting/format';
import { fastingProgress } from '@/utils/fasting/progress';

export function OpenFastCard() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { isLocked, pending } = useAppLock();
  const { fast } = useActiveFast({ visible: !pending && !isLocked('nutrition') });
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!fast) {
      return;
    }

    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [fast]);

  if (!fast || pending || isLocked('nutrition')) {
    return null;
  }

  const elapsedLabel = fastingClock(
    fastingProgress(
      {
        startedAt: fast.startedAt,
        endedAt: null,
        targetMinutes: fast.targetMinutes,
      },
      now
    ).elapsedMs
  );

  return (
    <GenericCard
      variant="flat"
      isPressable
      accessibilityRole="button"
      accessibilityLabel={t('food.fasting.openFastCard.title')}
      onPress={() => router.push(FASTING_ROUTE)}
      containerStyle={{ borderRadius: theme.borderRadius.card }}
    >
      <View className="min-h-14 flex-row items-center gap-3 px-4 py-2" testID="open-fast-card">
        <Moon size={theme.iconSize.md} color={theme.colors.accent.primary} />
        <Text className="min-w-0 flex-1 text-base font-medium text-text-primary" numberOfLines={1}>
          {t('food.fasting.openFastCard.title')}
        </Text>
        <Text className="shrink-0 text-sm font-semibold tabular-nums text-text-secondary">
          {elapsedLabel}
        </Text>
        <ChevronRight size={theme.iconSize.sm} color={theme.colors.text.tertiary} />
      </View>
    </GenericCard>
  );
}
