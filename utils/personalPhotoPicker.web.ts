import * as ImagePicker from 'expo-image-picker';

import { pickImageFromGallery } from '@/utils/galleryImagePicker';
import type { PersonalPhotoKind } from '@/utils/personalPhotoFiles';

export const avatarNeedsManualCrop: boolean = true;

export class CameraPermissionDeniedError extends Error {
  constructor() {
    super('Camera permission denied');
    this.name = 'CameraPermissionDeniedError';
  }
}

async function takePhoto(): Promise<string | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new CameraPermissionDeniedError();
  }

  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });

  return result.canceled ? null : (result.assets?.[0]?.uri ?? null);
}

export async function pickPersonalPhoto(
  source: 'camera' | 'gallery',
  _kind: PersonalPhotoKind
): Promise<string | null> {
  return source === 'camera' ? takePhoto() : pickImageFromGallery();
}
