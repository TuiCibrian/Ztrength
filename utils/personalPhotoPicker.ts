import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import i18n from '@/lang/lang';
import { openCropperAsync } from '@/utils/file';
import { pickImageFromGallery } from '@/utils/galleryImagePicker';
import type { PersonalPhotoKind } from '@/utils/personalPhotoFiles';

export const avatarNeedsManualCrop: boolean = false;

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

function deleteCachedFile(uri: string): void {
  try {
    if (uri.startsWith(Paths.cache.uri)) {
      new File(uri).delete();
    }
  } catch {}
}

export async function pickPersonalPhoto(
  source: 'camera' | 'gallery',
  kind: PersonalPhotoKind
): Promise<string | null> {
  const pickedUri = source === 'camera' ? await takePhoto() : await pickImageFromGallery();
  if (!pickedUri) {
    return null;
  }

  const cropped = await openCropperAsync({
    imageUri: pickedUri,
    format: 'jpeg',
    compressImageQuality: 1,
    cancelButtonText: i18n.t('common.cancel'),
    doneButtonText: i18n.t('editProfile.done'),
    ...(kind === 'avatar'
      ? { shape: 'circle' as const, aspectRatio: 1 }
      : { shape: 'rectangle' as const }),
  });

  if (cropped?.path !== pickedUri) {
    deleteCachedFile(pickedUri);
  }

  return cropped?.path ?? null;
}
