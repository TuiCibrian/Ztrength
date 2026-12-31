import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { ZoomableImageModal } from '@/components/ZoomableImageModal';
import { ProgressPhotoService } from '@/database/services/ProgressPhotoService';
import { useKeyedState } from '@/hooks/useKeyedState';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import type { ProgressPhotoItem } from '@/hooks/useProgressPhotos';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { formatLocalCalendarDayNumericIntl } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';

type PhotoViewerProps = {
  visible: boolean;
  onClose: () => void;
  photos: ProgressPhotoItem[];
  startId: string | null;
};

export function PhotoViewer({ visible, onClose, photos, startId }: PhotoViewerProps) {
  const { t, i18n } = useTranslation();
  const [index, setIndex] = useKeyedState<number>(
    (previous) =>
      previous && !visible
        ? previous.value
        : Math.max(
            0,
            photos.findIndex((photo) => photo.id === startId)
          ),
    [visible, startId]
  );
  const [isConfirming, setIsConfirming] = useSubModalVisibility(visible);
  const [isDeleting, setIsDeleting] = useState(false);
  const nested = useCloseAfterNestedModals(onClose);
  const position = Math.min(index, photos.length - 1);
  const photo = photos[position];
  const locale = i18n.resolvedLanguage ?? i18n.language;

  const remove = async () => {
    if (!photo) {
      return;
    }

    setIsDeleting(true);
    try {
      await ProgressPhotoService.remove(photo.id);
      if (photos.length === 1) {
        nested.closeAfterNested();
      }
    } catch {
      handleError(new Error('Progress photo delete failed'), 'PhotoViewer.remove', {
        snackbarMessage: t('measurements.form.saveError'),
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <ZoomableImageModal
      visible={visible ? photo !== undefined : false}
      onClose={onClose}
      uri={photo?.uri ?? ''}
      shareable={false}
      caption={photo ? formatLocalCalendarDayNumericIntl(photo.date, locale) : undefined}
      onDelete={() => setIsConfirming(true)}
      onPrevious={position < photos.length - 1 ? () => setIndex(position + 1) : undefined}
      onNext={position > 0 ? () => setIndex(position - 1) : undefined}
    >
      <NestedModalScope closer={nested}>
        <ConfirmationModal
          visible={isConfirming}
          onClose={() => setIsConfirming(false)}
          onConfirm={remove}
          isLoading={isDeleting}
          variant="destructive"
          title={t('measurements.photos.delete')}
          message={t('measurements.photos.deleteMessage')}
          confirmLabel={t('common.delete')}
        />
      </NestedModalScope>
    </ZoomableImageModal>
  );
}
