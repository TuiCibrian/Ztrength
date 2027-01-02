import { useRouter } from 'expo-router';
import { CircleAlert, Minus, Plus } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { ScreenLayout } from '@/components/ScreenLayout';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { IconButton } from '@/components/theme/IconButton';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { Switch } from '@/components/theme/Switch';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useObservedSetting } from '@/hooks/useObservedSetting';
import { useTheme } from '@/hooks/useTheme';
import { useWeekendCaloriesScreen } from '@/hooks/useWeekendCaloriesScreen';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { inBackground } from '@/utils/inBackground';
import { isWeekendWeekdayIndex, planWeekCalories } from '@/utils/weekCalories';
import { weekendCaloriesRules } from '@/utils/weekendCalories';
import { widgetEvents } from '@/utils/widgetEvents';

const BAR_AREA_HEIGHT = 150;

export function WeekendCaloriesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const { locale } = useFormatAppNumber();
  const {
    goal,
    base,
    minimumCalories,
    minimumDisabled,
    trainingDays = [],
    isLoading,
    failed,
    retry,
  } = useWeekendCaloriesScreen();
  const { value: intuitiveEatingMode, isLoading: isIntuitiveLoading } = useObservedSetting(
    SETTINGS.intuitiveEatingMode,
    'WeekendCaloriesScreen.intuitive'
  );
  const { value: extraKcal, isLoading: isExtraLoading } = useObservedSetting(
    SETTINGS.weekendCalorieExtra,
    'WeekendCaloriesScreen.extra'
  );
  const weekdayLabels = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale, { weekday: 'narrow' });
    return Array.from({ length: 7 }, (_, index) => formatter.format(new Date(2024, 0, 1 + index)));
  }, [locale]);

  const loading = isLoading || isIntuitiveLoading || isExtraLoading;
  const unavailable =
    !loading && !failed && (goal === null || intuitiveEatingMode || base === null);
  const plan = base
    ? planWeekCalories({
        baseCalories: base.totalCalories,
        baseCarbs: base.carbs,
        trainingDays,
        extraKcal,
        minimumCalories,
      })
    : null;
  const maxSelectable = plan?.maxExtraKcal ?? 0;
  const barMax = plan ? Math.max(...plan.days, 1) : 1;
  const enabled = extraKcal > 0 && (plan?.extraKcal ?? 0) > 0;
  const stepKcal = weekendCaloriesRules.stepKcal;
  const canDecrease = plan !== null && plan.extraKcal > 0;
  const canIncrease = plan !== null && plan.extraKcal + stepKcal <= plan.maxExtraKcal + 1e-9;
  const floorBlockedAtStart = base !== null && maxSelectable <= 0;
  const showFloorLimit = plan !== null && plan.floorReached && (enabled || floorBlockedAtStart);
  const showMaxLimit = enabled && plan !== null && !canIncrease && !plan.floorReached;
  const switchDisabled = !enabled && maxSelectable <= 0;

  const writeExtra = (nextExtraKcal: number, enabledFrom?: string) => {
    const updates = [
      {
        type: SETTINGS.weekendCalorieExtra.type,
        value: SETTINGS.weekendCalorieExtra.serialize(nextExtraKcal),
      },
      ...(enabledFrom === undefined
        ? []
        : [
            {
              type: SETTINGS.weekendCalorieEnabledFrom.type,
              value: SETTINGS.weekendCalorieEnabledFrom.serialize(enabledFrom),
            },
          ]),
    ];
    inBackground(
      SettingsService.setSettingValues(updates).then(() =>
        widgetEvents.emitNutritionWidgetUpdate()
      ),
      'WeekendCaloriesScreen.writeExtra'
    );
  };

  const toggleWeekend = (nextEnabled: boolean) => {
    if (nextEnabled) {
      const nextExtra = Math.min(weekendCaloriesRules.defaultExtraKcal, maxSelectable);
      if (nextExtra <= 0) {
        return;
      }

      writeExtra(nextExtra, formatLocalCalendarDayIso(new Date()));
      return;
    }

    writeExtra(0, '');
  };

  const changeExtra = (delta: number) => {
    if (!plan) {
      return;
    }

    writeExtra(Math.max(0, plan.extraKcal + delta));
  };

  const settingsCard = plan ? (
    <GenericCard>
      <View className="gap-4 p-4">
        <View className="flex-row items-center justify-between gap-3">
          <Text className="min-w-0 flex-1 text-base text-text-primary">
            {t('weekendCalories.toggle')}
          </Text>
          <Switch
            value={enabled}
            onValueChange={toggleWeekend}
            accessibilityLabel={t('weekendCalories.toggle')}
            disabled={switchDisabled}
            testID="weekend-calories-switch"
          />
        </View>
        {enabled ? (
          <View className="flex-row items-center justify-between gap-3">
            <IconButton
              icon={Minus}
              accessibilityLabel={t('common.decreaseValue')}
              onPress={() => changeExtra(-stepKcal)}
              disabled={!canDecrease}
              size="sm"
              testID="weekend-calories-decrease"
            />
            <Text
              className="min-w-0 flex-1 text-center text-3xl font-bold tabular-nums text-text-primary"
              numberOfLines={1}
              testID="weekend-calories-extra"
            >
              {t('weekendCalories.extraAmount', {
                amount: formatEnergyWithUnit(plan.extraKcal),
              })}
            </Text>
            <IconButton
              icon={Plus}
              accessibilityLabel={t('common.increaseValue')}
              onPress={() => changeExtra(stepKcal)}
              disabled={!canIncrease}
              size="sm"
              testID="weekend-calories-increase"
            />
          </View>
        ) : null}
      </View>
    </GenericCard>
  ) : null;

  const weekCard = plan ? (
    <GenericCard>
      <View className="gap-3 p-4">
        <View className="flex-row items-center justify-between gap-2">
          <Text className="shrink-0 text-base font-semibold text-text-primary">
            {t('weekendCalories.weekTitle')}
          </Text>
          <Text
            className="min-w-0 flex-1 text-right text-xs text-text-secondary"
            numberOfLines={1}
            testID="weekend-calories-average"
          >
            {t('weekendCalories.weekAverage', {
              value: formatEnergyWithUnit(plan.averageCalories),
            })}
          </Text>
        </View>
        <View
          className="flex-row items-end gap-2 border-b border-border-light"
          style={{ height: BAR_AREA_HEIGHT }}
        >
          {plan.days.map((value, index) => {
            const barHeight = Math.max(4, Math.round((value / barMax) * BAR_AREA_HEIGHT));
            const isWeekend = isWeekendWeekdayIndex(index);
            return (
              <View
                key={index}
                className="h-full flex-1 items-center justify-end"
                testID={`weekend-calories-bar-${index}`}
              >
                <View
                  testID={`weekend-calories-fill-${index}`}
                  className="w-6 rounded-tag"
                  style={{
                    height: barHeight,
                    backgroundColor: isWeekend
                      ? theme.colors.accent.primary
                      : theme.colors.accent.primary30,
                  }}
                />
              </View>
            );
          })}
        </View>
        <View className="flex-row gap-2">
          {weekdayLabels.map((label, index) => (
            <Text
              key={index}
              className={`flex-1 text-center text-[11px] ${
                enabled && isWeekendWeekdayIndex(index)
                  ? 'font-semibold text-text-primary'
                  : 'text-text-tertiary'
              }`}
            >
              {label}
            </Text>
          ))}
        </View>
      </View>
    </GenericCard>
  ) : null;

  const figuresCard = plan ? (
    <GenericCard>
      <View className="px-4">
        <View className="flex-row items-center justify-between gap-3 border-b border-border-light py-3">
          <Text className="min-w-0 flex-1 text-sm text-text-primary">
            {t('weekendCalories.weekdays')}
          </Text>
          <Text
            className="shrink-0 text-sm font-medium tabular-nums text-text-primary"
            testID="weekend-calories-weekday-value"
          >
            {formatEnergyWithUnit(plan.weekdayCalories)}
          </Text>
        </View>
        <View className="flex-row items-center justify-between gap-3 py-3">
          <Text className="min-w-0 flex-1 text-sm text-text-primary">
            {t('weekendCalories.weekend')}
          </Text>
          <Text
            className="shrink-0 text-sm font-medium tabular-nums text-text-primary"
            testID="weekend-calories-weekend-value"
          >
            {formatEnergyWithUnit(plan.weekendCalories)}
          </Text>
        </View>
      </View>
    </GenericCard>
  ) : null;

  let body: ReactNode;
  if (loading) {
    body = (
      <GenericCard>
        <View className="items-center gap-3 p-6">
          <ActivityIndicator size="small" color={theme.colors.text.secondary} />
          <Text className="text-sm text-text-secondary">{t('common.loading')}</Text>
        </View>
      </GenericCard>
    );
  } else if (failed) {
    body = (
      <ErrorStateCard
        icon={CircleAlert}
        title={t('weekendCalories.errorTitle')}
        description={t('weekendCalories.errorDescription')}
        onButtonPress={retry}
      />
    );
  } else if (unavailable) {
    body = (
      <EmptyStateCard
        icon={CircleAlert}
        title={t('weekendCalories.unavailableTitle')}
        description={t('weekendCalories.unavailableDescription')}
        buttonLabel={t('common.back')}
        onButtonPress={() => router.back()}
      />
    );
  } else {
    body = (
      <>
        {settingsCard}
        {weekCard}
        {figuresCard}
        {showFloorLimit ? (
          <Text className="px-1 text-sm text-text-secondary" testID="weekend-calories-floor-note">
            {t('weekendCalories.floorLimitNote')}
          </Text>
        ) : null}
        {showMaxLimit ? (
          <Text className="px-1 text-sm text-text-secondary" testID="weekend-calories-max-note">
            {t('weekendCalories.maxLimitNote')}
          </Text>
        ) : null}
        <Text className="px-1 text-sm text-text-secondary" testID="weekend-calories-minimum-note">
          {t(
            minimumDisabled ? 'weekendCalories.minimumDisabledNote' : 'weekendCalories.minimumNote'
          )}
        </Text>
      </>
    );
  }

  return (
    <ScreenLayout>
      <ScreenHeader
        title={t('weekendCalories.title')}
        lockArea="nutrition"
        testID="weekend-calories-header"
      />
      <AreaLockGate area="nutrition">
        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          testID="weekend-calories-scroll"
        >
          <View className="gap-3 px-4 py-4">
            {body}
            <View className="h-16" />
          </View>
        </ScrollView>
      </AreaLockGate>
    </ScreenLayout>
  );
}
