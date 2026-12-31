import type { AvatarCropSource } from '@/utils/avatarCrop';

export async function renderAvatarCrop(
  sourceUri: string,
  source: AvatarCropSource
): Promise<string> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('The photo could not be read'));
    element.src = sourceUri;
  });
  const side = Math.max(1, Math.round(Math.min(512, source.size)));
  const canvas = document.createElement('canvas');
  canvas.width = side;
  canvas.height = side;

  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('The photo could not be cropped');
  }

  context.drawImage(image, source.x, source.y, source.size, source.size, 0, 0, side, side);

  return canvas.toDataURL('image/jpeg', 0.9);
}
