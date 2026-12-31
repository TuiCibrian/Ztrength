import { format } from 'date-fns';
import { Dumbbell } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import PastWorkoutDetailModal from '@/components/modals/PastWorkoutDetailModal';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { TextButton } from '@/components/theme/TextButton';
import {
  buildCalendarMonths,
  type CalendarDay,
  monthsSinceFirstWorkout,
} from '@/components/workout/calendar/calendarGrid';
import { CalendarMonthGrid } from '@/components/workout/calendar/CalendarMonthGrid';
import { useAppLock } from '@/context/AppLockContext';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useTheme } from '@/hooks/useTheme';
import { useTrainingWorkouts } from '@/hooks/useTrainingProfile';

const MONTHS_PER_PAGE = 4;

type Panel = { kind: 'day'; day: CalendarDay } | { kind: 'workout'; workoutId: string } | null;

function CalendarContent() {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useDateFnsLocale();
  const today = useLocalToday();
  const weekStartsOn = locale.options?.weekStartsOn ?? 1;
  const { isLocked } = useAppLock();
  const { data: workouts, isLoading } = useTrainingWorkouts(!isLocked('workout'));
  const [shown, setShown] = useState(MONTHS_PER_PAGE);
  const [panel, setPanel] = useState<Panel>(null);

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color={theme.colors.accent.primary} />
      </View>
    );
  }

  const available = monthsSinceFirstWorkout(workouts, today);
  const months = buildCalendarMonths({
    entries: workouts,
    today,
    weekStartsOn,
    months: Math.min(shown, available),
  });
  const openWorkout = (workoutId: string) => setPanel({ kind: 'workout', workoutId });

  const renderPanel = () => {
    if (panel?.kind === 'workout') {
      return (
        <PastWorkoutDetailModal
          visible={true}
          workoutId={panel.workoutId}
          onClose={() => setPanel(null)}
        />
      );
    }

    if (panel?.kind !== 'day') {
      return null;
    }

    return (
      <BottomPopUpMenu
        visible={true}
        onClose={() => setPanel(null)}
        title={format(panel.day.day, 'PPPP', { locale })}
        items={workouts
          .filter((workout) => panel.day.workoutIds.includes(workout.id))
          .map((workout) => ({
            icon: Dumbbell,
            title: workout.name,
            description: format(workout.startedAt, 'p', { locale }),
            onPress: () => openWorkout(workout.id),
          }))}
      />
    );
  };

  return (
    <>
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="gap-6 py-4">
          {months.map((month) => (
            <CalendarMonthGrid
              key={month.start}
              month={month}
              weekStartsOn={weekStartsOn}
              onSelectDay={(selected) => {
                if (selected.workoutIds.length === 1) {
                  openWorkout(selected.workoutIds[0]);
                } else {
                  setPanel({ kind: 'day', day: selected });
                }
              }}
            />
          ))}
          {shown < available ? (
            <View className="items-center">
              <TextButton
                label={t('profileHome.olderMonths')}
                align="center"
                onPress={() => setShown((current) => current + MONTHS_PER_PAGE)}
                testID="calendar-older"
              />
            </View>
          ) : null}
        </View>
      </ScrollView>

      {renderPanel()}
    </>
  );
}

export default function WorkoutCalendarScreen() {
  const { t } = useTranslation();

  return (
    <MasterLayout>
      <ScreenHeader title={t('profileHome.calendar')} lockArea="workout" />
      <AreaLockGate area="workout">
        <CalendarContent />
      </AreaLockGate>
    </MasterLayout>
  );
}
