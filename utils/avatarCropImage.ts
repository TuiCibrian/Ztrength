import * as ImageManipulator from 'expo-image-manipulator';

import type { AvatarCropSource } from '@/utils/avatarCrop';

export async function renderAvatarCrop(
  sourceUri: string,
  source: AvatarCropSource
): Promise<string> {
  const size = Math.max(1, Math.floor(source.size));
  const result = await ImageManipulator.manipulateAsync(
    sourceUri,
    [
      {
        crop: {
          originX: Math.floor(source.x),
          originY: Math.floor(source.y),
          width: size,
          height: size,
        },
      },
    ],
    { compress: 1, format: ImageManipulator.SaveFormat.JPEG }
  );

  return result.uri;
}
