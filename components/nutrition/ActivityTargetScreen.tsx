import { useRouter } from 'expo-router';
import { BedDouble, CircleAlert, Dumbbell, Flame, Footprints } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { ScreenLayout } from '@/components/ScreenLayout';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useActivityTargetScreen } from '@/hooks/useActivityTargetScreen';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useObservedSetting } from '@/hooks/useObservedSetting';
import { useTheme } from '@/hooks/useTheme';
import {
  type ActivityTargetResult,
  type ActivityTargetRow,
  displayActivityEnergyAmounts,
} from '@/utils/activityTarget';
import { inBackground } from '@/utils/inBackground';
import { widgetEvents } from '@/utils/widgetEvents';

type ActivityTargetScreenProps = {
  date: Date;
  isToday: boolean;
};

type ActivityRowViewProps = {
  row: ActivityTargetRow;
  amount: string;
  isLast: boolean;
};

function ActivityRowView({ row, amount, isLast }: ActivityRowViewProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const iconSize = theme.iconSize.md;
  const iconColor = theme.colors.text.secondary;
  let Icon = BedDouble;
  let title = '';
  let subtitle = '';
  let value = amount;

  switch (row.kind) {
    case 'idle':
      Icon = BedDouble;
      title = t('activityTarget.rows.idleTitle');
      subtitle = t('activityTarget.rows.idleHint');
      break;
    case 'workout':
      Icon = Dumbbell;
      title = row.name;
      subtitle =
        row.minutes > 0
          ? t('activityTarget.rows.workoutHint', { minutes: row.minutes })
          : t('activityTarget.rows.workoutHintNoDuration');
      value = `+ ${amount}`;
      break;
    case 'sport':
      Icon = Flame;
      title = row.name;
      subtitle =
        row.minutes > 0
          ? t('activityTarget.rows.sportHint', { minutes: row.minutes })
          : t('activityTarget.rows.sportHintNoDuration');
      value = `+ ${amount}`;
      break;
    case 'steps':
      Icon = Footprints;
      title = t('activityTarget.rows.stepsTitle', { steps: formatInteger(row.steps) });
      subtitle = t('activityTarget.rows.stepsHint');
      value = `+ ${amount}`;
      break;
    case 'limit':
      Icon = CircleAlert;
      title =
        row.limit === 'minimumCalories'
          ? t('activityTarget.rows.limitMinimumTitle')
          : t('activityTarget.rows.limitCarbsTitle');
      subtitle =
        row.limit === 'minimumCalories'
          ? t('activityTarget.rows.limitMinimumHint')
          : t('activityTarget.rows.limitCarbsHint');
      value = `+ ${amount}`;
      break;
  }

  return (
    <View
      className={`flex-row items-center gap-3 py-3 ${isLast ? '' : 'border-b border-border-light'}`}
    >
      <View className="w-5 items-center">
        <Icon size={iconSize} color={iconColor} />
      </View>
      <View className="min-w-0 flex-1">
        <Text className="text-sm font-medium text-text-primary" numberOfLines={2}>
          {title}
        </Text>
        <Text className="text-xs text-text-secondary" numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
      <Text
        className="shrink-0 text-sm font-semibold tabular-nums text-text-primary"
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
}

function WhereGoesCard({ activity }: { activity: ActivityTargetResult }) {
  const { t } = useTranslation();
  const { formatEnergy } = useEnergyUnit();
  const { formatInteger } = useFormatAppNumber();

  if (activity.deltaFromIdleCalories <= 0) {
    return null;
  }

  const rows = [
    {
      key: 'carbs',
      label: t('activityTarget.whereGoes.carbs'),
      value: t('activityTarget.whereGoes.carbValue', {
        grams: formatInteger(Math.round(activity.deltaFromIdleCarbs)),
      }),
    },
    {
      key: 'protein',
      label: t('activityTarget.whereGoes.protein'),
      value: t('activityTarget.whereGoes.sameValue', {
        grams: formatInteger(Math.round(activity.protein)),
      }),
    },
    {
      key: 'fats',
      label: t('activityTarget.whereGoes.fats'),
      value: t('activityTarget.whereGoes.sameValue', {
        grams: formatInteger(Math.round(activity.fats)),
      }),
    },
  ];

  return (
    <GenericCard>
      <View className="gap-1 p-4">
        <Text className="pb-1 text-sm font-semibold text-text-primary">
          {t('activityTarget.whereGoes.title', {
            energy: formatEnergy(activity.deltaFromIdleCalories),
          })}
        </Text>
        {rows.map((row, index) => (
          <View
            key={row.key}
            className={`flex-row items-center justify-between gap-3 py-3 ${
              index === rows.length - 1 ? '' : 'border-b border-border-light'
            }`}
          >
            <Text className="text-sm text-text-primary">{row.label}</Text>
            <Text className="text-sm font-medium tabular-nums text-text-primary">{row.value}</Text>
          </View>
        ))}
      </View>
    </GenericCard>
  );
}

export function ActivityTargetScreen({ date, isToday }: ActivityTargetScreenProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const { formatEnergyWithUnit, unitLabel, energyUnit } = useEnergyUnit();
  const { goal, base, resolved, isLoading, failed, retry } = useActivityTargetScreen(date);
  const { value: activityEnabled, isLoading: isActivitySettingLoading } = useObservedSetting(
    SETTINGS.activityTarget,
    'ActivityTargetScreen.enabled'
  );
  const { value: countSteps, isLoading: isStepsSettingLoading } = useObservedSetting(
    SETTINGS.activityTargetSteps,
    'ActivityTargetScreen.steps'
  );
  const { value: intuitiveEatingMode, isLoading: isIntuitiveLoading } = useObservedSetting(
    SETTINGS.intuitiveEatingMode,
    'ActivityTargetScreen.intuitive'
  );

  const areSettingsLoading =
    isActivitySettingLoading || isStepsSettingLoading || isIntuitiveLoading;
  const loading = isLoading || areSettingsLoading;
  const unavailable = !loading && !failed && (goal === null || intuitiveEatingMode);
  const activity = resolved?.activity ?? null;
  const fallbackTargetCalories = base?.totalCalories ?? resolved?.totalCalories ?? 0;

  const setActivityEnabled = (value: boolean) => {
    inBackground(
      SettingsService.set(SETTINGS.activityTarget, value).then(() =>
        widgetEvents.emitNutritionWidgetUpdate()
      ),
      'ActivityTargetScreen.setActivityEnabled'
    );
  };

  const setCountSteps = (value: boolean) => {
    inBackground(
      SettingsService.set(SETTINGS.activityTargetSteps, value).then(() =>
        widgetEvents.emitNutritionWidgetUpdate()
      ),
      'ActivityTargetScreen.setCountSteps'
    );
  };

  const settingsCard = (
    <ToggleInput
      items={[
        {
          key: 'activity',
          label: t('activityTarget.settings.adjust'),
          subtitle: t('activityTarget.settings.offHint', {
            energy: formatEnergyWithUnit(fallbackTargetCalories),
          }),
          value: activityEnabled,
          onValueChange: setActivityEnabled,
        },
        {
          key: 'steps',
          label: t('activityTarget.settings.steps'),
          value: countSteps,
          onValueChange: setCountSteps,
        },
      ]}
    />
  );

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
        title={t('activityTarget.errorTitle')}
        description={t('activityTarget.errorDescription')}
        onButtonPress={retry}
      />
    );
  } else if (unavailable) {
    body = (
      <EmptyStateCard
        icon={CircleAlert}
        title={t('activityTarget.unavailableTitle')}
        description={t('activityTarget.unavailableDescription')}
        buttonLabel={t('common.back')}
        onButtonPress={() => router.back()}
      />
    );
  } else if (activityEnabled && resolved && activity) {
    const rowValuesKcal = activity.rows.map((row) =>
      row.kind === 'limit' ? row.adjustment : row.calories
    );
    const amounts = displayActivityEnergyAmounts(
      [...rowValuesKcal, resolved.totalCalories],
      energyUnit
    );
    const totalAmount = amounts[amounts.length - 1] ?? 0;
    const totalLabel = isToday
      ? t('activityTarget.rows.totalToday')
      : t('activityTarget.rows.totalDay');

    body = (
      <>
        <GenericCard>
          <View className="px-4 py-1">
            {activity.rows.map((row, index) => (
              <ActivityRowView
                key={
                  row.kind === 'idle' || row.kind === 'steps' || row.kind === 'limit'
                    ? row.kind
                    : `${row.kind}-${row.id}`
                }
                row={row}
                amount={formatInteger(amounts[index] ?? 0)}
                isLast={false}
              />
            ))}
            <View className="flex-row items-center justify-between gap-3 border-t border-border-light py-3">
              <Text className="text-base font-semibold text-text-primary">{totalLabel}</Text>
              <Text className="text-base font-semibold tabular-nums text-text-primary">
                {`${formatInteger(totalAmount)} ${unitLabel}`}
              </Text>
            </View>
          </View>
        </GenericCard>
        {activity.limit ? (
          <Text className="px-1 text-sm text-text-secondary">
            {activity.limit === 'minimumCalories'
              ? t('activityTarget.limitNote.minimumCalories')
              : t('activityTarget.limitNote.zeroCarbs')}
          </Text>
        ) : null}
        <WhereGoesCard activity={activity} />
        {settingsCard}
        <Text className="px-1 text-sm text-text-secondary">{t('activityTarget.settings.tip')}</Text>
      </>
    );
  } else {
    body = (
      <>
        {settingsCard}
        <Text className="px-1 text-sm text-text-secondary">{t('activityTarget.settings.tip')}</Text>
      </>
    );
  }

  return (
    <ScreenLayout>
      <ScreenHeader
        title={isToday ? t('activityTarget.titleToday') : t('activityTarget.titleDay')}
        lockArea="nutrition"
        testID="activity-target-header"
      />
      <AreaLockGate area="nutrition">
        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          testID="activity-target-scroll"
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
