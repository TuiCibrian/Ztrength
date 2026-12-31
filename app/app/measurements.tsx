import { useLocalSearchParams } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import { MeasurementsBody } from '@/components/measurements/MeasurementsBody';
import { AddMeasurementModal } from '@/components/modals/AddMeasurementModal';
import { IconButton } from '@/components/theme/IconButton';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { useKeyedState } from '@/hooks/useKeyedState';
import type { MeasurementTarget } from '@/hooks/useMeasurementForm';
import { localDateFromDayKey } from '@/utils/measurementSeries';

export default function MeasurementsScreen() {
  const { t } = useTranslation();
  const { add } = useLocalSearchParams<{ add?: string }>();
  const [target, setTarget] = useKeyedState<MeasurementTarget | null>(
    () => (add === '1' ? { mode: 'add', day: new Date() } : null),
    [add]
  );
  const openAdd = () => setTarget({ mode: 'add', day: new Date() });

  return (
    <MasterLayout>
      <ScreenHeader
        title={t('measurements.title')}
        lockArea="progress"
        actions={
          <IconButton
            icon={Plus}
            variant="header"
            accessibilityLabel={t('measurements.add')}
            onPress={openAdd}
            testID="measurements-add"
          />
        }
      />
      <AreaLockGate area="progress">
        <MeasurementsBody
          onAdd={openAdd}
          onEdit={(dayKey) => setTarget({ mode: 'edit', day: localDateFromDayKey(dayKey) })}
        />
      </AreaLockGate>
      <AddMeasurementModal
        visible={target !== null}
        onClose={() => setTarget(null)}
        target={target}
      />
    </MasterLayout>
  );
}
