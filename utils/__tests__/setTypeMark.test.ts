import { contrastRatio } from '@/theme.color';
import { THEME_IDS } from '@/theme.registry';
import { themeColorsById } from '@/theme.tokens';
import { setTypeMarkColor } from '@/utils/setTypeMark';

const TYPES = ['warmup', 'drop_set', 'failure'] as const;

describe('set type mark colours', () => {
  it('colours only warm-up, drop and failure marks', () => {
    const theme = { colors: themeColorsById['kinetic-depth'] };

    expect(setTypeMarkColor(theme, 'normal')).toBeNull();
    expect(setTypeMarkColor(theme, null)).toBeNull();
    expect(setTypeMarkColor(theme, 'warmup')).toEqual(theme.colors.status.warning);
    expect(setTypeMarkColor(theme, 'drop_set')).toEqual(theme.colors.status.info);
    expect(setTypeMarkColor(theme, 'failure')).toEqual(theme.colors.status.error);
  });

  it.each(THEME_IDS)('keeps %s marks readable on both light and dark grounds', (id) => {
    const theme = { colors: themeColorsById[id] };

    for (const type of TYPES) {
      const color = setTypeMarkColor(theme, type)!;
      expect(color).toBeTruthy();
      expect(contrastRatio(color, theme.colors.background.tint)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(color, theme.colors.background.primary)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(color, theme.colors.background.card)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the orange, blue and red hues when they already contrast', () => {
    const theme = {
      colors: {
        background: { primary: '#000000', card: '#000000', tint: '#000000' },
        status: { warning: '#ffa500', info: '#4da6ff', error: '#ff5555' },
      },
    };

    expect(setTypeMarkColor(theme, 'warmup')).toBe('#ffa500');
    expect(setTypeMarkColor(theme, 'drop_set')).toBe('#4da6ff');
    expect(setTypeMarkColor(theme, 'failure')).toBe('#ff5555');
  });
});
