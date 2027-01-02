import { MoreVertical } from 'lucide-react-native';
import { createElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { feedDateLabel } from '@/components/profile/feedDate';
import { ProfileAvatar } from '@/components/profile/ProfileAvatar';
import { IconButton } from '@/components/theme/IconButton';
import { ExerciseThumbnail } from '@/components/workout/session/ExerciseHeader';
import type UserModel from '@/database/models/User';
import type { FeedItem } from '@/database/repositories/TrainingProfileRepository';
import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useDurationLabel } from '@/hooks/useDurationLabel';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { activityIcon, isCardioWorkout } from '@/utils/activityCatalogue';
import { wallClockDateInTimezone } from '@/utils/calendarDate';
import { formatDistance } from '@/utils/cardioFormat';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';
import { workoutDurationMs } from '@/utils/workoutDuration';

const SHOWN_EXERCISES = 3;

type ProfileFeedCardProps = {
  item: FeedItem;
  user: UserModel | null;
  today: number;
  onOpen: (workoutId: string) => void;
  onMenu: (workoutId: string) => void;
};

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text className="text-xs text-text-secondary">{label}</Text>
      <Text className="text-base font-semibold tabular-nums text-text-primary">{value}</Text>
    </View>
  );
}

export function ProfileFeedCard({ item, user, today, onOpen, onMenu }: ProfileFeedCardProps) {
  const { log, exercises } = item;
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useDateFnsLocale();
  const durationLabel = useDurationLabel();
  const { formatInteger, locale: numberLocale } = useFormatAppNumber();
  const { units } = useSettings();
  const cardio = isCardioWorkout(log);
  const { value: records } = useKeyedAsync<string, number | null>(
    `${log.id}:${log.updatedAt}:${cardio ? 'cardio' : 'strength'}`,
    async () => (cardio ? null : (await WorkoutAnalytics.detectPersonalRecords(log)).length),
    null,
    { scope: 'ProfileFeedCard.records' }
  );
  const name = log.workoutName ?? '';
  const seconds = workoutDurationMs(log) / 1000;
  const distance = cardio && (log.distanceM ?? 0) > 0 ? (log.distanceM ?? 0) : null;
  const hidden = exercises.length - SHOWN_EXERCISES;

  return (
    <View
      className="gap-3 border-t border-border-light px-4 py-4"
      testID={`profile-feed-${log.id}`}
    >
      <View className="flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          onPress={() => onOpen(log.id)}
          className="min-w-0 flex-1 flex-row items-center gap-3 active:opacity-70"
        >
          {cardio ? (
            <View
              className="h-10 w-10 items-center justify-center rounded-full"
              style={{ backgroundColor: theme.colors.accent.primary10 }}
            >
              {createElement(activityIcon(log.activity), {
                size: theme.iconSize.md,
                color: theme.colors.accent.primary,
              })}
            </View>
          ) : (
            <ProfileAvatar user={user} size={40} plainIcon />
          )}
          <View className="min-w-0 flex-1">
            <Text className="text-base font-semibold text-text-primary">{name}</Text>
            <Text className="text-xs text-text-secondary">
              {feedDateLabel({
                date: wallClockDateInTimezone(log.startedAt, log.timezone),
                today,
                locale,
                todayLabel: t('common.today'),
                yesterdayLabel: t('common.yesterday'),
              })}
            </Text>
          </View>
        </Pressable>
        <IconButton
          icon={MoreVertical}
          accessibilityLabel={t('profileHome.workoutMenu', { name })}
          onPress={() => onMenu(log.id)}
          testID={`profile-feed-menu-${log.id}`}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        onPress={() => onOpen(log.id)}
        className="gap-3 active:opacity-70"
      >
        <View className="flex-row flex-wrap gap-x-6 gap-y-2">
          <Figure
            label={t('profileHome.duration')}
            value={durationLabel(seconds, { coarse: true })}
          />
          {cardio && distance !== null ? (
            <Figure
              label={t('profileHome.distance')}
              value={formatDistance(numberLocale, distance, units)}
            />
          ) : null}
          {cardio ? null : (
            <>
              <Figure
                label={t('profileHome.volume')}
                value={`${formatInteger(Math.round(kgToDisplay(item.volumeKg, units)))} ${t(getWeightUnitI18nKey(units))}`}
              />
              <Figure
                label={t('profileHome.records')}
                value={records === null ? '–' : formatInteger(records)}
              />
            </>
          )}
        </View>
        {cardio
          ? null
          : exercises.slice(0, SHOWN_EXERCISES).map((row) => (
              <View key={row.key} className="flex-row items-center gap-3">
                <ExerciseThumbnail exercise={row.exercise} size={36} round />
                <Text className="min-w-0 flex-1 text-sm font-semibold text-text-primary">
                  {t('profileHome.setsLine', { count: row.sets, name: row.exercise.name })}
                </Text>
              </View>
            ))}
        {!cardio && hidden > 0 ? (
          <Text className="text-center text-sm font-semibold text-text-secondary">
            {t('profileHome.moreExercises', { count: hidden })}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
}
