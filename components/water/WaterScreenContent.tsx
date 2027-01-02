import { useRouter } from 'expo-router';
import { Edit, Trash2, WifiOff } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { GenericEditModal } from '@/components/modals/GenericEditModal';
import { getEditFields, saveRecord } from '@/components/modals/GenericEditModal/entityEditConfig';
import { Button } from '@/components/theme/Button';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { NumericTextField } from '@/components/theme/NumericTextField';
import { WATER_SETTINGS_ROUTE } from '@/constants/waterRoutes';
import type WaterLog from '@/database/models/WaterLog';
import type { WaterContainerInfo } from '@/database/services/WaterContainerService';
import { WaterService } from '@/database/services/WaterService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useWaterDayData } from '@/hooks/useWaterDayData';
import { useWaterWeekTotals } from '@/hooks/useWaterWeekTotals';
import { WaterNotificationService } from '@/services/WaterNotificationService';
import { localDayStartMs } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { runWithUndo } from '@/utils/undoSnackbar';
import { glassesRemainingMl } from '@/utils/water/glasses';
import { logMomentForDay } from '@/utils/water/logTime';
import { waterRules } from '@/utils/water/rules';
import { formatWaterInUnits } from '@/utils/water/volume';

import { WaterContainersGrid } from './WaterContainersGrid';
import { WaterLogList } from './WaterLogList';
import { WaterSummaryCard } from './WaterSummaryCard';
import { WaterWeekChart } from './WaterWeekChart';

type WaterScreenContentProps = {
  date: Date;
};

function parseAmountMl(input: string): number | null {
  const trimmed = input.trim().replace(',', '.');
  if (!trimmed) {
    return null;
  }

  const value = Number(trimmed);
  return Number.isFinite(value) ? Math.round(value) : null;
}

export function WaterScreenContent({ date }: WaterScreenContentProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { units } = useSettings();
  const { locale } = useFormatAppNumber();
  const todayMs = useLocalToday();
  const { data, isLoading, hasError, reload: reloadDay } = useWaterDayData(date);
  const { days, totals, elapsedDays, averageMl, reload: reloadWeek } = useWaterWeekTotals(date);
  const [busy, setBusy] = useState(false);
  const [otherVisible, setOtherVisible] = useState(false);
  const [otherInput, setOtherInput] = useState('');
  const [otherError, setOtherError] = useState<string | null>(null);
  const [menuLog, setMenuLog] = useState<WaterLog | null>(null);
  const [editingLog, setEditingLog] = useState<WaterLog | null>(null);

  const dayStart = localDayStartMs(date);
  const isToday = dayStart === todayMs;
  const { minAmountMl, maxAmountMl } = waterRules.logs;

  const reloadAll = useCallback(async () => {
    await Promise.all([reloadDay(), reloadWeek()]);
    inBackground(WaterNotificationService.scheduleWaterReminders(), 'waterScreen.reminders');
  }, [reloadDay, reloadWeek]);

  const addContainer = useCallback(
    async (container: WaterContainerInfo) => {
      if (busy) {
        return;
      }

      setBusy(true);
      try {
        await WaterService.addFromContainer(container.id, {
          loggedAt: logMomentForDay(date, new Date()),
        });
        await reloadAll();
      } catch (error) {
        handleError(error, 'WaterScreenContent.addContainer', {
          snackbarMessage: t('nutrition.water.errorSave'),
        });
      } finally {
        setBusy(false);
      }
    },
    [busy, date, reloadAll, t]
  );

  const openOther = () => {
    setOtherInput('');
    setOtherError(null);
    setOtherVisible(true);
  };

  const submitOther = async () => {
    if (busy) {
      return;
    }

    const amountMl = parseAmountMl(otherInput);
    if (amountMl === null || amountMl < minAmountMl || amountMl > maxAmountMl) {
      setOtherError(t('nutrition.water.amountInvalid', { min: minAmountMl, max: maxAmountMl }));
      return;
    }

    setBusy(true);
    try {
      await WaterService.add({
        amountMl,
        loggedAt: logMomentForDay(date, new Date()),
      });
      setOtherVisible(false);
      await reloadAll();
    } catch (error) {
      handleError(error, 'WaterScreenContent.addOther', {
        snackbarMessage: t('nutrition.water.errorSave'),
      });
    } finally {
      setBusy(false);
    }
  };

  const deleteLog = async (log: WaterLog) => {
    const deleted = await runWithUndo({
      run: () => WaterService.delete(log.id),
      errorMessage: t('nutrition.water.errorSave'),
      errorContext: 'WaterScreenContent.deleteLog',
      message: t('nutrition.water.entryDeleted'),
      undo: async () => {
        await WaterService.undoDelete(log.id);
        await reloadAll();
      },
      undoContext: 'WaterScreenContent.undoDeleteLog',
    });
    if (deleted) {
      await reloadAll();
    }
  };

  const menuItems = menuLog
    ? [
        {
          icon: Edit,
          iconColor: theme.colors.accent.primary,
          title: t('nutrition.water.manageLogs.editLog'),
          description: t('nutrition.water.manageLogs.editLogDesc'),
          onPress: () => {
            const log = menuLog;
            setMenuLog(null);
            setEditingLog(log);
          },
        },
        {
          icon: Trash2,
          iconColor: theme.colors.status.error,
          title: t('nutrition.water.manageLogs.deleteLog'),
          description: t('nutrition.water.manageLogs.deleteLogDesc'),
          titleColor: theme.colors.status.error,
          onPress: () => {
            const log = menuLog;
            setMenuLog(null);
            void deleteLog(log);
          },
        },
      ]
    : [];

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center" testID="water-screen-loading">
        <ActivityIndicator size="large" color={theme.colors.status.water} />
      </View>
    );
  }

  if (hasError || !data) {
    return (
      <View className="flex-1 items-center justify-center px-6">
        <ErrorStateCard
          icon={WifiOff}
          title={t('nutrition.water.loadError')}
          description={t('errors.somethingWentWrong')}
          buttonLabel={t('common.tryAgain')}
          onButtonPress={() => void reloadAll()}
        />
      </View>
    );
  }

  const goal = data.summary.goal;
  const drunkMl = data.summary.drunkMl;
  const goalLabel = goal ? formatWaterInUnits(locale, goal.totalMl, units) : null;
  const remainingLabel = goal
    ? formatWaterInUnits(locale, glassesRemainingMl(goal.totalMl, drunkMl), units)
    : '';
  const listTitle = isToday
    ? t('nutrition.water.today')
    : new Intl.DateTimeFormat(locale, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }).format(date);

  return (
    <>
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="gap-4 px-4 py-4">
          <WaterSummaryCard
            drunkMl={drunkMl}
            drunkLabel={formatWaterInUnits(locale, drunkMl, units)}
            goal={goal}
            goalLabel={goalLabel}
            remainingLabel={remainingLabel}
            onOpenSettings={() => router.push(WATER_SETTINGS_ROUTE)}
          >
            <WaterContainersGrid
              containers={data.containers}
              onAddContainer={(container) => void addContainer(container)}
              onOther={openOther}
              disabled={busy}
            />
          </WaterSummaryCard>

          <WaterWeekChart
            days={days}
            totals={totals}
            elapsedDays={elapsedDays}
            goalMl={goal?.totalMl ?? null}
            averageMl={averageMl}
            units={units}
          />

          <WaterLogList
            title={listTitle}
            logs={data.logs}
            workouts={data.workouts}
            onPressLog={setMenuLog}
          />
        </View>
      </ScrollView>

      <BottomPopUp
        visible={otherVisible}
        onClose={() => setOtherVisible(false)}
        title={t('nutrition.water.otherAmount')}
        footer={
          <Button
            label={t('nutrition.water.add')}
            onPress={() => void submitOther()}
            loading={busy}
            disabled={busy}
            width="full"
          />
        }
      >
        <View className="gap-3">
          <Text className="text-xs text-text-secondary">
            {t('nutrition.water.manageLogs.amountLabel')}
          </Text>
          <NumericTextField
            value={otherInput}
            onChangeText={(text) => {
              setOtherInput(text);
              setOtherError(null);
            }}
            integer
            size="hero"
            accessibilityLabel={t('nutrition.water.manageLogs.amountLabel')}
            placeholder="250"
            invalid={otherError !== null}
            testID="water-other-input"
          />
          {otherError ? (
            <Text className="text-center text-sm" style={{ color: theme.colors.status.error }}>
              {otherError}
            </Text>
          ) : null}
        </View>
      </BottomPopUp>

      {/* eslint-disable-next-line local/no-sibling-modals */}
      <BottomPopUpMenu
        visible={menuLog !== null}
        onClose={() => setMenuLog(null)}
        title={t('nutrition.water.entryMenuTitle')}
        items={menuItems}
      />

      {/* eslint-disable-next-line local/no-sibling-modals */}
      <GenericEditModal
        visible={editingLog !== null}
        onClose={() => setEditingLog(null)}
        title={t('nutrition.water.manageLogs.editLog')}
        fields={getEditFields('waterLog', units)}
        initialValues={
          editingLog
            ? { amountMl: editingLog.amountMl, timezone: editingLog.timezone }
            : { amountMl: '', timezone: '' }
        }
        onSave={async (values) => {
          if (!editingLog) {
            return;
          }

          await saveRecord('waterLog', editingLog.id, values, { units });
          await reloadAll();
        }}
      />
    </>
  );
}
