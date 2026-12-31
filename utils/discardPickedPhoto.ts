import { File, Paths } from 'expo-file-system';

export function discardPickedPhoto(uri: string | null | undefined): void {
  try {
    if (!uri || !uri.startsWith(Paths.cache.uri)) {
      return;
    }

    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {}
}
