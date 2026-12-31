import { INITIAL_AVATAR_CROP_VIEW, moveAvatarView, zoomAvatarView } from '@/utils/avatarCropView';

const frame = { imageWidth: 800, imageHeight: 400, frameSize: 200 };

describe('avatar crop view', () => {
  it('never drags the photo out of the frame', () => {
    expect(moveAvatarView(frame, INITIAL_AVATAR_CROP_VIEW, 5000, 5000)).toEqual({
      zoom: 1,
      offsetX: 100,
      offsetY: 0,
    });
  });

  it('keeps the centre while zooming and stays between 1x and 4x', () => {
    const moved = { zoom: 1, offsetX: 50, offsetY: 0 };

    expect(zoomAvatarView(frame, moved, 2)).toEqual({ zoom: 2, offsetX: 100, offsetY: 0 });
    expect(zoomAvatarView(frame, moved, 100).zoom).toBe(4);
    expect(zoomAvatarView(frame, moved, 0.1).zoom).toBe(1);
  });
});
