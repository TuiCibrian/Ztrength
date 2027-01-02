import { addMonths, startOfMonth, subDays } from 'date-fns';

import { RECORD_KIND_PRIORITY, type RecordKind } from '@/utils/exerciseRecords';
import type { TrackingContext } from '@/utils/exerciseTracking';
import { monthGridDays } from '@/utils/monthGrid';
import {
  type ConsistencyGoalPeriod,
  type TrainingEntry,
  type WeekStart,
  weekStreak,
} from '@/utils/trainingProfile';

import { isStrengthWorkout, localDayOf, workoutDay } from './day';
import { workoutsInWindow } from './periods';
import { collectExerciseRecords, type ExerciseRecord } from './records';
import {
  differenceBetweenTotals,
  type StatsDifference,
  type StatsTotals,
  summarizeTotals,
} from './totals';
import type { StatsWorkout } from './types';

export type MonthWindow = {
  start: number;
  endExclusive: number;
};

export type MonthReport = {
  monthStart: number;
  monthEndExclusive: number;
  totals: StatsTotals;
  previousTotals: StatsTotals;
  difference: StatsDifference;
  trainedDays: number[];
  records: ExerciseRecord[];
  weekStreak: number;
};

export type MonthTrainingDay = {
  date: Date;
  day: number;
  inMonth: boolean;
  trained: boolean;
};

export function monthWindow(month: number): MonthWindow {
  const start = startOfMonth(new Date(month)).getTime();
  return { start, endExclusive: addMonths(new Date(start), 1).getTime() };
}

export function isMonthInProgress(month: number, today: number): boolean {
  return (
    startOfMonth(new Date(month)).getTime() === startOfMonth(new Date(localDayOf(today))).getTime()
  );
}

export function monthsWithWorkouts(workouts: readonly StatsWorkout[]): number[] {
  const months = new Set<number>();
  for (const workout of workouts) {
    if (!isStrengthWorkout(workout)) {
      continue;
    }

    const day = workoutDay(workout);
    if (day <= 0) {
      continue;
    }

    months.add(startOfMonth(new Date(day)).getTime());
  }

  return [...months].sort((a, b) => b - a);
}

export function monthWorkoutsByDay(
  workouts: readonly StatsWorkout[],
  month: number
): Map<number, StatsWorkout[]> {
  const byDay = new Map<number, StatsWorkout[]>();
  for (const workout of workoutsInWindow(workouts, monthWindow(month))) {
    const day = workoutDay(workout);
    const list = byDay.get(day) ?? [];
    list.push(workout);
    byDay.set(day, list);
  }

  for (const list of byDay.values()) {
    list.sort((a, b) => a.startedAt - b.startedAt || a.id.localeCompare(b.id));
  }

  return byDay;
}

export function monthTrainingGrid({
  workouts,
  month,
  weekStartsOn = 0,
}: {
  workouts: readonly StatsWorkout[];
  month: number;
  weekStartsOn?: WeekStart;
}): MonthTrainingDay[] {
  const trained = new Set(
    workoutsInWindow(workouts, monthWindow(month)).map((workout) => workoutDay(workout))
  );
  return monthGridDays(new Date(month), weekStartsOn).map(({ date, inMonth }) => {
    const day = localDayOf(date.getTime());
    return {
      date,
      day,
      inMonth,
      trained: inMonth && trained.has(day),
    };
  });
}

function monthRecords({
  workouts,
  start,
  endExclusive,
  context,
}: {
  workouts: readonly StatsWorkout[];
  start: number;
  endExclusive: number;
  context: TrackingContext;
}): ExerciseRecord[] {
  const dayByStartedAt = new Map<number, number>();
  for (const workout of workouts) {
    if (isStrengthWorkout(workout) && !dayByStartedAt.has(workout.startedAt)) {
      dayByStartedAt.set(workout.startedAt, workoutDay(workout));
    }
  }

  const rows: ExerciseRecord[] = [];
  for (const exerciseRecords of collectExerciseRecords(workouts, context).values()) {
    const byType = new Map<RecordKind, ExerciseRecord[]>();
    for (const record of exerciseRecords) {
      if (record.day < start || record.day >= endExclusive) {
        continue;
      }

      const list = byType.get(record.type) ?? [];
      list.push(record);
      byType.set(record.type, list);
    }

    for (const list of byType.values()) {
      const earliest = list[0];
      const best = list[list.length - 1];
      const previousDay =
        dayByStartedAt.get(earliest.previousBest.date) ?? localDayOf(earliest.previousBest.date);
      const hadMarkBeforeMonth = previousDay < start;
      rows.push({
        ...best,
        previousBest: hadMarkBeforeMonth
          ? earliest.previousBest
          : {
              weight: 0,
              reps: 0,
              volume: 0,
              date: 0,
              ...(earliest.previousBest.durationS !== undefined ? { durationS: 0 } : {}),
              ...(earliest.previousBest.distanceM !== undefined ? { distanceM: 0 } : {}),
            },
        previousSet: hadMarkBeforeMonth ? earliest.previousSet : {},
      });
    }
  }

  return rows.sort(
    (a, b) =>
      b.date - a.date ||
      b.day - a.day ||
      RECORD_KIND_PRIORITY.indexOf(a.type) - RECORD_KIND_PRIORITY.indexOf(b.type) ||
      a.exerciseName.localeCompare(b.exerciseName) ||
      a.exerciseId.localeCompare(b.exerciseId)
  );
}

export function monthReport({
  workouts,
  month,
  today,
  weekStartsOn,
  context = {},
  consistencyGoals,
}: {
  workouts: readonly StatsWorkout[];
  month: number;
  today: number;
  weekStartsOn: WeekStart;
  context?: TrackingContext;
  consistencyGoals?: readonly ConsistencyGoalPeriod[];
}): MonthReport {
  const window = monthWindow(month);
  const previousStart = addMonths(new Date(window.start), -1).getTime();
  const previousWindow = monthWindow(previousStart);
  const monthWorkouts = workoutsInWindow(workouts, window);
  const totals = summarizeTotals(monthWorkouts, context);
  const previousTotals = summarizeTotals(workoutsInWindow(workouts, previousWindow), context);
  const trainedDays = monthTrainingGrid({ workouts, month: window.start }).flatMap((cell) =>
    cell.trained ? [cell.day] : []
  );

  const records = monthRecords({
    workouts,
    start: window.start,
    endExclusive: window.endExclusive,
    context,
  });

  const todayDay = localDayOf(today);
  const currentMonthStart = startOfMonth(new Date(todayDay)).getTime();
  const lastDay = subDays(new Date(window.endExclusive), 1).getTime();
  const referenceDay = currentMonthStart === window.start ? todayDay : lastDay;
  const entries: TrainingEntry[] = workouts
    .filter((workout) => isStrengthWorkout(workout) && workoutDay(workout) <= referenceDay)
    .map((workout) => ({
      id: workout.id,
      day: workoutDay(workout),
      durationMinutes: 0,
      volumeKg: 0,
    }));
  const streak = weekStreak(entries, referenceDay, weekStartsOn, { consistencyGoals });

  return {
    monthStart: window.start,
    monthEndExclusive: window.endExclusive,
    totals,
    previousTotals,
    difference: differenceBetweenTotals(totals, previousTotals),
    trainedDays,
    records,
    weekStreak: streak,
  };
}
