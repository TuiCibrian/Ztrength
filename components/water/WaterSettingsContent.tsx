import { useFocusEffect, useRouter } from 'expo-router';
import { Check, ChevronRight, WifiOff } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { GenericCard } from '@/components/cards/GenericCard';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import { SkinPressable } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { ListRow } from '@/components/theme/ListRow';
import { NumericTextField } from '@/components/theme/NumericTextField';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { Switch } from '@/components/theme/Switch';
import { SETTINGS } from '@/constants/settingDefinitions';
import { waterContainerRoute } from '@/constants/waterRoutes';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import {
  type WaterContainerInfo,
  WaterContainerService,
} from '@/database/services/WaterContainerService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { NotificationService } from '@/services/NotificationService';
import { WaterNotificationService } from '@/services/WaterNotificationService';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { showSnackbar } from '@/utils/snackbarService';
import { automaticWaterGoalMl } from '@/utils/water/goal';
import { waterRules } from '@/utils/water/rules';
import { formatWaterInUnits } from '@/utils/water/volume';
import { loadWaterWidgetInputs } from '@/widgets/waterWidgetData';

import { WaterContainerIcon } from './WaterDrawings';
import { WaterWidgetPreview } from './WaterWidgetPreview';

const HOURS_PER_ROW = 6;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

function formatHour(hour: number, formatInteger: (value: number) => string) {
  return `${formatInteger(hour)}:00`;
}

export function WaterSettingsContent() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { units } = useSettings();
  const { locale, formatInteger } = useFormatAppNumber();
  const { manualMinMl, manualMaxMl } = waterRules.goal;
  const { minEveryHours, maxEveryHours } = waterRules.reminders;

  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [automatic, setAutomatic] = useState(true);
  const [workoutBonus, setWorkoutBonus] = useState(true);
  const [manualGoalMl, setManualGoalMl] = useState<number | null>(null);
  const [remindersEnabled, setRemindersEnabled] = useState(false);
  const [startHour, setStartHour] = useState(waterRules.reminders.defaultStartHour);
  const [endHour, setEndHour] = useState(waterRules.reminders.defaultEndHour);
  const [everyHours, setEveryHours] = useState(waterRules.reminders.defaultEveryHours);
  const [weightKg, setWeightKg] = useState<number | null>(null);
  const [containers, setContainers] = useState<WaterContainerInfo[]>([]);
  const [widgetInputs, setWidgetInputs] = useState<{
    drunkMl: number;
    goalMl: number;
  } | null>(null);
  const [manualVisible, setManualVisible] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);
  const [hoursVisible, setHoursVisible] = useState(false);
  const [frequencyVisible, setFrequencyVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [
        nextAutomatic,
        nextWorkoutBonus,
        nextManualGoalMl,
        nextRemindersEnabled,
        nextStartHour,
        nextEndHour,
        nextEveryHours,
        nextWeightKg,
        nextContainers,
        nextWidgetInputs,
      ] = await Promise.all([
        SettingsService.get(SETTINGS.waterGoalAutomatic),
        SettingsService.get(SETTINGS.waterWorkoutBonus),
        SettingsService.get(SETTINGS.waterManualGoalMl),
        SettingsService.get(SETTINGS.waterRemindersEnabled),
        SettingsService.get(SETTINGS.waterReminderStartHour),
        SettingsService.get(SETTINGS.waterReminderEndHour),
        SettingsService.get(SETTINGS.waterReminderEveryHours),
        UserMetricService.getLatestWeightKg(),
        WaterContainerService.list(),
        loadWaterWidgetInputs(new Date()),
      ]);
      setAutomatic(nextAutomatic);
      setWorkoutBonus(nextWorkoutBonus);
      setManualGoalMl(nextManualGoalMl);
      setRemindersEnabled(nextRemindersEnabled);
      setStartHour(nextStartHour);
      setEndHour(nextEndHour);
      setEveryHours(nextEveryHours);
      setWeightKg(nextWeightKg);
      setContainers(nextContainers);
      setWidgetInputs({ drunkMl: nextWidgetInputs.drunkMl, goalMl: nextWidgetInputs.goalMl });
      setHasError(false);
    } catch (error) {
      handleError(error, 'WaterSettingsContent.load', { showSnackbar: false });
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const refreshWidgetInputs = useCallback(async () => {
    try {
      const inputs = await loadWaterWidgetInputs(new Date());
      setWidgetInputs({ drunkMl: inputs.drunkMl, goalMl: inputs.goalMl });
    } catch (error) {
      handleError(error, 'WaterSettingsContent.refreshWidgetInputs', { showSnackbar: false });
    }
  }, []);

  const reschedule = () =>
    inBackground(WaterNotificationService.scheduleWaterReminders(), 'waterSettings.reminders');

  const saveError = (error: unknown, context: string) => {
    handleError(error, context, {
      snackbarMessage: t('nutrition.water.settings.saveError'),
    });
  };

  const toggleAutomatic = async (next: boolean) => {
    setAutomatic(next);
    try {
      await SettingsService.set(SETTINGS.waterGoalAutomatic, next);
      reschedule();
      await refreshWidgetInputs();
    } catch (error) {
      setAutomatic(!next);
      saveError(error, 'WaterSettingsContent.toggleAutomatic');
    }
  };

  const toggleWorkoutBonus = async (next: boolean) => {
    setWorkoutBonus(next);
    try {
      await SettingsService.set(SETTINGS.waterWorkoutBonus, next);
      reschedule();
      await refreshWidgetInputs();
    } catch (error) {
      setWorkoutBonus(!next);
      saveError(error, 'WaterSettingsContent.toggleWorkoutBonus');
    }
  };

  const toggleReminders = async (next: boolean) => {
    if (next) {
      try {
        const granted = await NotificationService.requestPermissions();
        if (!granted) {
          showSnackbar('error', t('nutrition.water.settings.permissionDenied'));
          return;
        }

        setRemindersEnabled(true);
        await Promise.all([
          SettingsService.setNotifications(true),
          SettingsService.set(SETTINGS.waterRemindersEnabled, true),
        ]);
        reschedule();
      } catch (error) {
        setRemindersEnabled(false);
        saveError(error, 'WaterSettingsContent.toggleReminders');
      }

      return;
    }

    setRemindersEnabled(false);
    try {
      await SettingsService.set(SETTINGS.waterRemindersEnabled, false);
      reschedule();
    } catch (error) {
      setRemindersEnabled(true);
      saveError(error, 'WaterSettingsContent.toggleReminders');
    }
  };

  const openManual = () => {
    setManualInput(manualGoalMl === null ? '' : String(manualGoalMl));
    setManualError(null);
    setManualVisible(true);
  };

  const saveManual = async () => {
    const parsed = Number(manualInput.trim().replace(',', '.'));
    if (!Number.isFinite(parsed)) {
      setManualError(t('nutrition.water.amountInvalid', { min: manualMinMl, max: manualMaxMl }));
      return;
    }

    const value = Math.round(parsed);
    if (value < manualMinMl || value > manualMaxMl) {
      setManualError(t('nutrition.water.amountInvalid', { min: manualMinMl, max: manualMaxMl }));
      return;
    }

    setBusy(true);
    try {
      await SettingsService.set(SETTINGS.waterManualGoalMl, value);
      setManualGoalMl(value);
      setManualVisible(false);
      reschedule();
      await refreshWidgetInputs();
    } catch (error) {
      saveError(error, 'WaterSettingsContent.saveManual');
    } finally {
      setBusy(false);
    }
  };

  const chooseStartHour = async (hour: number) => {
    const nextEnd = Math.max(endHour, hour + 1);
    if (hour >= 23 || nextEnd > 23) {
      return;
    }

    const previous = { startHour, endHour };
    setStartHour(hour);
    setEndHour(nextEnd);
    try {
      await SettingsService.set(SETTINGS.waterReminderStartHour, hour);
      if (nextEnd !== endHour) {
        await SettingsService.set(SETTINGS.waterReminderEndHour, nextEnd);
      }

      reschedule();
    } catch (error) {
      setStartHour(previous.startHour);
      setEndHour(previous.endHour);
      saveError(error, 'WaterSettingsContent.chooseStartHour');
    }
  };

  const chooseEndHour = async (hour: number) => {
    const nextStart = Math.min(startHour, hour - 1);
    if (hour <= 0 || nextStart < 0) {
      return;
    }

    const previous = { startHour, endHour };
    setEndHour(hour);
    setStartHour(nextStart);
    try {
      await SettingsService.set(SETTINGS.waterReminderEndHour, hour);
      if (nextStart !== startHour) {
        await SettingsService.set(SETTINGS.waterReminderStartHour, nextStart);
      }

      reschedule();
    } catch (error) {
      setStartHour(previous.startHour);
      setEndHour(previous.endHour);
      saveError(error, 'WaterSettingsContent.chooseEndHour');
    }
  };

  const chooseEveryHours = async (value: number) => {
    const previous = everyHours;
    setEveryHours(value);
    setFrequencyVisible(false);
    try {
      await SettingsService.set(SETTINGS.waterReminderEveryHours, value);
      reschedule();
    } catch (error) {
      setEveryHours(previous);
      saveError(error, 'WaterSettingsContent.chooseEveryHours');
    }
  };

  if (isLoading) {
    return (
      <MasterLayout>
        <ScreenHeader title={t('nutrition.water.settings.title')} lockArea="nutrition" />
        <AreaLockGate area="nutrition">
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color={theme.colors.status.water} />
          </View>
        </AreaLockGate>
      </MasterLayout>
    );
  }

  if (hasError) {
    return (
      <MasterLayout>
        <ScreenHeader title={t('nutrition.water.settings.title')} lockArea="nutrition" />
        <AreaLockGate area="nutrition">
          <View className="flex-1 items-center justify-center px-6">
            <ErrorStateCard
              icon={WifiOff}
              title={t('nutrition.water.loadError')}
              description={t('errors.somethingWentWrong')}
              onButtonPress={() => void load()}
            />
          </View>
        </AreaLockGate>
      </MasterLayout>
    );
  }

  const autoGoalMl = automaticWaterGoalMl(weightKg);
  const weightLabel =
    weightKg !== null
      ? t(units === 'imperial' ? 'common.weightFormatLbs' : 'common.weightFormatKg', {
          value: formatDisplayWeightKg(locale, units, weightKg),
        })
      : null;
  const automaticSubtitle =
    weightLabel !== null && autoGoalMl !== null
      ? t('nutrition.water.settings.automaticGoalValue', {
          weight: weightLabel,
          goal: formatWaterInUnits(locale, autoGoalMl, units),
        })
      : t('nutrition.water.settings.automaticGoalNoWeight');
  const manualLabel =
    manualGoalMl !== null
      ? formatWaterInUnits(locale, manualGoalMl, units)
      : t('nutrition.water.setGoal');
  const hoursLabel = t('nutrition.water.settings.remindersHoursValue', {
    start: formatHour(startHour, formatInteger),
    end: formatHour(endHour, formatInteger),
  });
  const everyLabel = t('nutrition.water.settings.remindersEvery', { count: everyHours });
  const frequencyOptions = Array.from(
    { length: maxEveryHours - minEveryHours + 1 },
    (_, index) => minEveryHours + index
  );

  const hourCell = (
    hour: number,
    selected: boolean,
    disabled: boolean,
    onPress: () => void,
    prefix: string
  ) => (
    <SkinPressable
      key={`${prefix}-${hour}`}
      tone={selected ? 'primary' : 'neutral'}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={`${prefix}-${hour}`}
      className="min-h-10 flex-1 items-center justify-center rounded-control border active:opacity-80"
      style={{
        borderColor: selected ? theme.colors.status.water : theme.colors.border.light,
        backgroundColor: selected ? theme.colors.status.water10 : theme.colors.background.primary,
        opacity: disabled ? theme.colors.opacity.medium : 1,
      }}
    >
      <Text className="text-xs font-medium text-text-primary" numberOfLines={1}>
        {formatHour(hour, formatInteger)}
      </Text>
    </SkinPressable>
  );

  return (
    <MasterLayout>
      <ScreenHeader title={t('nutrition.water.settings.title')} lockArea="nutrition" />
      <AreaLockGate area="nutrition">
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <View className="gap-4 px-4 py-4">
            <GenericCard variant="flat">
              <View className="gap-3 p-4">
                <View className="flex-row items-center gap-3">
                  <View className="min-w-0 flex-1">
                    <Text className="text-base font-medium text-text-primary">
                      {t('nutrition.water.settings.automaticGoal')}
                    </Text>
                    <Text className="text-xs text-text-secondary">{automaticSubtitle}</Text>
                  </View>
                  <Switch
                    value={automatic}
                    onValueChange={(value) => void toggleAutomatic(value)}
                    accessibilityLabel={t('nutrition.water.settings.automaticGoal')}
                    testID="water-setting-automatic"
                  />
                </View>

                {!automatic || weightKg === null ? (
                  <ListRow
                    title={t('nutrition.water.settings.manualGoal')}
                    value={manualLabel}
                    variant="card"
                    onPress={openManual}
                    testID="water-setting-manual-goal"
                  />
                ) : null}

                <View className="flex-row items-center gap-3">
                  <View className="min-w-0 flex-1">
                    <Text className="text-base font-medium text-text-primary">
                      {t('nutrition.water.settings.workoutBonus')}
                    </Text>
                    <Text className="text-xs text-text-secondary">
                      {t('nutrition.water.settings.workoutBonusValue')}
                    </Text>
                  </View>
                  <Switch
                    value={workoutBonus}
                    onValueChange={(value) => void toggleWorkoutBonus(value)}
                    accessibilityLabel={t('nutrition.water.settings.workoutBonus')}
                    testID="water-setting-workout-bonus"
                  />
                </View>
              </View>
            </GenericCard>

            <GenericCard variant="flat">
              <View className="p-4">
                <Text className="mb-1 text-base font-semibold text-text-primary">
                  {t('nutrition.water.settings.containers')}
                </Text>
                {containers.map((container, index) => {
                  const name =
                    container.name || t(`nutrition.water.containerNames.${container.drawing}`);
                  return (
                    <Pressable
                      key={container.id}
                      accessibilityRole="button"
                      onPress={() => router.push(waterContainerRoute(container.id))}
                      testID={`water-settings-container-${container.id}`}
                      className="min-h-12 flex-row items-center gap-3 py-2.5 active:opacity-70"
                      style={{
                        borderBottomWidth: index === containers.length - 1 ? 0 : 1,
                        borderBottomColor: theme.colors.border.light,
                      }}
                    >
                      <WaterContainerIcon
                        drawing={container.drawing}
                        size={theme.iconSize.lg}
                        color={theme.colors.status.water}
                      />
                      <Text className="flex-1 text-sm font-medium text-text-primary">{name}</Text>
                      <Text className="text-sm text-text-secondary">
                        {formatWaterInUnits(locale, container.amountMl, units)}
                      </Text>
                      <ChevronRight size={theme.iconSize.sm} color={theme.colors.text.tertiary} />
                    </Pressable>
                  );
                })}
              </View>
            </GenericCard>

            <GenericCard variant="flat">
              <View className="gap-3 p-4">
                <View className="flex-row items-center gap-3">
                  <View className="min-w-0 flex-1">
                    <Text className="text-base font-medium text-text-primary">
                      {t('nutrition.water.settings.reminders')}
                    </Text>
                    <Text className="text-xs text-text-secondary">
                      {t('nutrition.water.settings.remindersSubtitle')}
                    </Text>
                  </View>
                  <Switch
                    value={remindersEnabled}
                    onValueChange={(value) => void toggleReminders(value)}
                    accessibilityLabel={t('nutrition.water.settings.reminders')}
                    testID="water-setting-reminders"
                  />
                </View>

                {remindersEnabled ? (
                  <>
                    <ListRow
                      title={t('nutrition.water.settings.remindersHours')}
                      value={hoursLabel}
                      variant="card"
                      onPress={() => setHoursVisible(true)}
                      testID="water-setting-hours"
                    />
                    <ListRow
                      title={t('nutrition.water.settings.remindersEvery')}
                      value={everyLabel}
                      variant="card"
                      onPress={() => setFrequencyVisible(true)}
                      testID="water-setting-frequency"
                    />
                  </>
                ) : null}
              </View>
            </GenericCard>

            <View className="gap-1.5">
              <Text className="text-[13px] font-medium text-text-secondary">
                {t('nutrition.water.settings.widgetTitle')}
              </Text>
              <View
                testID="water-widget-preview-stage"
                className="-mx-4 px-[26px] py-5"
                style={{ backgroundColor: theme.colors.background.tint }}
              >
                {widgetInputs ? (
                  <WaterWidgetPreview drunkMl={widgetInputs.drunkMl} goalMl={widgetInputs.goalMl} />
                ) : null}
              </View>
            </View>
          </View>
        </ScrollView>

        <BottomPopUp
          visible={manualVisible}
          onClose={() => setManualVisible(false)}
          title={t('nutrition.water.settings.manualGoal')}
          footer={
            <Button
              label={t('common.save')}
              onPress={() => void saveManual()}
              loading={busy}
              disabled={busy}
              width="full"
            />
          }
        >
          <View className="gap-3">
            <Text className="text-xs text-text-secondary">
              {t('nutrition.water.settings.manualGoalLabel')}
            </Text>
            <NumericTextField
              value={manualInput}
              onChangeText={(text) => {
                setManualInput(text);
                setManualError(null);
              }}
              integer
              size="hero"
              accessibilityLabel={t('nutrition.water.settings.manualGoalLabel')}
              placeholder="2000"
              invalid={manualError !== null}
              testID="water-manual-goal-input"
            />
            {manualError ? (
              <Text className="text-center text-sm" style={{ color: theme.colors.status.error }}>
                {manualError}
              </Text>
            ) : null}
          </View>
        </BottomPopUp>

        {/* eslint-disable-next-line local/no-sibling-modals */}
        <BottomPopUp
          visible={hoursVisible}
          onClose={() => setHoursVisible(false)}
          title={t('nutrition.water.settings.remindersHours')}
        >
          <View className="gap-4">
            <View className="gap-2">
              <Text className="text-sm font-semibold text-text-primary">
                {t('nutrition.water.settings.hoursStartTitle')}
              </Text>
              {Array.from({ length: 24 / HOURS_PER_ROW }, (_, rowIndex) => (
                <View key={`start-row-${rowIndex}`} className="flex-row gap-2">
                  {HOURS.slice(rowIndex * HOURS_PER_ROW, (rowIndex + 1) * HOURS_PER_ROW).map(
                    (hour) =>
                      hourCell(
                        hour,
                        startHour === hour,
                        hour >= 23,
                        () => void chooseStartHour(hour),
                        'water-start-hour'
                      )
                  )}
                </View>
              ))}
            </View>
            <View className="gap-2">
              <Text className="text-sm font-semibold text-text-primary">
                {t('nutrition.water.settings.hoursEndTitle')}
              </Text>
              {Array.from({ length: 24 / HOURS_PER_ROW }, (_, rowIndex) => (
                <View key={`end-row-${rowIndex}`} className="flex-row gap-2">
                  {HOURS.slice(rowIndex * HOURS_PER_ROW, (rowIndex + 1) * HOURS_PER_ROW).map(
                    (hour) =>
                      hourCell(
                        hour,
                        endHour === hour,
                        hour <= 0,
                        () => void chooseEndHour(hour),
                        'water-end-hour'
                      )
                  )}
                </View>
              ))}
            </View>
          </View>
        </BottomPopUp>

        {/* eslint-disable-next-line local/no-sibling-modals */}
        <BottomPopUp
          visible={frequencyVisible}
          onClose={() => setFrequencyVisible(false)}
          title={t('nutrition.water.settings.frequencyTitle')}
        >
          <View className="gap-2">
            {frequencyOptions.map((value) => {
              const selected = value === everyHours;
              return (
                <SkinPressable
                  key={value}
                  tone={selected ? 'primary' : 'neutral'}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => void chooseEveryHours(value)}
                  testID={`water-frequency-${value}`}
                  className="min-h-12 flex-row items-center gap-3 rounded-control border px-4 py-2 active:opacity-80"
                  style={{
                    borderColor: selected ? theme.colors.status.water : theme.colors.border.light,
                    backgroundColor: selected
                      ? theme.colors.status.water10
                      : theme.colors.background.primary,
                  }}
                >
                  <Text className="flex-1 text-sm text-text-primary">
                    {t('nutrition.water.settings.remindersEvery', { count: value })}
                  </Text>
                  {selected ? (
                    <Check size={theme.iconSize.md} color={theme.colors.status.water} />
                  ) : null}
                </SkinPressable>
              );
            })}
          </View>
        </BottomPopUp>
      </AreaLockGate>
    </MasterLayout>
  );
}
