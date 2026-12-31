import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { PhotoCompare } from '@/components/measurements/PhotoCompare';
import { PhotoGrid } from '@/components/measurements/PhotoGrid';
import { PhotoViewer } from '@/components/measurements/PhotoViewer';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { TextButton } from '@/components/theme/TextButton';
import type { ProgressPhotoItem } from '@/hooks/useProgressPhotos';
import { useSubModalState } from '@/hooks/useSubModalVisibility';

type ProgressPhotosModalProps = {
  visible: boolean;
  onClose: () => void;
  photos: ProgressPhotoItem[];
};

export function ProgressPhotosModal({ visible, onClose, photos }: ProgressPhotosModalProps) {
  const { t } = useTranslation();
  const [isComparing, setIsComparing] = useSubModalState(visible, false);
  const [selected, setSelected] = useSubModalState<readonly string[]>(visible, []);
  const [viewedId, setViewedId] = useSubModalState<string | null>(visible, null);
  const chosen = photos.filter((photo) => selected.includes(photo.id));
  const showsPair = isComparing && chosen.length === 2;

  const stopComparing = () => {
    setIsComparing(false);
    setSelected([]);
  };

  const handlePress = (id: string) => {
    if (!isComparing) {
      setViewedId(id);

      return;
    }

    setSelected((previous) =>
      previous.includes(id) ? previous.filter((other) => other !== id) : [...previous, id]
    );
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={isComparing ? stopComparing : onClose}
      title={t(isComparing ? 'measurements.photos.compare' : 'measurements.photos.title')}
      headerRight={
        !isComparing && photos.length > 1 ? (
          <TextButton
            label={t('measurements.photos.compare')}
            tone="inherit"
            onPress={() => setIsComparing(true)}
            testID="progress-photos-compare"
          />
        ) : null
      }
    >
      {showsPair ? (
        <PhotoCompare photos={chosen} />
      ) : (
        <View>
          {isComparing ? (
            <Text className="px-4 pt-3 text-sm text-text-secondary">
              {t('measurements.photos.compareHint')}
            </Text>
          ) : null}
          <PhotoGrid photos={photos} selectedIds={selected} onPress={handlePress} />
        </View>
      )}
      <PhotoViewer
        visible={viewedId !== null}
        onClose={() => setViewedId(null)}
        photos={photos}
        startId={viewedId}
      />
    </FullScreenModal>
  );
}
