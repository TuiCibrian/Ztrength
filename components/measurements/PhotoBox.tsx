import { Camera, Image as ImageIcon, Lock } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, Text, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { useHasCamera } from '@/components/CameraView';
import { TextButton } from '@/components/theme/TextButton';
import { useTheme } from '@/hooks/useTheme';
import { handleError } from '@/utils/handleError';
import { CameraPermissionDeniedError, pickPersonalPhoto } from '@/utils/personalPhotoPicker';
import { showSnackbar } from '@/utils/snackbarService';

type PhotoBoxProps = {
  uri: string | null;
  onPick: (uri: string) => void;
  onRemove: () => void;
};

export function PhotoBox({ uri, onPick, onRemove }: PhotoBoxProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const hasCamera = useHasCamera();
  const [isMenuVisible, setIsMenuVisible] = useState(false);

  const pick = async (source: 'camera' | 'gallery') => {
    try {
      const picked = await pickPersonalPhoto(source, 'progress');
      if (picked) {
        onPick(picked);
      }
    } catch (error) {
      if (error instanceof CameraPermissionDeniedError) {
        showSnackbar('error', t('measurements.form.cameraDenied'));

        return;
      }

      handleError(new Error('Progress photo pick failed'), 'PhotoBox.pick', {
        snackbarMessage: t('measurements.form.photoError'),
      });
    }
  };

  const openMenu = () => setIsMenuVisible(true);

  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-1.5">
        <Text className="shrink text-sm font-semibold text-text-secondary">
          {t('measurements.form.photo')}
        </Text>
        <Lock size={theme.iconSize.xs} color={theme.colors.text.secondary} />
      </View>
      {uri ? (
        <View className="items-center gap-1">
          <Image
            source={{ uri }}
            className="w-40 rounded-control bg-bg-card"
            style={{ aspectRatio: 3 / 4 }}
            resizeMode="cover"
          />
          <View className="flex-row flex-wrap justify-center gap-6">
            <TextButton label={t('common.change')} tone="inherit" onPress={openMenu} />
            <TextButton
              label={t('measurements.form.removePhoto')}
              tone="danger"
              onPress={onRemove}
              testID="measurement-photo-remove"
            />
          </View>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('measurements.form.addPhoto')}
          onPress={openMenu}
          testID="measurement-photo-add"
          className="items-center gap-1.5 rounded-card px-4 py-8 active:opacity-70"
          style={{
            borderWidth: theme.borderWidth.thin,
            borderStyle: 'dashed',
            borderColor: theme.colors.text.tertiary,
          }}
        >
          <Camera size={theme.iconSize.lg} color={theme.colors.text.primary} />
          <Text className="text-center font-semibold text-text-primary">
            {t('measurements.form.addPhoto')}
          </Text>
          <Text className="text-center text-sm text-text-secondary">
            {t('measurements.form.photoHint')}
          </Text>
        </Pressable>
      )}
      <BottomPopUpMenu
        visible={isMenuVisible}
        onClose={() => setIsMenuVisible(false)}
        title={t('measurements.form.addPhoto')}
        items={[
          ...(hasCamera
            ? [
                {
                  icon: Camera,
                  title: t('measurements.form.camera'),
                  testID: 'measurement-photo-camera',
                  onPress: () => void pick('camera'),
                },
              ]
            : []),
          {
            icon: ImageIcon,
            title: t('measurements.form.gallery'),
            testID: 'measurement-photo-gallery',
            onPress: () => void pick('gallery'),
          },
        ]}
      />
    </View>
  );
}
