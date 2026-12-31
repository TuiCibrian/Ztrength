import { Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { BottomPopUp } from '@/components/BottomPopUp';
import { Button } from '@/components/theme/Button';
import { IconButton } from '@/components/theme/IconButton';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useTheme } from '@/hooks/useTheme';
import { AVATAR_CROP_MAX_ZOOM, AVATAR_CROP_MIN_ZOOM } from '@/utils/avatarCrop';
import { renderAvatarCrop } from '@/utils/avatarCropImage';
import {
  type AvatarCropFrame,
  type AvatarCropView,
  INITIAL_AVATAR_CROP_VIEW,
  moveAvatarView,
  resolveAvatarCrop,
  zoomAvatarView,
} from '@/utils/avatarCropView';
import { handleError } from '@/utils/handleError';

const MAX_FRAME_SIZE = 300;
const ZOOM_STEP = 1.25;
const WHEEL_STEP = 1.1;

type ImageSize = { width: number; height: number };

type AvatarCropSheetProps = {
  uri: string;
  onClose: () => void;
  onCropped: (uri: string) => void;
};

function readImageSize(uri: string): Promise<ImageSize> {
  return new Promise((resolve, reject) => {
    Image.getSize(uri, (width, height) => resolve({ width, height }), reject);
  });
}

export function AvatarCropSheet({ uri, onClose, onCropped }: AvatarCropSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [frameSize, setFrameSize] = useState(MAX_FRAME_SIZE);
  const [isCropping, setIsCropping] = useState(false);
  const [view, setView] = useKeyedState<AvatarCropView>(() => INITIAL_AVATAR_CROP_VIEW, [uri]);
  const image = useKeyedAsync<string, ImageSize | null>(uri, readImageSize, null, {
    scope: 'editProfile.cropSize',
  });

  const frame: AvatarCropFrame | null = image.value
    ? { imageWidth: image.value.width, imageHeight: image.value.height, frameSize }
    : null;
  const crop = frame ? resolveAvatarCrop(frame, view) : null;

  const move = (x: number, y: number) => {
    if (frame) {
      setView((current) => moveAvatarView(frame, current, x, y));
    }
  };

  const zoom = (factor: number) => {
    if (frame) {
      setView((current) => zoomAvatarView(frame, current, factor));
    }
  };

  const pan = Gesture.Pan()
    .runOnJS(true)
    .onChange((event) => move(event.changeX, event.changeY));
  const pinch = Gesture.Pinch()
    .runOnJS(true)
    .onChange((event) => zoom(event.scaleChange));

  const accept = async () => {
    if (!crop) {
      return;
    }

    setIsCropping(true);
    try {
      onCropped(await renderAvatarCrop(uri, crop.source));
    } catch (error) {
      setIsCropping(false);
      handleError(error, 'editProfile.crop', { snackbarMessage: t('editProfile.photoError') });
    }
  };

  const wheelProps = {
    onWheel: (event: { deltaY: number }) => zoom(event.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP),
  };
  const ring = frameSize / 2;

  return (
    <BottomPopUp
      visible
      onClose={onClose}
      title={t('editProfile.cropTitle')}
      footer={
        <Button
          label={t('editProfile.useThisPhoto')}
          variant="gradientCta"
          size="md"
          width="full"
          loading={isCropping}
          disabled={!crop || isCropping}
          onPress={accept}
          testID="avatar-crop-accept"
        />
      }
    >
      <View
        className="items-center gap-4"
        onLayout={(event) =>
          setFrameSize(Math.min(MAX_FRAME_SIZE, Math.floor(event.nativeEvent.layout.width)))
        }
      >
        <GestureDetector gesture={Gesture.Simultaneous(pan, pinch)}>
          <View
            {...wheelProps}
            collapsable={false}
            className="overflow-hidden rounded-card bg-bg-tint"
            style={{ width: frameSize, height: frameSize }}
          >
            {crop ? (
              <Image
                source={{ uri }}
                style={{
                  position: 'absolute',
                  width: crop.displayWidth,
                  height: crop.displayHeight,
                  left: (frameSize - crop.displayWidth) / 2 + crop.offsetX,
                  top: (frameSize - crop.displayHeight) / 2 + crop.offsetY,
                }}
              />
            ) : null}
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: -ring,
                top: -ring,
                width: frameSize * 2,
                height: frameSize * 2,
                borderRadius: frameSize,
                borderWidth: ring,
                borderColor: theme.colors.overlay.scrim60,
              }}
            />
          </View>
        </GestureDetector>
        <View className="flex-row items-center gap-4">
          <IconButton
            icon={Minus}
            accessibilityLabel={t('editProfile.zoomOut')}
            disabled={!crop || crop.zoom <= AVATAR_CROP_MIN_ZOOM}
            onPress={() => zoom(1 / ZOOM_STEP)}
          />
          <IconButton
            icon={Plus}
            accessibilityLabel={t('editProfile.zoomIn')}
            disabled={!crop || crop.zoom >= AVATAR_CROP_MAX_ZOOM}
            onPress={() => zoom(ZOOM_STEP)}
          />
        </View>
      </View>
    </BottomPopUp>
  );
}
