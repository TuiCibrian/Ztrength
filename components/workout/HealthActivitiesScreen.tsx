import { useFocusEffect } from 'expo-router';
import { Check, Plus, Watch, X } from 'lucide-react-native';
import { type ReactNode, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { IconButton } from '@/components/theme/IconButton';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { SETTINGS } from '@/constants/settingDefinitions';
import { useSnackbar } from '@/context/SnackbarContext';
import { SettingsService } from '@/database/services/SettingsService';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useObservedSetting } from '@/hooks/useObservedSetting';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { requestHealthActivityPermissions } from '@/services/healthActivities';
import {
  addHealthActivity,
  dismissHealthActivity,
  syncHealthActivities,
} from '@/services/healthActivitiesSync';
import { activityIcon, activityNameKey } from '@/utils/activityCatalogue';
import { formatDistance } from '@/utils/cardioFormat';
import { handleError } from '@/utils/handleError';
import {
  EMPTY_HEALTH_ACTIVITY_OVERVIEW,
  type HealthActivityOverview,
  type HealthActivityOverviewItem,
  type HealthActivityRecord,
} from '@/utils/healthActivities';
import {
  formatHealthActivityDuration,
  formatHealthActivityWhen,
} from '@/utils/healthActivityFormat';

function CardHeader({
  title,
  count,
  formatInteger,
}: {
  title: string;
  count?: number;
  formatInteger: (value: number) => string;
}) {
  return (
    <View className="mb-1 flex-row items-center justify-between gap-2">
      <Text className="text-base font-semibold text-text-primary">{title}</Text>
      {count === undefined ? null : (
        <Text className="text-sm tabular-nums text-text-secondary">{formatInteger(count)}</Text>
      )}
    </View>
  );
}

export function HealthActivitiesScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { units } = useSettings();
  const { locale, formatInteger } = useFormatAppNumber();
  const dateFnsLocale = useDateFnsLocale();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const { showSnackbar } = useSnackbar();
  const { value: enabled, isLoading: enabledLoading } = useObservedSetting(
    SETTINGS.readHealthActivities,
    'HealthActivitiesScreen.enabled'
  );
  const { value: askBeforeAdding, isLoading: askLoading } = useObservedSetting(
    SETTINGS.healthActivitiesAskBeforeAdding,
    'HealthActivitiesScreen.askBeforeAdding'
  );
  const [overview, setOverview] = useState<HealthActivityOverview>(EMPTY_HEALTH_ACTIVITY_OVERVIEW);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [busyRecordId, setBusyRecordId] = useState<string | null>(null);
  const [isToggling, setIsToggling] = useState(false);

  const load = useCallback(async (reset: boolean) => {
    if (reset) {
      setIsLoading(true);
    }

    setHasError(false);
    try {
      const next = await syncHealthActivities({ now: Date.now() });
      setOverview(next);
    } catch (error) {
      handleError(error, 'HealthActivitiesScreen.load', { showSnackbar: false });
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (enabledLoading) {
        return;
      }

      if (!enabled) {
        setOverview(EMPTY_HEALTH_ACTIVITY_OVERVIEW);
        setHasError(false);
        setIsLoading(false);
        return;
      }

      void load(false);
    }, [enabled, enabledLoading, load])
  );

  const enable = async () => {
    if (isToggling) {
      return;
    }

    setIsToggling(true);
    try {
      const granted = await requestHealthActivityPermissions();
      if (!granted) {
        showSnackbar('error', t('healthConnect.permissionsDenied'));
        return;
      }

      await SettingsService.set(SETTINGS.readHealthActivities, true);
      await load(true);
    } catch (error) {
      handleError(error, 'HealthActivitiesScreen.enable', {
        snackbarMessage: t('healthConnect.activities.saveError'),
      });
    } finally {
      setIsToggling(false);
    }
  };

  const disable = async () => {
    if (isToggling) {
      return;
    }

    setIsToggling(true);
    try {
      await SettingsService.set(SETTINGS.readHealthActivities, false);
      setOverview(EMPTY_HEALTH_ACTIVITY_OVERVIEW);
      setHasError(false);
    } catch (error) {
      handleError(error, 'HealthActivitiesScreen.disable', {
        snackbarMessage: t('healthConnect.activities.saveError'),
      });
    } finally {
      setIsToggling(false);
    }
  };

  const toggleAsk = async (next: boolean) => {
    if (isToggling) {
      return;
    }

    setIsToggling(true);
    try {
      await SettingsService.set(SETTINGS.healthActivitiesAskBeforeAdding, next);
      if (enabled) {
        await load(false);
      }
    } catch (error) {
      handleError(error, 'HealthActivitiesScreen.toggleAsk', {
        snackbarMessage: t('healthConnect.activities.saveError'),
      });
    } finally {
      setIsToggling(false);
    }
  };

  const add = async (record: HealthActivityRecord) => {
    if (busyRecordId) {
      return;
    }

    setBusyRecordId(record.sourceRecordId);
    try {
      await addHealthActivity(record);
      await load(false);
      const sport = record.sport ?? 'walk';
      showSnackbar(
        'success',
        t('healthConnect.activities.added', { activity: t(activityNameKey(sport)) })
      );
    } catch (error) {
      handleError(error, 'HealthActivitiesScreen.add', {
        snackbarMessage: t('healthConnect.activities.addError'),
      });
    } finally {
      setBusyRecordId(null);
    }
  };

  const dismiss = async (record: HealthActivityRecord) => {
    if (busyRecordId) {
      return;
    }

    setBusyRecordId(record.sourceRecordId);
    try {
      await dismissHealthActivity(record);
      await load(false);
    } catch (error) {
      handleError(error, 'HealthActivitiesScreen.dismiss', {
        snackbarMessage: t('healthConnect.activities.dismissError'),
      });
    } finally {
      setBusyRecordId(null);
    }
  };

  const sportName = (sport: string | null) => t(activityNameKey(sport ?? 'walk'));

  const recordTitle = (record: HealthActivityRecord) => {
    const name = sportName(record.sport);
    if (record.distanceM != null && record.distanceM > 0) {
      return t('healthConnect.activities.rowWithDistance', {
        sport: name,
        distance: formatDistance(locale, record.distanceM, units),
      });
    }

    return name;
  };

  const recordSubtitle = (record: HealthActivityRecord) => {
    const when = formatHealthActivityWhen(record.startedAt, new Date(), dateFnsLocale, t);
    const duration = formatHealthActivityDuration(
      (record.endedAt - record.startedAt) / 1000,
      t,
      formatInteger
    );
    if (record.caloriesKcal != null && record.caloriesKcal > 0) {
      return t('healthConnect.activities.rowSubtitle', {
        when,
        duration,
        energy: formatEnergyWithUnit(record.caloriesKcal),
      });
    }

    return t('healthConnect.activities.rowSubtitleNoEnergy', { when, duration });
  };

  const pendingRow = (record: HealthActivityRecord, index: number, total: number) => {
    const sport = record.sport ?? 'walk';
    const Icon = activityIcon(sport);
    const name = sportName(sport);
    const busy = busyRecordId !== null;

    return (
      <View
        key={record.sourceRecordId}
        testID={`health-activity-pending-${record.sourceRecordId}`}
        className={`flex-row items-center gap-3 py-3 ${index === total - 1 ? '' : 'border-b border-border-light'}`}
      >
        <View className="w-5 items-center">
          <Icon size={theme.iconSize.md} color={theme.colors.text.secondary} />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="text-sm font-medium text-text-primary" numberOfLines={2}>
            {recordTitle(record)}
          </Text>
          <Text className="text-xs text-text-secondary" numberOfLines={2}>
            {recordSubtitle(record)}
          </Text>
        </View>
        <View className="flex-row items-center gap-1">
          <IconButton
            icon={X}
            variant="ghost"
            size="sm"
            accessibilityLabel={t('healthConnect.activities.dismiss', { sport: name })}
            onPress={() => void dismiss(record)}
            disabled={busy}
            testID={`health-activity-dismiss-${record.sourceRecordId}`}
          />
          <IconButton
            icon={Plus}
            variant="filled"
            size="sm"
            accessibilityLabel={t('healthConnect.activities.add', { sport: name })}
            onPress={() => void add(record)}
            disabled={busy}
            testID={`health-activity-add-${record.sourceRecordId}`}
          />
        </View>
      </View>
    );
  };

  const loggedRow = (item: HealthActivityOverviewItem, index: number, total: number) => {
    const Icon = activityIcon(item.sport);
    return (
      <View
        key={item.record.sourceRecordId}
        testID={`health-activity-logged-${item.record.sourceRecordId}`}
        className={`flex-row items-center gap-3 py-3 ${index === total - 1 ? '' : 'border-b border-border-light'}`}
      >
        <View className="w-5 items-center">
          <Icon size={theme.iconSize.md} color={theme.colors.text.secondary} />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="text-sm font-medium text-text-primary" numberOfLines={2}>
            {sportName(item.sport)}
          </Text>
          <Text className="text-xs text-text-secondary" numberOfLines={2}>
            {t('healthConnect.activities.loggedBoth')}
          </Text>
        </View>
        <View
          accessibilityLabel={t('healthConnect.activities.loggedLabel')}
          testID={`health-activity-logged-check-${item.record.sourceRecordId}`}
          className="h-6 w-6 items-center justify-center rounded-full"
          style={{ backgroundColor: theme.colors.status.success20 }}
        >
          <Check size={theme.iconSize.sm} color={theme.colors.status.success} />
        </View>
      </View>
    );
  };

  const settingsCard = (
    <ToggleInput
      items={[
        {
          key: 'bring',
          label: t('healthConnect.activities.bring'),
          subtitle: t('healthConnect.activities.bringHint'),
          icon: <Watch size={theme.iconSize.lg} color={theme.colors.text.secondary} />,
          value: enabled,
          onValueChange: (next) => void (next ? enable() : disable()),
          disabled: isToggling || enabledLoading || askLoading,
        },
        {
          key: 'ask',
          label: t('healthConnect.activities.ask'),
          value: askBeforeAdding,
          onValueChange: (next) => void toggleAsk(next),
          disabled: isToggling || enabledLoading || askLoading,
        },
      ]}
    />
  );

  let body: ReactNode;
  if (enabledLoading || askLoading || (enabled && isLoading)) {
    body = (
      <GenericCard>
        <View className="items-center gap-3 p-6">
          <ActivityIndicator size="small" color={theme.colors.text.secondary} />
          <Text className="text-sm text-text-secondary">{t('common.loading')}</Text>
        </View>
      </GenericCard>
    );
  } else if (enabled && hasError) {
    body = (
      <ErrorStateCard
        icon={Watch}
        title={t('healthConnect.activities.loadError')}
        description={t('errors.somethingWentWrong')}
        onButtonPress={() => void load(true)}
      />
    );
  } else if (!enabled) {
    body = (
      <EmptyStateCard
        icon={Watch}
        title={t('healthConnect.activities.disabledTitle')}
        description={t('healthConnect.activities.disabledDescription')}
        buttonLabel={t('healthConnect.activities.enable')}
        onButtonPress={() => void enable()}
      />
    );
  } else if (overview.pending.length === 0 && overview.logged.length === 0) {
    body = (
      <EmptyStateCard
        icon={Watch}
        title={t('healthConnect.activities.emptyTitle')}
        description={t('healthConnect.activities.emptyDescription')}
        buttonLabel={t('healthConnect.activities.refresh')}
        onButtonPress={() => void load(true)}
      />
    );
  } else {
    body = (
      <>
        <GenericCard>
          <View className="p-4">
            <CardHeader
              title={t('healthConnect.activities.reviewTitle')}
              count={overview.pending.length > 0 ? overview.pending.length : undefined}
              formatInteger={formatInteger}
            />
            {overview.pending.length === 0 ? (
              <Text className="py-2 text-sm text-text-secondary">
                {t('healthConnect.activities.noPending')}
              </Text>
            ) : (
              overview.pending.map((record, index) =>
                pendingRow(record, index, overview.pending.length)
              )
            )}
          </View>
        </GenericCard>
        {overview.logged.length > 0 ? (
          <GenericCard>
            <View className="p-4" testID="health-activities-logged-card">
              <CardHeader
                title={t('healthConnect.activities.diaryTitle')}
                formatInteger={formatInteger}
              />
              {overview.logged.map((item, index) => loggedRow(item, index, overview.logged.length))}
            </View>
          </GenericCard>
        ) : null}
      </>
    );
  }

  return (
    <ScrollView
      className="flex-1"
      showsVerticalScrollIndicator={false}
      testID="health-activities-scroll"
    >
      <View className="gap-3 px-4 py-4" testID="health-activities-screen">
        {enabledLoading || askLoading ? null : settingsCard}
        {body}
        <Text className="px-1 text-sm text-text-secondary">
          {t('healthConnect.activities.note')}
        </Text>
        <View className="h-16" />
      </View>
    </ScrollView>
  );
}
