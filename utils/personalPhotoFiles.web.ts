export type PersonalPhotoKind = 'avatar' | 'progress';

const MAX_SIDE: Record<PersonalPhotoKind, number> = { avatar: 512, progress: 1280 };

function loadImage(uri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The photo could not be read'));
    image.src = uri;
  });
}

export async function savePersonalPhoto(
  kind: PersonalPhotoKind,
  sourceUri: string
): Promise<string> {
  const image = await loadImage(sourceUri);
  const scale = Math.min(1, MAX_SIDE[kind] / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('The photo could not be resized');
  }

  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL('image/jpeg', 0.8);
}

export function personalPhotoUri(
  _kind: PersonalPhotoKind,
  stored: string | null | undefined
): string | null {
  return stored?.startsWith('data:image/') ? stored : null;
}

export async function deletePersonalPhoto(
  _kind: PersonalPhotoKind,
  _stored: string | null | undefined
): Promise<void> {}

export async function readPersonalPhotoBase64(
  kind: PersonalPhotoKind,
  stored: string | null | undefined
): Promise<string | null> {
  const uri = personalPhotoUri(kind, stored);
  const marker = ';base64,';
  const start = uri?.indexOf(marker) ?? -1;

  return uri && start >= 0 ? uri.slice(start + marker.length) : null;
}

export async function writePersonalPhotoBase64(
  _kind: PersonalPhotoKind,
  base64: string
): Promise<string> {
  const type = base64.startsWith('iVBORw0KGgo') ? 'png' : 'jpeg';

  return `data:image/${type};base64,${base64}`;
}
