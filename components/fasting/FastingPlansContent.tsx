import { useFocusEffect } from 'expo-router';
import type { TFunction } from 'i18next';
import { Check, Moon, Plus, Trash2 } from 'lucide-react-native';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { IconButton } from '@/components/theme/IconButton';
import { ListRow } from '@/components/theme/ListRow';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { SETTINGS } from '@/constants/settingDefinitions';
import { useAppLock } from '@/context/AppLockContext';
import type Fast from '@/database/models/Fast';
import { FastingService } from '@/database/services/FastingService';
import { SettingsService } from '@/database/services/SettingsService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useObservedSetting } from '@/hooks/useObservedSetting';
import { useTheme } from '@/hooks/useTheme';
import { useUser } from '@/hooks/useUser';
import { fastingAverageMinutes } from '@/utils/fasting/average';
import { subscribeFastingChanged } from '@/utils/fasting/events';
import { fastingDateLabel, fastingDurationParts, fastingTimeLabel } from '@/utils/fasting/format';
import {
  DEFAULT_FASTING_PLAN_ID,
  type FastingPlan,
  type FastingPlanId,
  fastingPlanLabel,
  getFastingPlan,
  isFastingPlanOffered,
  offeredFastingPlans,
} from '@/utils/fasting/plans';
import { fastingStreakDays } from '@/utils/fasting/streak';
import { handleError } from '@/utils/handleError';
import { runWithUndo } from '@/utils/undoSnackbar';

import { FastingTimeEditModal } from './FastingTimeEditModal';

const PLAN_SUBTITLE_KEYS: Record<FastingPlanId, string | null> = {
  '12_12': 'food.fasting.plans.starter',
  '14_10': null,
  '16_8': 'food.fasting.plans.current',
  '20_4': 'food.fasting.plans.strict',
  '23_1': 'food.fasting.plans.strict',
  '5_2': 'food.fasting.plans.twoLowDays',
  '6_1': 'food.fasting.plans.oneDay',
};

function durationLabel(
  minutes: number,
  t: TFunction,
  formatInteger: (value: number) => string
): string {
  const parts = fastingDurationParts(minutes);
  if (parts.hours > 0 && parts.minutes > 0) {
    return t('food.fasting.duration.hoursMinutes', {
      hours: formatInteger(parts.hours),
      minutes: formatInteger(parts.minutes),
    });
  }

  if (parts.hours > 0) {
    return t('food.fasting.duration.hoursOnly', {
      hours: formatInteger(parts.hours),
    });
  }

  return t('food.fasting.duration.minutesOnly', {
    minutes: formatInteger(parts.minutes),
  });
}

type PlanListProps = {
  title: string;
  plans: FastingPlan[];
  selectedPlanId: string;
  onSelect: (planId: FastingPlanId) => void;
};

function PlanList({ title, plans, selectedPlanId, onSelect }: PlanListProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  if (plans.length === 0) {
    return null;
  }

  return (
    <GenericCard variant="flat">
      <View className="pb-2">
        <Text className="px-4 pb-1 pt-4 text-sm font-medium text-text-secondary">{title}</Text>
        {plans.map((plan, index) => {
          const selected = plan.id === selectedPlanId;
          const baseKey = PLAN_SUBTITLE_KEYS[plan.id];
          let subtitle: string | undefined;
          if (selected) {
            subtitle = t('food.fasting.plans.current');
          } else if (baseKey) {
            subtitle = t(baseKey);
          }

          return (
            <View
              key={plan.id}
              style={
                index === plans.length - 1
                  ? undefined
                  : {
                      borderBottomWidth: theme.borderWidth.thin,
                      borderBottomColor: theme.colors.border.light,
                    }
              }
              testID={`fasting-plan-row-${plan.id}`}
            >
              <ListRow
                variant="grouped"
                title={fastingPlanLabel(plan.id)}
                subtitle={subtitle}
                onPress={() => onSelect(plan.id)}
                testID={`fasting-plan-${plan.id}`}
                trailing={
                  <View
                    className="h-8 w-8 items-center justify-center rounded-full"
                    style={{
                      backgroundColor: selected
                        ? theme.colors.status.green
                        : theme.colors.background.tint,
                    }}
                    testID={`fasting-plan-action-${plan.id}`}
                  >
                    {selected ? (
                      <Check size={theme.iconSize.md} color={theme.colors.text.onAccent} />
                    ) : (
                      <Plus size={theme.iconSize.md} color={theme.colors.text.primary} />
                    )}
                  </View>
                }
              />
            </View>
          );
        })}
      </View>
    </GenericCard>
  );
}

type HistoryRowProps = {
  fast: Fast;
  onEdit: () => void;
  onDelete: () => void;
};

function HistoryRow({ fast, onEdit, onDelete }: HistoryRowProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { locale, formatInteger } = useFormatAppNumber();
  const endedAt = fast.endedAt ?? fast.startedAt;
  const duration = durationLabel((endedAt - fast.startedAt) / 60_000, t, formatInteger);
  const range = t('food.fasting.history.range', {
    start: `${fastingDateLabel(fast.startedAt, locale)} ${fastingTimeLabel(fast.startedAt, locale)}`,
    end: `${fastingDateLabel(endedAt, locale)} ${fastingTimeLabel(endedAt, locale)}`,
  });
  const plan = getFastingPlan(fast.planId);

  return (
    <GenericCard variant="flat">
      <View className="flex-row items-center gap-1 pr-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('food.fasting.history.edit')}
          onPress={onEdit}
          className="min-h-14 min-w-0 flex-1 justify-center px-4 py-3 active:opacity-80"
          testID={`fasting-history-${fast.id}`}
        >
          <Text className="text-base font-medium text-text-primary">
            {plan ? fastingPlanLabel(plan.id) : fast.planId}
          </Text>
          <Text className="text-xs text-text-secondary">{range}</Text>
        </Pressable>
        <Text className="shrink-0 text-sm font-semibold text-text-primary">{duration}</Text>
        <IconButton
          icon={Trash2}
          variant="ghost"
          size="sm"
          color={theme.colors.status.error}
          accessibilityLabel={t('food.fasting.history.delete')}
          onPress={onDelete}
          testID={`fasting-delete-${fast.id}`}
        />
      </View>
    </GenericCard>
  );
}

export function FastingPlansContent() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const { user, isLoading: userLoading } = useUser();
  const { isLocked } = useAppLock();
  const nutritionLocked = isLocked('nutrition');
  const { value: savedPlanId, isLoading: planLoading } = useObservedSetting(
    SETTINGS.fastingLastPlan,
    'FastingPlans.plan'
  );
  const { value: weeklyDays, isLoading: daysLoading } = useObservedSetting(
    SETTINGS.fastingWeeklyDays,
    'FastingPlans.weeklyDays'
  );
  const [history, setHistory] = useState<Fast[] | null>(null);
  const [hasError, setHasError] = useState(false);
  const [editing, setEditing] = useKeyedState<Fast | null>(() => null, [nutritionLocked]);
  const [now] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      const rows = await FastingService.listHistory(200);
      setHistory(rows.filter((row) => row.endedAt != null));
      setHasError(false);
    } catch (error) {
      handleError(error, 'FastingPlans.load', { showSnackbar: false });
      setHasError(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  useEffect(
    () =>
      subscribeFastingChanged(() => {
        void load();
      }),
    [load]
  );

  const isLoading = userLoading || planLoading || daysLoading || (history === null && !hasError);
  const savedPlan = getFastingPlan(savedPlanId);
  const selectedPlanId =
    savedPlan && isFastingPlanOffered(savedPlan, user?.dateOfBirth)
      ? savedPlan.id
      : DEFAULT_FASTING_PLAN_ID;
  const offered = offeredFastingPlans(user?.dateOfBirth);
  const dailyPlans = offered.filter((plan) => plan.kind === 'daily');
  const weeklyPlans = offered.filter((plan) => plan.kind === 'weekly');

  const selectPlan = (planId: FastingPlanId) => {
    void SettingsService.set(SETTINGS.fastingLastPlan, planId).catch((error) => {
      handleError(error, 'FastingPlans.selectPlan', {
        snackbarMessage: t('food.fasting.errors.generic'),
      });
    });
  };

  const deleteFast = async (fast: Fast) => {
    const deleted = await runWithUndo({
      run: () => FastingService.delete(fast.id),
      errorMessage: t('food.fasting.errors.generic'),
      errorContext: 'FastingPlans.delete',
      message: t('food.fasting.history.deleted'),
      undo: async () => {
        await FastingService.restore(fast.id);
        await load();
      },
      undoContext: 'FastingPlans.undoDelete',
    });
    if (deleted) {
      await load();
    }
  };

  const finished = history ?? [];
  const streak = fastingStreakDays(
    finished.map((fast) => ({
      startedAt: fast.startedAt,
      endedAt: fast.endedAt ?? null,
      targetMinutes: fast.targetMinutes,
      timezone: fast.timezone,
      planId: fast.planId,
    })),
    now,
    { planId: selectedPlanId, weeklyDays }
  );
  const average = fastingAverageMinutes(
    finished.map((fast) => ({
      startedAt: fast.startedAt,
      endedAt: fast.endedAt ?? null,
    }))
  );
  const hasHistory = finished.length > 0;
  const streakValue = hasHistory ? t('food.fasting.plans.streakDays', { count: streak }) : '—';
  const averageValue = average === null ? '—' : durationLabel(average, t, formatInteger);

  let body: ReactNode;
  if (isLoading) {
    body = (
      <View className="items-center justify-center py-8" testID="fasting-plans-loading">
        <ActivityIndicator size="large" color={theme.colors.accent.primary} />
      </View>
    );
  } else if (hasError && history === null) {
    body = (
      <ErrorStateCard
        icon={Moon}
        title={t('food.fasting.errors.generic')}
        description={t('food.fasting.errors.generic')}
        buttonLabel={t('common.tryAgain')}
        onButtonPress={() => void load()}
      />
    );
  } else {
    body = (
      <>
        <PlanList
          title={t('food.fasting.plans.daily')}
          plans={dailyPlans}
          selectedPlanId={selectedPlanId}
          onSelect={selectPlan}
        />
        <PlanList
          title={t('food.fasting.plans.weekly')}
          plans={weeklyPlans}
          selectedPlanId={selectedPlanId}
          onSelect={selectPlan}
        />

        <GenericCard variant="flat">
          <View className="gap-3 p-4">
            <Text className="text-sm font-medium text-text-secondary">
              {t('food.fasting.plans.historyTitle')}
            </Text>
            <View className="flex-row gap-4">
              <View className="min-w-0 flex-1 gap-0.5">
                <Text className="text-xs text-text-secondary">
                  {t('food.fasting.plans.streak')}
                </Text>
                <Text className="text-xl font-bold text-text-primary" testID="fasting-streak-value">
                  {streakValue}
                </Text>
              </View>
              <View className="min-w-0 flex-1 gap-0.5">
                <Text className="text-xs text-text-secondary">
                  {t('food.fasting.plans.average')}
                </Text>
                <Text
                  className="text-xl font-bold text-text-primary"
                  testID="fasting-average-value"
                >
                  {averageValue}
                </Text>
              </View>
            </View>
            {hasHistory ? null : (
              <Text className="text-sm text-text-secondary">
                {t('food.fasting.plans.historyEmpty')}
              </Text>
            )}
          </View>
        </GenericCard>

        {hasHistory ? (
          <View className="gap-2">
            {finished.map((fast) => (
              <HistoryRow
                key={fast.id}
                fast={fast}
                onEdit={() => setEditing(fast)}
                onDelete={() => void deleteFast(fast)}
              />
            ))}
          </View>
        ) : null}
      </>
    );
  }

  return (
    <MasterLayout>
      <ScreenHeader title={t('food.fasting.plans.title')} lockArea="nutrition" />
      <AreaLockGate area="nutrition">
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <View className="gap-4 px-4 py-4">
            {body}

            <Text className="px-1 text-xs leading-5 text-text-secondary" testID="fasting-notice">
              {t('food.fasting.plans.notice')}
            </Text>
          </View>
        </ScrollView>
      </AreaLockGate>

      {editing && !nutritionLocked ? (
        <FastingTimeEditModal
          mode="range"
          fastId={editing.id}
          startedAt={editing.startedAt}
          endedAt={editing.endedAt}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      ) : null}
    </MasterLayout>
  );
}
