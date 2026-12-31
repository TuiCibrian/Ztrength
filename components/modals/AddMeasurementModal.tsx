import { ChevronDown } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MeasurementFields } from '@/components/measurements/MeasurementFields';
import { PhotoBox } from '@/components/measurements/PhotoBox';
import { DatePickerModal } from '@/components/modals/DatePickerModal';
import { DiscardChangesModal } from '@/components/modals/DiscardChangesModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { ListRow } from '@/components/theme/ListRow';
import { TextButton } from '@/components/theme/TextButton';
import { useAppLock } from '@/context/AppLockContext';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { type MeasurementTarget, useMeasurementForm } from '@/hooks/useMeasurementForm';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { formatLocalCalendarMonthDayShortIntl } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';

type AddMeasurementModalProps = {
  visible: boolean;
  onClose: () => void;
  target: MeasurementTarget | null;
};

export function AddMeasurementModal({ visible, onClose, target }: AddMeasurementModalProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const { isLocked } = useAppLock();
  const form = useMeasurementForm({ visible, target });
  const [isPickingDate, setIsPickingDate] = useSubModalVisibility(visible);
  const nested = useCloseAfterNestedModals(onClose);
  const guard = useDiscardGuard({
    visible,
    isDirty: form.isDirty,
    onDiscard: nested.closeAfterNested,
  });
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const shortDate = formatLocalCalendarMonthDayShortIntl(form.date, locale);
  const isToday = form.date.toDateString() === new Date().toDateString();

  const handleSave = async () => {
    try {
      if (await form.save()) {
        nested.closeAfterNested();
      }
    } catch {
      handleError(new Error('Measurement save failed'), 'AddMeasurementModal.save', {
        snackbarMessage: t('measurements.form.saveError'),
      });
    }
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={guard.requestClose}
      title={t(
        target?.mode === 'edit' ? 'measurements.form.editTitle' : 'measurements.form.newTitle'
      )}
      cancelLabel={t('common.cancel')}
      headerRight={
        isLocked('progress') ? null : (
          <TextButton
            label={t('common.save')}
            tone="inherit"
            onPress={handleSave}
            disabled={!form.canSave}
            testID="measurement-save"
          />
        )
      }
    >
      <AreaLockGate area="progress">
        <View className="gap-5 p-4">
          <ListRow
            title={t('measurements.form.date')}
            value={isToday ? t('measurements.form.today', { date: shortDate }) : shortDate}
            trailing={<ChevronDown size={theme.iconSize.sm} color={theme.colors.text.secondary} />}
            onPress={() => setIsPickingDate(true)}
            testID="measurement-date"
          />
          <PhotoBox uri={form.photoUri} onPick={form.pickPhoto} onRemove={form.removePhoto} />
          <MeasurementFields
            typed={form.typed}
            shown={form.shown}
            placeholders={form.placeholders}
            rejected={form.rejected}
            onChange={form.setText}
          />
        </View>
      </AreaLockGate>
      <NestedModalScope closer={nested}>
        <DatePickerModal
          visible={isPickingDate}
          onClose={() => setIsPickingDate(false)}
          selectedDate={form.date}
          onDateSelect={form.selectDate}
          maxDate={new Date()}
        />
        <DiscardChangesModal {...guard.confirmationProps} />
      </NestedModalScope>
    </FullScreenModal>
  );
}
