import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';

export type PersonalPhotoKind = 'avatar' | 'progress';

const DIRECTORIES: Record<PersonalPhotoKind, string> = {
  avatar: 'profile-photos',
  progress: 'progress-photos',
};

const MAX_SIDE: Record<PersonalPhotoKind, number> = { avatar: 512, progress: 1600 };
const SAFE_NAME = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9]+)*$/;

function photoFile(kind: PersonalPhotoKind, stored: string): File | null {
  if (!SAFE_NAME.test(stored)) {
    return null;
  }

  return new File(new Directory(Paths.document, DIRECTORIES[kind]), stored);
}

function newPhotoFile(kind: PersonalPhotoKind, extension: 'jpg' | 'png'): File {
  const directory = new Directory(Paths.document, DIRECTORIES[kind]);
  if (!directory.exists) {
    directory.create();
  }

  return new File(directory, `${randomUUID()}.${extension}`);
}

function deleteCachedFile(uri: string): void {
  try {
    if (!uri.startsWith(Paths.cache.uri)) {
      return;
    }

    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {}
}

export async function savePersonalPhoto(
  kind: PersonalPhotoKind,
  sourceUri: string
): Promise<string> {
  const jpeg = { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG };
  const upright = await ImageManipulator.manipulateAsync(sourceUri, [], jpeg);
  const max = MAX_SIDE[kind];
  let result = upright;

  if (Math.max(upright.width, upright.height) > max) {
    const resize = upright.width >= upright.height ? { width: max } : { height: max };
    result = await ImageManipulator.manipulateAsync(sourceUri, [{ resize }], jpeg);
    deleteCachedFile(upright.uri);
  }

  const file = newPhotoFile(kind, 'jpg');
  new File(result.uri).copySync(file);
  deleteCachedFile(result.uri);
  deleteCachedFile(sourceUri);

  return file.name;
}

export function personalPhotoUri(
  kind: PersonalPhotoKind,
  stored: string | null | undefined
): string | null {
  return stored ? (photoFile(kind, stored)?.uri ?? null) : null;
}

export async function deletePersonalPhoto(
  kind: PersonalPhotoKind,
  stored: string | null | undefined
): Promise<void> {
  try {
    const file = stored ? photoFile(kind, stored) : null;
    if (file?.exists) {
      file.delete();
    }
  } catch {}
}

export async function readPersonalPhotoBase64(
  kind: PersonalPhotoKind,
  stored: string | null | undefined
): Promise<string | null> {
  try {
    const file = stored ? photoFile(kind, stored) : null;

    return file?.exists ? await file.base64() : null;
  } catch {
    return null;
  }
}

export async function writePersonalPhotoBase64(
  kind: PersonalPhotoKind,
  base64: string
): Promise<string> {
  const file = newPhotoFile(kind, base64.startsWith('iVBORw0KGgo') ? 'png' : 'jpg');
  await file.write(base64, { encoding: 'base64' });

  return file.name;
}
