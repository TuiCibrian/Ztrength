import { Pencil, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { MEASUREMENT_COPY } from '@/components/measurements/measurementCopy';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { UserMetricService } from '@/database/services/UserMetricService';
import type { MeasurementDay } from '@/hooks/useMeasurementHistory';
import { useTheme } from '@/hooks/useTheme';
import { handleError } from '@/utils/handleError';
import type { MeasurementType } from '@/utils/measurementForm';
import { formatDayKey } from '@/utils/measurementSeries';

type EntryMenuProps = {
  type: MeasurementType;
  entry: MeasurementDay;
  onClose: () => void;
  onEdit: (dayKey: number) => void;
};

export function EntryMenu({ type, entry, onClose, onEdit }: EntryMenuProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const [isConfirming, setIsConfirming] = useState(false);
  const date = formatDayKey(entry.dayKey, i18n.resolvedLanguage ?? i18n.language);

  const remove = async () => {
    try {
      for (const id of entry.ids) {
        await UserMetricService.deleteMetric(id);
      }
    } catch {
      handleError(new Error('Measurement delete failed'), 'EntryMenu.remove', {
        snackbarMessage: t('measurements.form.saveError'),
      });
    }
  };

  if (isConfirming) {
    return (
      <ConfirmationModal
        visible
        onClose={onClose}
        onConfirm={remove}
        variant="destructive"
        title={t('measurements.history.deleteTitle')}
        message={t('measurements.history.deleteMessage', {
          name: t(MEASUREMENT_COPY[type].nameKey),
          date,
        })}
        confirmLabel={t('common.delete')}
      />
    );
  }

  return (
    <BottomPopUpMenu
      visible
      onClose={onClose}
      title={date}
      items={[
        {
          icon: Pencil,
          title: t('common.edit'),
          testID: 'measurement-edit',
          keepOpenOnPress: true,
          onPress: () => onEdit(entry.dayKey),
        },
        {
          icon: Trash2,
          title: t('common.delete'),
          iconColor: theme.colors.status.error,
          testID: 'measurement-delete',
          keepOpenOnPress: true,
          onPress: () => setIsConfirming(true),
        },
      ]}
    />
  );
}
