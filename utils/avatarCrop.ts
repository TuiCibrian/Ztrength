export const AVATAR_CROP_MIN_ZOOM = 1;
export const AVATAR_CROP_MAX_ZOOM = 4;

export type AvatarCropInput = {
  imageWidth: number;
  imageHeight: number;
  frameSize: number;
  zoom: number;
  offsetX: number;
  offsetY: number;
};

export type AvatarCropSource = { x: number; y: number; size: number };

export type AvatarCrop = {
  zoom: number;
  offsetX: number;
  offsetY: number;
  displayWidth: number;
  displayHeight: number;
  source: AvatarCropSource;
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function computeAvatarCrop(input: AvatarCropInput): AvatarCrop {
  const { imageWidth, imageHeight, frameSize } = input;
  const zoom = clamp(input.zoom, AVATAR_CROP_MIN_ZOOM, AVATAR_CROP_MAX_ZOOM);
  const scale = (frameSize / Math.min(imageWidth, imageHeight)) * zoom;
  const displayWidth = imageWidth * scale;
  const displayHeight = imageHeight * scale;
  const maxX = Math.max(0, (displayWidth - frameSize) / 2);
  const maxY = Math.max(0, (displayHeight - frameSize) / 2);
  const offsetX = clamp(input.offsetX, -maxX, maxX);
  const offsetY = clamp(input.offsetY, -maxY, maxY);
  const size = frameSize / scale;

  return {
    zoom,
    offsetX,
    offsetY,
    displayWidth,
    displayHeight,
    source: {
      x: clamp(imageWidth / 2 - offsetX / scale - size / 2, 0, imageWidth - size),
      y: clamp(imageHeight / 2 - offsetY / scale - size / 2, 0, imageHeight - size),
      size,
    },
  };
}
