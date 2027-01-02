import { CalendarDays, ChartColumn, Dumbbell, HeartPulse, Ruler } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button } from '@/components/theme/Button';

type ProfilePanelProps = {
  onStatistics: () => void;
  onExercises: () => void;
  onMeasurements: () => void;
  onCalendar: () => void;
  onHealth: () => void;
};

export function ProfilePanel({
  onStatistics,
  onExercises,
  onMeasurements,
  onCalendar,
  onHealth,
}: ProfilePanelProps) {
  const { t } = useTranslation();
  const buttons = [
    {
      id: 'statistics',
      icon: ChartColumn,
      label: t('profileHome.statistics'),
      onPress: onStatistics,
    },
    { id: 'exercises', icon: Dumbbell, label: t('profileHome.exercises'), onPress: onExercises },
    {
      id: 'measurements',
      icon: Ruler,
      label: t('profileHome.measurements'),
      onPress: onMeasurements,
    },
    { id: 'calendar', icon: CalendarDays, label: t('profileHome.calendar'), onPress: onCalendar },
    { id: 'health', icon: HeartPulse, label: t('profileHome.health'), onPress: onHealth },
  ];

  return (
    <View className="gap-1 px-4">
      <Text className="text-sm font-semibold text-text-secondary">{t('profileHome.panel')}</Text>
      <View className="-mx-1.5 flex-row flex-wrap">
        {buttons.map((button) => (
          <View key={button.id} className="w-1/2 p-1.5">
            <Button
              label={button.label}
              icon={button.icon}
              variant="secondary"
              width="full"
              onPress={button.onPress}
              testID={`profile-panel-${button.id}`}
            />
          </View>
        ))}
      </View>
    </View>
  );
}
