import { isSameMonth } from 'date-fns';
import { useRouter } from 'expo-router';
import { CircleAlert } from 'lucide-react-native';
import { type ReactNode, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import GoalsManagementModal from '@/components/modals/GoalsManagementModal';
import PastWorkoutDetailModal from '@/components/modals/PastWorkoutDetailModal';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { TextButton } from '@/components/theme/TextButton';
import { CalendarDayDetail } from '@/components/workout/calendar/CalendarDayDetail';
import {
  buildCalendarMonths,
  monthsSinceFirstWorkout,
} from '@/components/workout/calendar/calendarGrid';
import { CalendarMonthGrid } from '@/components/workout/calendar/CalendarMonthGrid';
import { CalendarSummaryCard } from '@/components/workout/calendar/CalendarSummaryCard';
import { useAppLock } from '@/context/AppLockContext';
import { RestDayService } from '@/database/services/RestDayService';
import { useConsistencyGoalHistory } from '@/hooks/useConsistencyGoals';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useRestDays } from '@/hooks/useRestDays';
import { useTheme } from '@/hooks/useTheme';
import { useTrainingWorkouts } from '@/hooks/useTrainingProfile';
import { useWeekStart } from '@/hooks/useWeekStart';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { presentWeeklyGoal, weekStreak } from '@/utils/trainingProfile';
import { isStrengthWorkout } from '@/utils/trainingStats/day';

const MONTHS_PER_PAGE = 4;

type Panel = { kind: 'workout'; workoutId: string } | null;

function CalendarContent() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const today = useLocalToday();
  const weekStartsOn = useWeekStart();
  const { isLocked } = useAppLock();
  const locked = isLocked('workout');
  const workoutsQuery = useTrainingWorkouts(!locked);
  const restQuery = useRestDays(!locked);
  const goalsQuery = useConsistencyGoalHistory(!locked);
  const restDaySet = useMemo(() => new Set(restQuery.data), [restQuery.data]);
  const strengthWorkouts = useMemo(
    () => workoutsQuery.data.filter(isStrengthWorkout),
    [workoutsQuery.data]
  );
  const [shown, setShown] = useState(MONTHS_PER_PAGE);
  const [selectedDay, setSelectedDay] = useState(today);
  const [panel, setPanel] = useState<Panel>(null);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [savingRest, setSavingRest] = useState(false);
  const [restError, setRestError] = useState(false);

  if (workoutsQuery.isLoading || restQuery.isLoading || goalsQuery.isLoading) {
    return (
      <View className="flex-1 items-center justify-center" testID="calendar-loading">
        <ActivityIndicator size="large" color={theme.colors.accent.primary} />
      </View>
    );
  }

  if (workoutsQuery.failed || restQuery.failed || goalsQuery.failed) {
    return (
      <View className="px-4 pt-6" testID="calendar-error">
        <ErrorStateCard
          icon={CircleAlert}
          title={t('profileHome.calendar')}
          description={t('profileHome.calendarLoadFailed')}
          onButtonPress={() => {
            workoutsQuery.retry();
            restQuery.retry();
            goalsQuery.retry();
          }}
        />
      </View>
    );
  }

  const workouts = workoutsQuery.data;
  const consistencyGoals = goalsQuery.data;
  const goalSessions = presentWeeklyGoal(consistencyGoals);
  const streak = weekStreak(strengthWorkouts, today, weekStartsOn, { consistencyGoals });
  const available = monthsSinceFirstWorkout(workouts, today);
  const months = buildCalendarMonths({
    entries: workouts,
    today,
    weekStartsOn,
    months: Math.min(shown, available),
    restDays: restDaySet,
  });
  const selectedWorkouts = workouts
    .filter((workout) => workout.day === selectedDay)
    .sort((a, b) => a.startedAt - b.startedAt);
  const isFuture = selectedDay > today;
  const selectedIsRestDay = restDaySet.has(selectedDay);

  const toggleRest = async () => {
    if (savingRest) {
      return;
    }

    const day = selectedDay;
    setSavingRest(true);
    setRestError(false);
    try {
      if (restDaySet.has(day)) {
        await RestDayService.unmarkRestDay(day);
      } else {
        await RestDayService.markRestDay(day);
      }
    } catch (error: unknown) {
      handleError(error, 'calendar.toggleRestDay', { showSnackbar: false });
      setRestError(true);
    } finally {
      setSavingRest(false);
    }
  };

  const logPastWorkout = () => {
    router.push(
      `/app/workout/past-workout?date=${formatLocalCalendarDayIso(new Date(selectedDay))}` as never
    );
  };

  let modal: ReactNode = null;
  if (panel?.kind === 'workout') {
    modal = (
      <PastWorkoutDetailModal
        visible={true}
        workoutId={panel.workoutId}
        onClose={() => setPanel(null)}
      />
    );
  } else if (goalsOpen) {
    modal = <GoalsManagementModal visible onClose={() => setGoalsOpen(false)} tab="fitness" />;
  }

  return (
    <>
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="gap-4 py-4">
          <View className="px-4">
            <CalendarSummaryCard
              streakWeeks={streak}
              goalSessions={goalSessions}
              onPressGoal={() => setGoalsOpen(true)}
            />
          </View>
          {months.map((month, index) => (
            <View key={month.start} className="gap-3">
              <CalendarMonthGrid
                month={month}
                weekStartsOn={weekStartsOn}
                selectedDay={selectedDay}
                showLegend={index === 0}
                onSelectDay={(day) => {
                  setSelectedDay(day.day);
                  setRestError(false);
                }}
              />
              {isSameMonth(selectedDay, month.start) ? (
                <CalendarDayDetail
                  day={selectedDay}
                  workouts={selectedWorkouts}
                  isRestDay={selectedIsRestDay}
                  isFuture={isFuture}
                  savingRest={savingRest}
                  restError={restError}
                  onOpenWorkout={(workoutId) => setPanel({ kind: 'workout', workoutId })}
                  onLogPast={logPastWorkout}
                  onToggleRest={() => void toggleRest()}
                />
              ) : null}
            </View>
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

      {modal}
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
