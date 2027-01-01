import type { Locale } from 'date-fns';
import { addMonths, format } from 'date-fns';
import { CalendarX, Dumbbell } from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import PastWorkoutDetailModal from '@/components/modals/PastWorkoutDetailModal';
import { MonthReportCalendarCard } from '@/components/stats/MonthReportCalendarCard';
import { monthName } from '@/components/stats/monthReportDisplay';
import { MonthReportRecordsCard } from '@/components/stats/MonthReportRecordsCard';
import { MonthReportShareSheet } from '@/components/stats/MonthReportShareSheet';
import { MonthReportSummaryCard } from '@/components/stats/MonthReportSummaryCard';
import { Button } from '@/components/theme/Button';
import type { Units } from '@/constants/settings';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useTheme } from '@/hooks/useTheme';
import type { WeekStart } from '@/utils/trainingProfile';
import {
  isMonthInProgress,
  type MonthReport,
  monthTrainingGrid,
  monthWindow,
  monthWorkoutsByDay,
} from '@/utils/trainingStats/monthReport';
import type { StatsWorkout } from '@/utils/trainingStats/types';

type Panel = { kind: 'day'; day: number } | { kind: 'workout'; workoutId: string } | null;

function InProgressTag({ centered = false }: { centered?: boolean }) {
  const { t } = useTranslation();

  return (
    <View
      className={`${centered ? 'self-center' : 'self-start'} rounded-tag bg-accent-primary/10 px-2 py-1`}
      style={{ alignSelf: centered ? 'center' : 'flex-start' }}
    >
      <Text className="text-xs font-semibold text-accent-primary">
        {t('monthReport.inProgress')}
      </Text>
    </View>
  );
}

type MonthReportViewProps = {
  workouts: readonly StatsWorkout[];
  month: number;
  monthLabel: string;
  today: number;
  weekStartsOn: WeekStart;
  locale: Locale;
  units: Units;
  report: MonthReport;
  onGoToCurrentMonth: () => void;
  shareOpen: boolean;
  onCloseShare: () => void;
};

export function MonthReportView({
  workouts,
  month,
  monthLabel,
  today,
  weekStartsOn,
  locale,
  units,
  report,
  onGoToCurrentMonth,
  shareOpen,
  onCloseShare,
}: MonthReportViewProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { unitsFor } = useExerciseUserSettings();
  const [panel, setPanel] = useKeyedState<Panel>(() => null, [month]);
  const inProgress = isMonthInProgress(month, today);
  const gridWeekStartsOn: 0 | 1 = weekStartsOn === 1 ? 1 : 0;
  const grid = useMemo(
    () => monthTrainingGrid({ workouts, month, weekStartsOn: gridWeekStartsOn }),
    [workouts, month, gridWeekStartsOn]
  );
  const workoutsByDay = useMemo(() => monthWorkoutsByDay(workouts, month), [workouts, month]);
  const workoutCountByDay = useMemo(() => {
    const counts = new Map<number, number>();
    for (const [day, list] of workoutsByDay) {
      counts.set(day, list.length);
    }

    return counts;
  }, [workoutsByDay]);
  const previousMonth = addMonths(new Date(monthWindow(month).start), -1).getTime();
  const previousMonthLabel = monthName(previousMonth, locale);

  const handlePressDay = (day: number) => {
    const dayWorkouts = workoutsByDay.get(day) ?? [];
    if (dayWorkouts.length === 1) {
      setPanel({ kind: 'workout', workoutId: dayWorkouts[0].id });
      return;
    }

    if (dayWorkouts.length > 1) {
      setPanel({ kind: 'day', day });
    }
  };

  const renderPanel = () => {
    if (!panel) {
      return null;
    }

    if (panel.kind === 'workout') {
      return (
        <PastWorkoutDetailModal
          visible
          workoutId={panel.workoutId}
          onClose={() => setPanel(null)}
        />
      );
    }

    const dayWorkouts = workoutsByDay.get(panel.day) ?? [];
    return (
      <BottomPopUpMenu
        visible
        onClose={() => setPanel(null)}
        title={format(panel.day, 'PPPP', { locale })}
        items={dayWorkouts.map((workout) => ({
          icon: Dumbbell,
          title: workout.name || t('monthReport.unnamedWorkout'),
          description: format(workout.startedAt, 'p', { locale }),
          onPress: () => setPanel({ kind: 'workout', workoutId: workout.id }),
        }))}
      />
    );
  };

  const content =
    report.totals.workouts === 0 ? (
      <View className="flex-1 items-center justify-center gap-3 px-4 py-16" testID="month-empty">
        {inProgress ? <InProgressTag centered /> : null}
        <CalendarX size={theme.iconSize['5xl']} color={theme.colors.text.tertiary} />
        <Text className="text-center text-lg font-semibold text-text-primary">
          {t('monthReport.emptyTitle')}
        </Text>
        <Text className="text-center text-sm text-text-secondary">
          {t('monthReport.emptyDescription')}
        </Text>
        {inProgress ? null : (
          <View className="mt-2">
            <Button
              label={t('monthReport.goToCurrentMonth')}
              variant="secondary"
              onPress={onGoToCurrentMonth}
              testID="month-report-go-current"
            />
          </View>
        )}
      </View>
    ) : (
      <View className="gap-4 px-4 pt-4">
        {inProgress ? <InProgressTag /> : null}
        <MonthReportSummaryCard
          report={report}
          units={units}
          inProgress={inProgress}
          previousMonthLabel={previousMonthLabel}
        />
        <MonthReportCalendarCard
          grid={grid}
          month={month}
          locale={locale}
          weekStartsOn={gridWeekStartsOn}
          workoutCountByDay={workoutCountByDay}
          onPressDay={handlePressDay}
        />
        <MonthReportRecordsCard records={report.records} accountUnits={units} unitsFor={unitsFor} />
      </View>
    );

  return (
    <>
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        {content}
      </ScrollView>
      {renderPanel()}
      <MonthReportShareSheet
        visible={shareOpen}
        onClose={onCloseShare}
        report={report}
        month={month}
        monthLabel={monthLabel}
        grid={grid}
        weekStartsOn={gridWeekStartsOn}
        locale={locale}
        units={units}
        inProgress={inProgress}
      />
    </>
  );
}
