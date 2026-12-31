import * as ImagePicker from 'expo-image-picker';

import { openCropperAsync } from '@/utils/file';
import { pickImageFromGallery } from '@/utils/galleryImagePicker';
import { personalPhotoUri } from '@/utils/personalPhotoFiles';
import { CameraPermissionDeniedError, pickPersonalPhoto } from '@/utils/personalPhotoPicker';

jest.mock('expo-file-system', () => ({
  Directory: class {
    uri: string;
    constructor(base: string, name: string) {
      this.uri = `${base}${name}/`;
    }
  },
  File: class {
    uri: string;
    constructor(base: { uri: string } | string, name?: string) {
      this.uri = typeof base === 'string' ? base : `${base.uri}${name}`;
    }
  },
  Paths: { cache: { uri: 'file:///cache/' }, document: 'file:///documents/' },
}));
jest.mock('expo-image-manipulator', () => ({ SaveFormat: { JPEG: 'jpeg' } }));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: 'file:///shot' }] })),
}));
jest.mock('@/utils/file', () => ({
  openCropperAsync: jest.fn(async () => ({ path: 'file:///cropped' })),
}));
jest.mock('@/utils/galleryImagePicker', () => ({
  pickImageFromGallery: jest.fn(async () => 'file:///picked'),
}));

beforeEach(() => jest.clearAllMocks());

describe('pickPersonalPhoto', () => {
  it('crops the avatar to a circle and a progress photo freely', async () => {
    await expect(pickPersonalPhoto('gallery', 'avatar')).resolves.toBe('file:///cropped');
    expect(openCropperAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({ shape: 'circle', aspectRatio: 1, format: 'jpeg' })
    );

    await pickPersonalPhoto('camera', 'progress');
    expect(openCropperAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({ shape: 'rectangle', imageUri: 'file:///shot' })
    );
    expect(jest.mocked(openCropperAsync).mock.lastCall?.[0]).not.toHaveProperty('aspectRatio');
  });

  it('returns null when the pick or the crop is cancelled', async () => {
    jest.mocked(pickImageFromGallery).mockResolvedValueOnce(null);
    await expect(pickPersonalPhoto('gallery', 'avatar')).resolves.toBeNull();
    expect(openCropperAsync).not.toHaveBeenCalled();

    jest.mocked(openCropperAsync).mockResolvedValueOnce(null);
    await expect(pickPersonalPhoto('gallery', 'avatar')).resolves.toBeNull();
  });

  it('does not open the camera without permission', async () => {
    jest
      .mocked(ImagePicker.requestCameraPermissionsAsync)
      .mockResolvedValueOnce({ granted: false } as ImagePicker.CameraPermissionResponse);

    await expect(pickPersonalPhoto('camera', 'progress')).rejects.toThrow(
      CameraPermissionDeniedError
    );
    expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
  });
});

describe('personalPhotoUri', () => {
  it('resolves a bare file name inside its own folder', () => {
    expect(personalPhotoUri('avatar', 'a-1.jpg')).toBe('file:///documents/profile-photos/a-1.jpg');
    expect(personalPhotoUri('progress', 'b.jpg')).toBe('file:///documents/progress-photos/b.jpg');
  });

  it.each(['', '..', '../x.jpg', 'a/b.jpg', 'a\\b.jpg', 'a..jpg', 'file:///x.jpg'])(
    'rejects %p',
    (stored) => {
      expect(personalPhotoUri('avatar', stored)).toBeNull();
    }
  );
});
