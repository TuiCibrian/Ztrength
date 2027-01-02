import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { ToggleInput } from '@/components/theme/ToggleInput';
import type { GlucoseUnit } from '@/constants/settings';
import type { HealthReadingKind } from '@/database/v13Schema';
import { HEALTH_KIND_LABEL_KEYS, HEALTH_READING_KIND_ORDER } from '@/utils/healthReadings';

type HealthSettingsModalProps = {
  visible: boolean;
  glucoseUnit: GlucoseUnit;
  healthConnectSupported: boolean;
  readBloodPressure: boolean;
  readGlucose: boolean;
  readRestingPulse: boolean;
  busy: boolean;
  onClose: () => void;
  onChangeGlucoseUnit: (unit: GlucoseUnit) => void;
  onEnableKind: (kind: HealthReadingKind) => void;
  onDisableKind: (kind: HealthReadingKind) => void;
};

export function HealthSettingsModal({
  visible,
  glucoseUnit,
  healthConnectSupported,
  readBloodPressure,
  readGlucose,
  readRestingPulse,
  busy,
  onClose,
  onChangeGlucoseUnit,
  onEnableKind,
  onDisableKind,
}: HealthSettingsModalProps) {
  const { t } = useTranslation();
  const readValues: Record<HealthReadingKind, boolean> = {
    blood_pressure: readBloodPressure,
    glucose: readGlucose,
    resting_pulse: readRestingPulse,
  };

  return (
    <FullScreenModal visible={visible} onClose={onClose} title={t('health.settings.title')}>
      <View className="gap-5 p-4" testID="health-settings">
        <View className="gap-2">
          <Text className="text-sm font-semibold text-text-secondary">
            {t('health.settings.glucoseUnit')}
          </Text>
          <SegmentedControl
            variant="pill"
            fullWidth
            options={[
              { value: 'mgdl', label: t('health.units.glucoseMgdl') },
              { value: 'mmoll', label: t('health.units.glucoseMmol') },
            ]}
            value={glucoseUnit}
            onValueChange={(next) => onChangeGlucoseUnit(next as GlucoseUnit)}
          />
        </View>

        {healthConnectSupported ? (
          <View className="gap-2">
            <Text className="text-sm font-semibold text-text-secondary">
              {t('health.settings.healthConnect')}
            </Text>
            <Text className="text-xs text-text-secondary">
              {t('health.settings.healthConnectHint')}
            </Text>
            <ToggleInput
              items={HEALTH_READING_KIND_ORDER.map((kind) => ({
                key: kind,
                label: t(HEALTH_KIND_LABEL_KEYS[kind]),
                value: readValues[kind],
                disabled: busy,
                onValueChange: (next: boolean) => {
                  if (next) {
                    onEnableKind(kind);
                  } else {
                    onDisableKind(kind);
                  }
                },
              }))}
            />
          </View>
        ) : null}
      </View>
    </FullScreenModal>
  );
}
