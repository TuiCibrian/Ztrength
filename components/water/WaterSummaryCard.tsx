import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { Button } from '@/components/theme/Button';
import { useTheme } from '@/hooks/useTheme';
import { glassesRemainingMl } from '@/utils/water/glasses';
import type { WaterGoalBreakdown } from '@/utils/water/goal';

type WaterSummaryCardProps = {
  drunkMl: number;
  drunkLabel: string;
  goal: WaterGoalBreakdown | null;
  goalLabel: string | null;
  remainingLabel: string;
  onOpenSettings: () => void;
  children?: ReactNode;
};

export function WaterSummaryCard({
  drunkMl,
  drunkLabel,
  goal,
  goalLabel,
  remainingLabel,
  onOpenSettings,
  children,
}: WaterSummaryCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const remainingMl = goal ? glassesRemainingMl(goal.totalMl, drunkMl) : 0;
  const progress =
    goal && goal.totalMl > 0 ? Math.min(100, Math.max(0, (drunkMl / goal.totalMl) * 100)) : 0;

  return (
    <GenericCard variant="flat">
      <View className="gap-3 p-4">
        <View className="items-center gap-1">
          <Text className="text-4xl font-bold tabular-nums text-text-primary" testID="water-total">
            {drunkLabel}
          </Text>
          {goal && goalLabel ? (
            <Text className="text-sm text-text-secondary" testID="water-remaining">
              {remainingMl > 0
                ? t('nutrition.water.remaining', { remaining: remainingLabel, goal: goalLabel })
                : t('nutrition.water.goalReached')}
            </Text>
          ) : (
            <>
              <Text className="text-center text-sm font-medium text-text-primary">
                {t('nutrition.water.setGoal')}
              </Text>
              <Text className="text-center text-xs text-text-secondary">
                {t('nutrition.water.setGoalHint')}
              </Text>
              <Button
                label={t('nutrition.water.settings.title')}
                variant="outline"
                size="sm"
                onPress={onOpenSettings}
              />
            </>
          )}
        </View>

        {goal ? (
          <View
            accessibilityLabel={t('nutrition.water.barLabel')}
            className="h-2.5 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: theme.colors.background.ink10 }}
            testID="water-progress"
          >
            <View
              className="h-full rounded-full"
              style={{
                width: `${progress}%`,
                backgroundColor: theme.colors.status.water,
              }}
            />
          </View>
        ) : null}

        {children}
      </View>
    </GenericCard>
  );
}
