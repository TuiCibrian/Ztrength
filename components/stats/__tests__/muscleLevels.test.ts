import chroma from 'chroma-js';

import { muscleLevelColors } from '@/components/stats/muscleLevels';
import { THEME_DEFINITIONS } from '@/theme.registry';
import { themeColorsById } from '@/theme.tokens';
import type { WeeklyAverageLevel } from '@/utils/trainingStats/weeklyAverage';

const LEVELS: readonly WeeklyAverageLevel[] = ['none', 'blue', 'yellow', 'green', 'orange'];
const THEME_IDS = Object.keys(themeColorsById) as (keyof typeof themeColorsById)[];
const EXPECTED_COLORS: Record<'dark' | 'light', Record<WeeklyAverageLevel, string>> = {
  dark: {
    none: '#7c7c7c',
    blue: '#3b82f6',
    yellow: '#facc15',
    green: '#22c55e',
    orange: '#f97316',
  },
  light: {
    none: '#7c7c7c',
    blue: '#2563eb',
    yellow: '#a98600',
    green: '#0e9446',
    orange: '#d45c00',
  },
};
const HUE_RANGES: Record<Exclude<WeeklyAverageLevel, 'none'>, readonly [number, number]> = {
  blue: [250, 310],
  yellow: [75, 100],
  green: [135, 175],
  orange: [45, 75],
};
const SHAPES_NEEDING_OUTLINE: readonly WeeklyAverageLevel[] = ['yellow'];

function statusGreen(theme: (typeof themeColorsById)[keyof typeof themeColorsById]) {
  return (theme.status as unknown as Record<string, string>).green;
}

describe('muscle level colours', () => {
  it('maps the five levels to the semantic muscleLevels tokens', () => {
    const tokens = {
      text: { tertiary: '#666666' },
      status: { info: '#0000ff', amber: '#cccc00', success: '#00aa00', warning: '#ff8800' },
      muscleLevels: {
        none: '#777777',
        blue: '#1111ff',
        yellow: '#cccc00',
        green: '#11aa11',
        orange: '#ff8800',
      },
    };

    expect(muscleLevelColors(tokens)).toEqual(tokens.muscleLevels);
  });

  it('uses a vivid palette on dark themes and the vivid light palette on light themes', () => {
    for (const themeId of THEME_IDS) {
      const mode = THEME_DEFINITIONS[themeId].mode as 'dark' | 'light';
      expect({ themeId, colors: muscleLevelColors(themeColorsById[themeId]) }).toEqual({
        themeId,
        colors: EXPECTED_COLORS[mode],
      });
    }
  });

  it.each(THEME_IDS)(
    '%s gives the levels their real grey, blue, yellow, green and orange hues',
    (themeId) => {
      const mode = THEME_DEFINITIONS[themeId].mode as 'dark' | 'light';
      const colors = muscleLevelColors(themeColorsById[themeId]);

      expect(chroma(colors.none).lch()[1]).toBeLessThanOrEqual(10);
      for (const level of ['blue', 'yellow', 'green', 'orange'] as const) {
        const [, chromaValue, hue] = chroma(colors[level]).lch();
        const [minHue, maxHue] = HUE_RANGES[level];
        expect(chromaValue).toBeGreaterThanOrEqual(mode === 'dark' ? 60 : 55);
        expect(hue).toBeGreaterThanOrEqual(minHue);
        expect(hue).toBeLessThanOrEqual(maxHue);
      }
    }
  );

  it.each(THEME_IDS)('%s keeps the five levels distinguishable from each other', (themeId) => {
    const colors = muscleLevelColors(themeColorsById[themeId]);

    for (let first = 0; first < LEVELS.length; first++) {
      for (let second = first + 1; second < LEVELS.length; second++) {
        expect(chroma.deltaE(colors[LEVELS[first]], colors[LEVELS[second]])).toBeGreaterThanOrEqual(
          20
        );
      }
    }
  });

  it.each(THEME_IDS)('%s keeps every level readable on cards', (themeId) => {
    const mode = THEME_DEFINITIONS[themeId].mode as 'dark' | 'light';
    const themeColors = themeColorsById[themeId];
    const colors = muscleLevelColors(themeColors);
    const outline = (themeColors as unknown as { muscleLevelOutline?: string | null })
      .muscleLevelOutline;

    for (const level of LEVELS) {
      expect(chroma.contrast(colors[level], themeColors.background.card)).toBeGreaterThanOrEqual(3);
      if (mode === 'light' && SHAPES_NEEDING_OUTLINE.includes(level)) {
        expect(outline).toBeTruthy();
        expect(typeof outline).toBe('string');
        expect(
          chroma.contrast(outline as string, themeColors.background.card)
        ).toBeGreaterThanOrEqual(3);
        expect(
          chroma.contrast(outline as string, themeColors.background.cardElevated)
        ).toBeGreaterThanOrEqual(3);
      } else {
        expect(
          chroma.contrast(colors[level], themeColors.background.cardElevated)
        ).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it.each(THEME_IDS)('%s keeps the positive difference token a readable real green', (themeId) => {
    const themeColors = themeColorsById[themeId];
    const green = statusGreen(themeColors);

    expect(typeof green).toBe('string');
    const [, chromaValue, hue] = chroma(green).lch();
    expect(chromaValue).toBeGreaterThanOrEqual(30);
    expect(hue).toBeGreaterThanOrEqual(135);
    expect(hue).toBeLessThanOrEqual(175);
    expect(chroma.contrast(green, themeColors.background.card)).toBeGreaterThanOrEqual(4.5);
    expect(chroma.contrast(green, themeColors.background.cardElevated)).toBeGreaterThanOrEqual(4.5);
  });
});
