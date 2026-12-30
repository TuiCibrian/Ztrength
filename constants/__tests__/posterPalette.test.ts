import { POSTER_GROUNDS } from '@/constants/posterPalette';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe('POSTER_GROUNDS', () => {
  it.each(Object.entries(POSTER_GROUNDS))('%s carries body text at AA', (_name, ground) => {
    expect(contrast(ground.ink, ground.background)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(Object.entries(POSTER_GROUNDS))('%s shows its highlight at 3:1', (_name, ground) => {
    expect(contrast(ground.highlight, ground.background)).toBeGreaterThanOrEqual(3);
  });
});
