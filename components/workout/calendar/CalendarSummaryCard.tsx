import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';

type CalendarSummaryCardProps = {
  streakWeeks: number;
  goalSessions: number | null;
  onPressGoal?: () => void;
};

export function CalendarSummaryCard({
  streakWeeks,
  goalSessions,
  onPressGoal,
}: CalendarSummaryCardProps) {
  const { t } = useTranslation();
  const goalContent = (
    <>
      <Text className="text-xs text-text-secondary">{t('profileHome.calendarGoal')}</Text>
      <Text className="text-xl font-bold tabular-nums text-text-primary">
        {goalSessions != null
          ? t('profileHome.calendarGoalSessions', { count: goalSessions })
          : t('profileHome.calendarNoGoal')}
      </Text>
    </>
  );

  return (
    <GenericCard variant="flat">
      <View className="flex-row gap-4 p-4">
        <View className="flex-1 gap-1" testID="calendar-streak">
          <Text className="text-xs text-text-secondary">{t('profileHome.streak')}</Text>
          <Text className="text-xl font-bold tabular-nums text-text-primary">
            {t('profileHome.calendarStreakWeeks', { count: streakWeeks })}
          </Text>
        </View>
        {goalSessions === null && onPressGoal ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => onPressGoal()}
            className="flex-1 gap-1 active:opacity-70"
            testID="calendar-goal"
          >
            {goalContent}
          </Pressable>
        ) : (
          <View className="flex-1 gap-1" testID="calendar-goal">
            {goalContent}
          </View>
        )}
      </View>
    </GenericCard>
  );
}
