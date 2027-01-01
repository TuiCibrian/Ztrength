import type { LucideIcon } from 'lucide-react-native';
import { Dumbbell, User } from 'lucide-react-native';

import type { Units } from '@/constants/settings';
import { type EquipmentType } from '@/database/models/Exercise';
import Schedule from '@/database/models/Schedule';
import type { ExerciseInWorkout } from '@/database/services/WorkoutTemplateService';
import i18n, { DEFAULT_LANG } from '@/lang/lang';
import { Theme } from '@/theme';
import type { ExerciseTrackingType } from '@/utils/exerciseTracking';

import { formatAppDecimal, formatAppInteger } from './formatAppNumber';
import type { ProgressionRule } from './progressionRuleSchema';
import type { RoutineSetRow } from './routineSets';
import { kgToDisplay } from './unitConversion';
import { getWeightUnit } from './units';
import { dayNameToIndex } from './weekdays';

export function formatWorkoutDuration(totalMinutes: number): { value: string; suffix: string } {
  if (totalMinutes < 60) {
    return { value: String(Math.max(0, totalMinutes)), suffix: i18n.t('common.min') };
  }

  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return { value: `${hours}:${String(mins).padStart(2, '0')}`, suffix: '' };
}

export function splitDurationLabel(label: string): { value: string; suffix?: string } {
  const trimmed = label.trim();
  const space = trimmed.lastIndexOf(' ');
  if (space <= 0) {
    return { value: trimmed };
  }

  return { value: trimmed.slice(0, space), suffix: trimmed.slice(space + 1) };
}

export function getWeekdayLabels(): string[] {
  return [
    i18n.t('common.days.letter.mon'),
    i18n.t('common.days.letter.tue'),
    i18n.t('common.days.letter.wed'),
    i18n.t('common.days.letter.thu'),
    i18n.t('common.days.letter.fri'),
    i18n.t('common.days.letter.sat'),
    i18n.t('common.days.letter.sun'),
  ];
}

export interface ExerciseIconConfig {
  icon: LucideIcon;
  iconBgColor: string;
  iconColor: string;
}

export function isBodyweightExercise(equipmentType?: EquipmentType | string): boolean {
  const type = equipmentType?.toLowerCase() || '';
  return type.includes('bodyweight') || type.includes('body weight');
}

export function getExerciseIconConfig(theme: Theme, isBodyweight: boolean): ExerciseIconConfig {
  return {
    icon: isBodyweight ? User : Dumbbell,
    iconBgColor: isBodyweight ? theme.colors.background.ink5 : theme.colors.accent.primary10,
    iconColor: isBodyweight ? theme.colors.text.secondary : theme.colors.accent.primary,
  };
}

export function formatExerciseDescription(
  sets: number,
  reps: number,
  weight?: number,
  isBodyweight?: boolean,
  units?: Units,
  appNumberLocale: string = i18n.resolvedLanguage ?? i18n.language ?? DEFAULT_LANG
): string {
  if (weight !== undefined && weight > 0 && !isBodyweight && units) {
    const displayWeight = kgToDisplay(weight, units);
    const rounded = displayWeight % 1 === 0 ? displayWeight : Math.round(displayWeight * 10) / 10;
    const unit = getWeightUnit(units);
    const weightStr =
      rounded % 1 === 0
        ? formatAppInteger(appNumberLocale, Math.round(rounded))
        : formatAppDecimal(appNumberLocale, rounded, 1);

    return i18n.t('workouts.addExercise.exerciseDescriptionWithWeight', {
      sets,
      reps,
      weight: weightStr,
      unit,
    });
  }

  return i18n.t('workouts.addExercise.exerciseDescription', { sets, reps });
}

export interface ExerciseMetadata {
  sets: number;
  reps: number;
  weight: number;
  isBodyweight: boolean;
  trackingType?: ExerciseTrackingType | null;
  restTimeAfter?: number;
  groupId?: string;
  setType?: string;
  notes?: string;
  progression?: ProgressionRule | null;
  setRows?: RoutineSetRow[];
}

export function extractExerciseMetadata(exercise: ExerciseInWorkout): ExerciseMetadata {
  return {
    sets: exercise.sets,
    reps: exercise.reps,
    weight: exercise.weight,
    isBodyweight: exercise.isBodyweight,
    trackingType: exercise.trackingType ?? null,
    restTimeAfter: exercise.restTimeAfter,
    groupId: exercise.groupId,
    setType: exercise.setType,
    notes: exercise.notes,
    progression: exercise.progression,
    setRows: exercise.setRows,
  };
}

export function transformScheduleDays(schedule: Schedule[]): number[] {
  return schedule.map((s) => dayNameToIndex(s.dayOfWeek ?? '')).filter((idx) => idx !== -1);
}

export function validateWorkoutTitle(title: string): { valid: boolean; error?: string } {
  if (!title.trim()) {
    return {
      valid: false,
      error: 'titleRequired',
    };
  }

  return { valid: true };
}

export function formatDuration(hours: number, minutes: number, seconds: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}
