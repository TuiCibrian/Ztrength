import { useRouter } from 'expo-router';
import { Moon, Settings } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import { NotificationsOffNotice } from '@/components/notifications/NotificationsOffNotice';
import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { Chip } from '@/components/theme/Chip';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { IconButton } from '@/components/theme/IconButton';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { Switch } from '@/components/theme/Switch';
import { TextButton } from '@/components/theme/TextButton';
import { WeekdayPicker } from '@/components/theme/WeekdayPicker';
import { FASTING_PLANS_ROUTE } from '@/constants/fastingRoutes';
import { SETTINGS } from '@/constants/settingDefinitions';
import { FastingService } from '@/database/services/FastingService';
import { SettingsService } from '@/database/services/SettingsService';
import { useActiveFast } from '@/hooks/useActiveFast';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useNotificationDelivery } from '@/hooks/useNotificationDelivery';
import { useObservedSetting } from '@/hooks/useObservedSetting';
import { useTheme } from '@/hooks/useTheme';
import { useUser } from '@/hooks/useUser';
import { FastingNotificationService } from '@/services/FastingNotificationService';
import { fastingErrorMessageKey } from '@/utils/fasting/errors';
import { fastingClock, formatFastMoment } from '@/utils/fasting/format';
import {
  DEFAULT_FASTING_PLAN_ID,
  fastingPlanHours,
  fastingPlanLabel,
  getFastingPlan,
  isFastingPlanOffered,
  isWeeklyFastingPlan,
  toggleFastingWeeklyDay,
  weeklyFastingDaysComplete,
} from '@/utils/fasting/plans';
import { fastingProgress } from '@/utils/fasting/progress';
import { handleError } from '@/utils/handleError';
import { getWeekdayLabels } from '@/utils/workout';

import { FastingRing } from './FastingRing';
import { FastingTimeEditModal } from './FastingTimeEditModal';

export function FastingScreenContent() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { locale, formatInteger } = useFormatAppNumber();
  const delivery = useNotificationDelivery();
  const { user, isLoading: userLoading } = useUser();
  const { fast, isLoading: fastLoading, hasError, reload } = useActiveFast();
  const { value: lastPlanId, isLoading: planLoading } = useObservedSetting(
    SETTINGS.fastingLastPlan,
    'FastingScreen.plan'
  );
  const { value: weeklyDays, isLoading: daysLoading } = useObservedSetting(
    SETTINGS.fastingWeeklyDays,
    'FastingScreen.weeklyDays'
  );
  const { value: notifyEnabled, isLoading: notifyLoading } = useObservedSetting(
    SETTINGS.fastingNotifyAtTarget,
    'FastingScreen.notify'
  );
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState<'start' | 'finish' | 'notify' | null>(null);
  const [actionErrorKey, setActionErrorKey] = useState<string | null>(null);
  const [editStartOpen, setEditStartOpen] = useState(false);

  useEffect(() => {
    if (!fast) {
      return;
    }

    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [fast]);

  const savedPlan = getFastingPlan(lastPlanId);
  const effectivePlan =
    savedPlan && isFastingPlanOffered(savedPlan, user?.dateOfBirth)
      ? savedPlan
      : (getFastingPlan(DEFAULT_FASTING_PLAN_ID) ?? savedPlan!);
  const [acceptedWarning, setAcceptedWarning] = useKeyedState<boolean>(
    () => false,
    [effectivePlan?.id]
  );

  const isLoading =
    fastLoading || planLoading || daysLoading || notifyLoading || (userLoading && !fast);

  const words = {
    today: t('food.fasting.today'),
    yesterday: t('food.fasting.yesterday'),
    tomorrow: t('food.fasting.tomorrow'),
  };

  const openPlans = () => router.push(FASTING_PLANS_ROUTE);

  const startFast = async () => {
    if (!effectivePlan || busy) {
      return;
    }

    if (effectivePlan.warning && !acceptedWarning) {
      return;
    }

    if (
      effectivePlan.kind === 'weekly' &&
      !weeklyFastingDaysComplete(effectivePlan.id, weeklyDays)
    ) {
      return;
    }

    setBusy('start');
    setActionErrorKey(null);
    try {
      await FastingService.start({ planId: effectivePlan.id });
      await FastingNotificationService.scheduleTarget().catch(() => undefined);
      await reload();
    } catch (error) {
      setActionErrorKey(fastingErrorMessageKey(error));
    } finally {
      setBusy(null);
    }
  };

  const finishFast = async () => {
    if (busy) {
      return;
    }

    setBusy('finish');
    setActionErrorKey(null);
    try {
      await FastingService.finishActive(Date.now());
      await FastingNotificationService.cancelTarget().catch(() => undefined);
      await reload();
    } catch (error) {
      setActionErrorKey(fastingErrorMessageKey(error));
    } finally {
      setBusy(null);
    }
  };

  const toggleNotify = async (next: boolean) => {
    if (busy) {
      return;
    }

    setBusy('notify');
    setActionErrorKey(null);
    try {
      if (next) {
        if (!delivery.appEnabled) {
          return;
        }

        const granted = await delivery.requestPermission();
        if (!granted) {
          return;
        }

        await SettingsService.set(SETTINGS.fastingNotifyAtTarget, true);
        await FastingNotificationService.scheduleTarget().catch(() => undefined);
      } else {
        await SettingsService.set(SETTINGS.fastingNotifyAtTarget, false);
        await FastingNotificationService.cancelTarget().catch(() => undefined);
      }
    } catch (error) {
      handleError(error, 'FastingScreen.toggleNotify', {
        snackbarMessage: t('food.fasting.errors.generic'),
      });
    } finally {
      setBusy(null);
    }
  };

  const toggleWeeklyDay = (day: number) => {
    if (
      effectivePlan.kind === 'weekly' &&
      !weeklyDays.includes(day) &&
      weeklyDays.length >= effectivePlan.lowCalorieDays
    ) {
      return;
    }

    void SettingsService.set(
      SETTINGS.fastingWeeklyDays,
      toggleFastingWeeklyDay(weeklyDays, day)
    ).catch((error) => {
      handleError(error, 'FastingScreen.toggleWeeklyDay', {
        snackbarMessage: t('food.fasting.errors.generic'),
      });
    });
  };

  const header = (
    <ScreenHeader
      title={t('food.fasting.title')}
      lockArea="nutrition"
      actions={
        <IconButton
          icon={Settings}
          accessibilityLabel={t('food.fasting.plans.title')}
          variant="ghost"
          onPress={openPlans}
          testID="fasting-open-plans"
        />
      }
    />
  );

  if (isLoading) {
    return (
      <MasterLayout>
        {header}
        <AreaLockGate area="nutrition">
          <View className="flex-1 items-center justify-center" testID="fasting-loading">
            <ActivityIndicator size="large" color={theme.colors.accent.primary} />
          </View>
        </AreaLockGate>
      </MasterLayout>
    );
  }

  if (hasError) {
    return (
      <MasterLayout>
        {header}
        <AreaLockGate area="nutrition">
          <View className="flex-1 items-center justify-center px-6">
            <ErrorStateCard
              icon={Moon}
              title={t('food.fasting.errors.generic')}
              description={t('food.fasting.errors.generic')}
              buttonLabel={t('common.tryAgain')}
              onButtonPress={() => void reload()}
            />
          </View>
        </AreaLockGate>
      </MasterLayout>
    );
  }

  if (fast) {
    const progress = fastingProgress(
      {
        startedAt: fast.startedAt,
        endedAt: null,
        targetMinutes: fast.targetMinutes,
      },
      now
    );
    const weekly = isWeeklyFastingPlan(fast.planId);
    const targetHours = formatInteger(fastingPlanHours(fast.targetMinutes));
    const summary = weekly
      ? t('food.fasting.active.summaryWeekly', { fasting: targetHours })
      : t('food.fasting.active.summaryDaily', {
          fasting: targetHours,
          eating: formatInteger(Math.max(0, fastingPlanHours(1440 - fast.targetMinutes))),
        });
    const startedLabel = formatFastMoment(fast.startedAt, now, locale, words);
    const endsLabel = formatFastMoment(progress.expectedEndAt, now, locale, words);
    const notifySwitchValue = notifyEnabled && !delivery.blocked;
    const notifySwitchDisabled = busy !== null || !delivery.appEnabled;

    return (
      <MasterLayout>
        {header}
        <AreaLockGate area="nutrition">
          <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
            <View className="gap-4 px-4 py-4">
              <GenericCard variant="flat">
                <View className="gap-4 p-4">
                  <Text className="text-base font-semibold text-text-primary">{summary}</Text>

                  <FastingRing
                    progress={progress.progress}
                    elapsedLabel={fastingClock(progress.elapsedMs)}
                    caption={
                      progress.targetReached
                        ? t('food.fasting.active.targetReached')
                        : t('food.fasting.active.ofTarget', {
                            hours: targetHours,
                          })
                    }
                    reached={progress.targetReached}
                  />

                  <View className="flex-row gap-2">
                    <View className="min-h-[52px] flex-1 items-center justify-center rounded-inner bg-bg-tint px-3 py-2">
                      <Text className="text-xs text-text-secondary">
                        {t('food.fasting.active.started')}
                      </Text>
                      <Text className="text-center text-sm font-medium text-text-primary">
                        {startedLabel}
                      </Text>
                    </View>
                    <View className="min-h-[52px] flex-1 items-center justify-center rounded-inner bg-bg-tint px-3 py-2">
                      <Text className="text-xs text-text-secondary">
                        {t('food.fasting.active.ends')}
                      </Text>
                      <Text className="text-center text-sm font-medium text-text-primary">
                        {endsLabel}
                      </Text>
                    </View>
                  </View>

                  <Button
                    label={t('food.fasting.active.endFast')}
                    variant="gradientCta"
                    width="full"
                    loading={busy === 'finish'}
                    disabled={busy !== null}
                    onPress={() => void finishFast()}
                    testID="fasting-end"
                  />
                  <Button
                    label={t('food.fasting.active.changeStart')}
                    variant="secondary"
                    width="full"
                    disabled={busy !== null}
                    onPress={() => setEditStartOpen(true)}
                    testID="fasting-change-start"
                  />
                  {actionErrorKey ? (
                    <Text
                      accessibilityRole="alert"
                      className="text-center text-sm text-status-error"
                      testID="fasting-action-error"
                    >
                      {t(actionErrorKey)}
                    </Text>
                  ) : null}
                </View>
              </GenericCard>

              <GenericCard variant="flat">
                <View className="gap-2 px-4 py-2">
                  <View className="flex-row items-center gap-3">
                    <Moon size={theme.iconSize.md} color={theme.colors.accent.primary} />
                    <Text className="min-w-0 flex-1 text-base font-medium text-text-primary">
                      {t('food.fasting.active.notifyMe')}
                    </Text>
                    <Switch
                      value={notifySwitchValue}
                      onValueChange={(value) => void toggleNotify(value)}
                      accessibilityLabel={t('food.fasting.active.notifyMe')}
                      disabled={notifySwitchDisabled}
                      testID="fasting-notify-switch"
                    />
                  </View>
                  <NotificationsOffNotice delivery={delivery} testID="fasting-notify-notices-off" />
                </View>
              </GenericCard>
            </View>
          </ScrollView>

          {editStartOpen ? (
            <FastingTimeEditModal
              mode="start"
              fastId={fast.id}
              startedAt={fast.startedAt}
              onClose={() => setEditStartOpen(false)}
              onSaved={() => {
                setEditStartOpen(false);
                void reload();
              }}
            />
          ) : null}
        </AreaLockGate>
      </MasterLayout>
    );
  }

  if (!effectivePlan) {
    return (
      <MasterLayout>
        {header}
        <AreaLockGate area="nutrition">
          <View className="flex-1 items-center justify-center px-6">
            <ErrorStateCard
              icon={Moon}
              title={t('food.fasting.errors.generic')}
              description={t('food.fasting.errors.generic')}
              buttonLabel={t('common.tryAgain')}
              onButtonPress={() => void reload()}
            />
          </View>
        </AreaLockGate>
      </MasterLayout>
    );
  }

  const plan = effectivePlan;
  const weekly = plan.kind === 'weekly';
  const daysComplete = weekly && weeklyFastingDaysComplete(plan.id, weeklyDays);
  const summary = weekly
    ? t('food.fasting.active.summaryWeekly', {
        fasting: formatInteger(fastingPlanHours(plan.fastingMinutes)),
      })
    : t('food.fasting.active.summaryDaily', {
        fasting: formatInteger(fastingPlanHours(plan.fastingMinutes)),
        eating: formatInteger(fastingPlanHours(plan.eatingMinutes)),
      });
  const canStart = !busy && (!plan.warning || acceptedWarning) && (!weekly || daysComplete);

  return (
    <MasterLayout>
      {header}
      <AreaLockGate area="nutrition">
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <View className="gap-4 px-4 py-4">
            <GenericCard variant="flat">
              <View className="gap-4 p-4">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-lg font-semibold text-text-primary">
                    {t('food.fasting.start.planLabel', {
                      plan: fastingPlanLabel(plan.id),
                    })}
                  </Text>
                  <TextButton
                    label={t('food.fasting.start.changePlan')}
                    onPress={openPlans}
                    testID="fasting-change-plan"
                  />
                </View>
                <Text className="text-sm text-text-secondary">{summary}</Text>

                {weekly ? (
                  <View className="gap-2">
                    <Text className="text-sm font-medium text-text-primary">
                      {t('food.fasting.start.weeklyDaysTitle')}
                    </Text>
                    <WeekdayPicker
                      days={getWeekdayLabels()}
                      selectedDays={weeklyDays}
                      onToggleDay={toggleWeeklyDay}
                    />
                    {!daysComplete ? (
                      <Text
                        className="text-sm text-text-secondary"
                        testID="fasting-weekly-days-hint"
                      >
                        {t('food.fasting.start.weeklyDaysHint', {
                          count: plan.lowCalorieDays,
                        })}
                      </Text>
                    ) : null}
                  </View>
                ) : null}

                {plan.warning ? (
                  <SkinBox
                    tone="warning"
                    nested
                    className="gap-3 rounded-control border-l-4 p-3"
                    style={{
                      backgroundColor: theme.colors.status.warning10,
                      borderColor: theme.colors.status.warning,
                      borderLeftWidth: 4,
                    }}
                  >
                    <Text className="text-sm font-semibold text-status-warning">
                      {t('food.fasting.warning.title')}
                    </Text>
                    <Text className="text-sm text-text-secondary">
                      {t('food.fasting.warning.body')}
                    </Text>
                    <Chip
                      label={t('food.fasting.warning.understand')}
                      role="checkbox"
                      selected={acceptedWarning}
                      onPress={() => setAcceptedWarning((value) => !value)}
                      testID="fasting-warning-accept"
                    />
                  </SkinBox>
                ) : null}

                <Button
                  label={t('food.fasting.start.startFast')}
                  variant="gradientCta"
                  width="full"
                  loading={busy === 'start'}
                  disabled={!canStart}
                  onPress={() => void startFast()}
                  testID="fasting-start"
                />
                {actionErrorKey ? (
                  <Text
                    accessibilityRole="alert"
                    className="text-center text-sm text-status-error"
                    testID="fasting-action-error"
                  >
                    {t(actionErrorKey)}
                  </Text>
                ) : null}
              </View>
            </GenericCard>
          </View>
        </ScrollView>
      </AreaLockGate>
    </MasterLayout>
  );
}
