import { computeAvatarCrop } from '@/utils/avatarCrop';

const base = {
  imageWidth: 2000,
  imageHeight: 1000,
  frameSize: 250,
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
};

describe('computeAvatarCrop', () => {
  it('takes the centred square at zoom 1', () => {
    const crop = computeAvatarCrop(base);

    expect(crop.source).toEqual({ x: 500, y: 0, size: 1000 });
    expect(crop.displayWidth).toBe(500);
    expect(crop.displayHeight).toBe(250);
  });

  it('clamps the pan to the edges of the picture', () => {
    const crop = computeAvatarCrop({ ...base, offsetX: 900, offsetY: 50 });

    expect(crop.offsetX).toBe(125);
    expect(crop.offsetY).toBe(0);
    expect(crop.source.x).toBe(0);
    expect(computeAvatarCrop({ ...base, offsetX: -900 }).source.x).toBe(1000);
  });

  it('shrinks the source square as the zoom grows and follows the pan', () => {
    const crop = computeAvatarCrop({ ...base, zoom: 2, offsetX: 50, offsetY: -125 });

    expect(crop.source).toEqual({ x: 650, y: 500, size: 500 });
  });

  it('keeps the zoom between 1 and 4', () => {
    expect(computeAvatarCrop({ ...base, zoom: 0.2 }).zoom).toBe(1);
    expect(computeAvatarCrop({ ...base, zoom: 9 }).source.size).toBe(250);
  });
});
