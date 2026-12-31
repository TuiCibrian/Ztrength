import { type AvatarCrop, computeAvatarCrop } from '@/utils/avatarCrop';

export type AvatarCropView = { zoom: number; offsetX: number; offsetY: number };

export type AvatarCropFrame = { imageWidth: number; imageHeight: number; frameSize: number };

export const INITIAL_AVATAR_CROP_VIEW: AvatarCropView = { zoom: 1, offsetX: 0, offsetY: 0 };

export function resolveAvatarCrop(frame: AvatarCropFrame, view: AvatarCropView): AvatarCrop {
  return computeAvatarCrop({ ...frame, ...view });
}

function toView({ zoom, offsetX, offsetY }: AvatarCrop): AvatarCropView {
  return { zoom, offsetX, offsetY };
}

export function moveAvatarView(
  frame: AvatarCropFrame,
  view: AvatarCropView,
  deltaX: number,
  deltaY: number
): AvatarCropView {
  return toView(
    resolveAvatarCrop(frame, {
      zoom: view.zoom,
      offsetX: view.offsetX + deltaX,
      offsetY: view.offsetY + deltaY,
    })
  );
}

export function zoomAvatarView(
  frame: AvatarCropFrame,
  view: AvatarCropView,
  factor: number
): AvatarCropView {
  const { zoom } = resolveAvatarCrop(frame, { ...view, zoom: view.zoom * factor });
  const ratio = zoom / view.zoom;

  return toView(
    resolveAvatarCrop(frame, {
      zoom,
      offsetX: view.offsetX * ratio,
      offsetY: view.offsetY * ratio,
    })
  );
}
