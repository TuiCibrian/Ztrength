import { useRouter } from 'expo-router';
import { BedDouble, ChevronRight, Flame, Footprints, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useObservedSetting } from '@/hooks/useObservedSetting';
import { useTheme } from '@/hooks/useTheme';
import type { ActivityTargetResult } from '@/utils/activityTarget';
import { localCalendarDayFromParam, localCalendarDayRelation } from '@/utils/calendarDate';
import { inBackground } from '@/utils/inBackground';

export const ACTIVITY_TARGET_ROUTE = '/app/nutrition/activity-target';

type ActivityTargetLineProps = {
  activity?: ActivityTargetResult | null;
  dateIso: string;
  intuitiveMode?: boolean;
};

export function ActivityTargetLine({
  activity,
  dateIso,
  intuitiveMode = false,
}: ActivityTargetLineProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { formatEnergy } = useEnergyUnit();
  const today = useLocalToday();
  const dayRelation = localCalendarDayRelation(localCalendarDayFromParam(dateIso), new Date(today));
  const isToday = dayRelation === 'today';
  const isFuture = dayRelation === 'future';
  const { value: enabled, isLoading: isEnabledLoading } = useObservedSetting(
    SETTINGS.activityTarget,
    'ActivityTargetLine.enabled'
  );
  const { value: inviteDismissed, isLoading: isDismissedLoading } = useObservedSetting(
    SETTINGS.activityTargetInviteDismissed,
    'ActivityTargetLine.inviteDismissed'
  );

  if (intuitiveMode || isEnabledLoading || isDismissedLoading) {
    return null;
  }

  const openTarget = () => {
    router.push({
      pathname: ACTIVITY_TARGET_ROUTE,
      params: { date: dateIso },
    });
  };

  if (!enabled) {
    if (inviteDismissed) {
      return null;
    }

    return (
      <View
        className="flex-row items-center rounded-inner"
        style={{ backgroundColor: theme.colors.colorfulCard.panel }}
        testID="activity-target-invite"
      >
        <Pressable
          accessibilityRole="button"
          onPress={openTarget}
          className="min-h-11 flex-1 flex-row items-center gap-2 px-3 py-2 active:opacity-80"
        >
          <Flame size={theme.iconSize.sm} color={theme.colors.colorfulCard.ink} />
          <Text
            className="flex-1 text-sm text-text-primary"
            style={{ color: theme.colors.colorfulCard.ink }}
          >
            {t('activityTarget.line.invite')}
          </Text>
          <ChevronRight size={theme.iconSize.sm} color={theme.colors.colorfulCard.inkSecondary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('activityTarget.line.dismiss')}
          onPress={() =>
            inBackground(
              SettingsService.set(SETTINGS.activityTargetInviteDismissed, true),
              'ActivityTargetLine.dismiss'
            )
          }
          hitSlop={8}
          className="h-11 w-11 items-center justify-center active:opacity-70"
        >
          <X size={theme.iconSize.sm} color={theme.colors.colorfulCard.inkSecondary} />
        </Pressable>
      </View>
    );
  }

  if (!activity) {
    return null;
  }

  const activityKcal = Math.max(0, activity.todayActivity);
  const showAmount = activityKcal > 0;
  if (!showAmount && isFuture) {
    return null;
  }

  const isActivityDriven = activity.hasWorkoutOrSportActivity;
  const amountKey = isActivityDriven
    ? 'activityTarget.line.activityAmount'
    : 'activityTarget.line.stepsAmount';

  let suffixKey = 'activityTarget.line.stepsSuffix';
  if (isActivityDriven) {
    suffixKey = isToday
      ? 'activityTarget.line.activitySuffix'
      : 'activityTarget.line.activitySuffixDay';
  }

  const iconColor = theme.colors.colorfulCard.ink;
  let iconElement = <BedDouble size={theme.iconSize.sm} color={iconColor} />;
  if (isActivityDriven) {
    iconElement = <Flame size={theme.iconSize.sm} color={iconColor} />;
  } else if (activity.hasStepsActivity) {
    iconElement = <Footprints size={theme.iconSize.sm} color={iconColor} />;
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={openTarget}
      className="min-h-11 flex-row items-center gap-2 rounded-inner px-3 py-2 active:opacity-80"
      style={{ backgroundColor: theme.colors.colorfulCard.panel }}
      testID="activity-target-line"
    >
      {iconElement}
      <Text
        className="flex-1 text-sm"
        style={{ color: theme.colors.colorfulCard.ink }}
        numberOfLines={2}
      >
        {showAmount ? (
          <>
            <Text className="font-bold" style={{ color: theme.colors.colorfulCard.ink }}>
              {t(amountKey, { energy: formatEnergy(activityKcal) })}
            </Text>{' '}
            {t(suffixKey)}
          </>
        ) : (
          t(isToday ? 'activityTarget.line.noActivity' : 'activityTarget.line.noActivityDay')
        )}
      </Text>
      <ChevronRight size={theme.iconSize.sm} color={theme.colors.colorfulCard.inkSecondary} />
    </Pressable>
  );
}
