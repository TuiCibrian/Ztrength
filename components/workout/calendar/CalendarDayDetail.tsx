import { format } from 'date-fns';
import { ChevronRight, Dumbbell, Moon, Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { Button } from '@/components/theme/Button';
import type { TrainingWorkout } from '@/database/repositories/TrainingProfileRepository';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useDurationLabel } from '@/hooks/useDurationLabel';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { activityIcon } from '@/utils/activityCatalogue';
import { formatDistance } from '@/utils/cardioFormat';
import { formatDisplayVolumeKg } from '@/utils/formatDisplayWeight';
import { isStrengthWorkout } from '@/utils/trainingStats/day';
import { getWeightUnitI18nKey } from '@/utils/units';

type CalendarDayDetailProps = {
  day: number;
  workouts: readonly TrainingWorkout[];
  isRestDay: boolean;
  isFuture: boolean;
  savingRest: boolean;
  restError: boolean;
  onOpenWorkout: (workoutId: string) => void;
  onLogPast: () => void;
  onToggleRest: () => void;
};

export function CalendarDayDetail({
  day,
  workouts,
  isRestDay,
  isFuture,
  savingRest,
  restError,
  onOpenWorkout,
  onLogPast,
  onToggleRest,
}: CalendarDayDetailProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useDateFnsLocale();
  const { locale: appLocale } = useFormatAppNumber();
  const { units } = useSettings();
  const durationLabel = useDurationLabel();
  const title = format(day, 'EEEE, d', { locale });

  const descriptionFor = (workout: TrainingWorkout): string => {
    if (isStrengthWorkout(workout)) {
      const duration =
        workout.durationMinutes > 0
          ? durationLabel(workout.durationMinutes * 60, { coarse: true })
          : null;
      const volume =
        workout.volumeKg > 0
          ? `${formatDisplayVolumeKg(appLocale, units, workout.volumeKg)} ${t(getWeightUnitI18nKey(units))}`
          : null;
      return [duration, volume].filter(Boolean).join(', ');
    }

    const time = format(workout.startedAt, 'p', { locale });
    const distance =
      workout.activity && (workout.distanceM ?? 0) > 0
        ? formatDistance(appLocale, workout.distanceM ?? 0, units)
        : null;
    return distance ? `${time} · ${distance}` : time;
  };

  return (
    <View className="gap-3 px-4">
      <GenericCard variant="flat">
        <View className="gap-2 p-4" testID="calendar-day-detail">
          <Text accessibilityRole="header" className="text-base font-semibold text-text-primary">
            {title.charAt(0).toLocaleUpperCase(locale.code) + title.slice(1)}
          </Text>
          {workouts.length === 0 ? (
            <Text className="text-sm text-text-secondary" testID="calendar-day-empty">
              {t('profileHome.calendarNoWorkouts')}
            </Text>
          ) : (
            <View>
              {workouts.map((workout, index) => {
                const strength = isStrengthWorkout(workout);
                const Icon = strength ? Dumbbell : activityIcon(workout.activity);
                const description = descriptionFor(workout);
                return (
                  <Pressable
                    key={workout.id}
                    accessibilityRole="button"
                    onPress={() => onOpenWorkout(workout.id)}
                    className={`flex-row items-center gap-3 py-3 active:opacity-70 ${
                      index < workouts.length - 1 ? 'border-b border-border-light' : ''
                    }`}
                    testID={`calendar-workout-${workout.id}`}
                  >
                    <Icon size={theme.iconSize.md} color={theme.colors.text.secondary} />
                    <View className="min-w-0 flex-1">
                      <Text className="text-base font-medium text-text-primary" numberOfLines={2}>
                        {workout.name || t('monthReport.unnamedWorkout')}
                      </Text>
                      {description ? (
                        <Text className="text-sm text-text-secondary" numberOfLines={2}>
                          {description}
                        </Text>
                      ) : null}
                    </View>
                    <ChevronRight size={theme.iconSize.md} color={theme.colors.text.tertiary} />
                  </Pressable>
                );
              })}
            </View>
          )}
          {isFuture ? null : (
            <Pressable
              accessibilityRole="button"
              onPress={onLogPast}
              className="min-h-11 flex-row items-center gap-2 border-t border-border-light pt-3 active:opacity-70"
              testID="calendar-log-past"
            >
              <Plus size={theme.iconSize.sm} color={theme.colors.accent.primary} />
              <Text className="min-w-0 flex-1 text-sm font-semibold text-accent-primary">
                {t('profileHome.calendarLogPast')}
              </Text>
              <ChevronRight size={theme.iconSize.sm} color={theme.colors.text.tertiary} />
            </Pressable>
          )}
        </View>
      </GenericCard>
      <Button
        label={isRestDay ? t('profileHome.calendarRemoveRest') : t('profileHome.calendarMarkRest')}
        icon={Moon}
        variant="secondary"
        size="lg"
        width="full"
        loading={savingRest}
        onPress={onToggleRest}
        testID="calendar-rest-toggle"
      />
      {restError ? (
        <Text accessibilityRole="alert" className="text-sm text-status-error">
          {t('profileHome.calendarRestSaveFailed')}
        </Text>
      ) : null}
    </View>
  );
}
