import { useFocusEffect } from 'expo-router';
import { Heart, Plus, SlidersHorizontal } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { IconButton } from '@/components/theme/IconButton';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { HEALTH_READING_READ_SETTINGS, SETTINGS } from '@/constants/settingDefinitions';
import { useSnackbar } from '@/context/SnackbarContext';
import { HealthReadingService } from '@/database/services/HealthReadingService';
import { SettingsService } from '@/database/services/SettingsService';
import type { HealthReadingKind } from '@/database/v13Schema';
import { useObservedSetting } from '@/hooks/useObservedSetting';
import { useTheme } from '@/hooks/useTheme';
import {
  isHealthReadingSupported,
  requestHealthReadingPermission,
} from '@/services/healthReadings';
import { syncHealthReadings } from '@/services/healthReadingsSync';
import { handleError } from '@/utils/handleError';
import { HEALTH_READING_KIND_ORDER, type HealthReadingItem } from '@/utils/healthReadings';

import { HealthHistoryModal } from './HealthHistoryModal';
import { HealthKindCard } from './HealthKindCard';
import { HealthReadingModal } from './HealthReadingModal';
import { HealthSettingsModal } from './HealthSettingsModal';

export function HealthScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { showSnackbar } = useSnackbar();
  const healthConnectSupported = isHealthReadingSupported();
  const { value: glucoseUnit } = useObservedSetting(
    SETTINGS.glucoseUnit,
    'HealthScreen.glucoseUnit'
  );
  const { value: readBloodPressure } = useObservedSetting(
    SETTINGS.readHealthBloodPressure,
    'HealthScreen.readHealthBloodPressure'
  );
  const { value: readGlucose } = useObservedSetting(
    SETTINGS.readHealthGlucose,
    'HealthScreen.readHealthGlucose'
  );
  const { value: readRestingPulse } = useObservedSetting(
    SETTINGS.readHealthRestingPulse,
    'HealthScreen.readHealthRestingPulse'
  );
  const [items, setItems] = useState<HealthReadingItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [createKind, setCreateKind] = useState<HealthReadingKind | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyKind, setHistoryKind] = useState<HealthReadingKind | null>(null);
  const [isToggling, setIsToggling] = useState(false);

  const load = useCallback(async () => {
    setHasError(false);
    try {
      const rows = await HealthReadingService.list();
      const next = await Promise.all(
        rows.map(async (row) => ({
          id: row.id,
          kind: row.kind,
          measuredAt: row.measuredAt,
          timezone: row.timezone,
          source: row.source,
          ...(await row.getDecrypted()),
        }))
      );
      setItems(next);
    } catch (error) {
      handleError(error, 'HealthScreen.load', { showSnackbar: false });
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const run = async () => {
        if (healthConnectSupported) {
          try {
            await syncHealthReadings();
          } catch (error) {
            handleError(error, 'HealthScreen.sync', { showSnackbar: false });
          }
        }

        if (active) {
          await load();
        }
      };

      void run();

      return () => {
        active = false;
      };
    }, [healthConnectSupported, load])
  );

  const readingsFor = (kind: HealthReadingKind) => items.filter((item) => item.kind === kind);

  const enableKind = async (kind: HealthReadingKind) => {
    if (isToggling || !healthConnectSupported) {
      return;
    }

    setIsToggling(true);
    try {
      const granted = await requestHealthReadingPermission(kind);
      if (!granted) {
        showSnackbar('error', t('healthConnect.permissionsDenied'));
        return;
      }

      await SettingsService.set(HEALTH_READING_READ_SETTINGS[kind], true);
      await syncHealthReadings();
      await load();
    } catch (error) {
      handleError(error, 'HealthScreen.enableKind', {
        snackbarMessage: t('healthConnect.activities.saveError'),
      });
    } finally {
      setIsToggling(false);
    }
  };

  const disableKind = async (kind: HealthReadingKind) => {
    if (isToggling) {
      return;
    }

    setIsToggling(true);
    try {
      await SettingsService.set(HEALTH_READING_READ_SETTINGS[kind], false);
    } catch (error) {
      handleError(error, 'HealthScreen.disableKind', {
        snackbarMessage: t('healthConnect.activities.saveError'),
      });
    } finally {
      setIsToggling(false);
    }
  };

  const renderContent = () => {
    if (isLoading) {
      return (
        <GenericCard variant="flat">
          <View className="items-center gap-3 p-6">
            <ActivityIndicator size="small" color={theme.colors.text.secondary} />
            <Text className="text-sm text-text-secondary">{t('common.loading')}</Text>
          </View>
        </GenericCard>
      );
    }

    if (hasError) {
      return (
        <ErrorStateCard
          icon={Heart}
          title={t('health.loadError')}
          description={t('errors.somethingWentWrong')}
          onButtonPress={() => {
            setIsLoading(true);
            void load();
          }}
        />
      );
    }

    return HEALTH_READING_KIND_ORDER.map((kind) => (
      <HealthKindCard
        key={kind}
        kind={kind}
        readings={readingsFor(kind)}
        glucoseUnit={glucoseUnit}
        onOpen={() => setHistoryKind(kind)}
      />
    ));
  };

  return (
    <MasterLayout>
      <ScreenHeader
        title={t('health.title')}
        lockArea="progress"
        testID="health-header"
        actions={
          <View className="flex-row items-center gap-1">
            <IconButton
              icon={SlidersHorizontal}
              variant="header"
              accessibilityLabel={t('health.settings.open')}
              onPress={() => setSettingsOpen(true)}
              testID="health-settings-open"
            />
            <IconButton
              icon={Plus}
              variant="header"
              accessibilityLabel={t('health.add')}
              onPress={() => setCreateKind('blood_pressure')}
              testID="health-add"
            />
          </View>
        }
      />
      <AreaLockGate area="progress">
        <View className="flex-1">
          <ScrollView
            className="flex-1"
            showsVerticalScrollIndicator={false}
            testID="health-scroll"
          >
            <View className="gap-3 px-4 py-4" testID="health-screen">
              {renderContent()}
            </View>
          </ScrollView>
          <View className="border-t border-border-light px-4 py-3">
            <Text className="text-sm text-text-secondary" testID="health-disclaimer">
              {t('health.disclaimer')}
            </Text>
          </View>

          <HealthReadingModal
            visible={createKind !== null}
            mode="create"
            initialKind={createKind ?? 'blood_pressure'}
            glucoseUnit={glucoseUnit}
            onClose={() => setCreateKind(null)}
            onSaved={load}
          />
          {/* eslint-disable-next-line local/no-sibling-modals */}
          <HealthSettingsModal
            visible={settingsOpen}
            glucoseUnit={glucoseUnit}
            healthConnectSupported={healthConnectSupported}
            readBloodPressure={readBloodPressure}
            readGlucose={readGlucose}
            readRestingPulse={readRestingPulse}
            busy={isToggling}
            onClose={() => setSettingsOpen(false)}
            onChangeGlucoseUnit={(unit) => void SettingsService.set(SETTINGS.glucoseUnit, unit)}
            onEnableKind={(kind) => void enableKind(kind)}
            onDisableKind={(kind) => void disableKind(kind)}
          />
          {/* eslint-disable-next-line local/no-sibling-modals */}
          <HealthHistoryModal
            visible={historyKind !== null}
            kind={historyKind ?? 'blood_pressure'}
            readings={historyKind ? readingsFor(historyKind) : []}
            glucoseUnit={glucoseUnit}
            onClose={() => setHistoryKind(null)}
            onChanged={load}
          />
        </View>
      </AreaLockGate>
    </MasterLayout>
  );
}
