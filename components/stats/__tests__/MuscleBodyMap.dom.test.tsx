import { render, screen } from '@testing-library/react';
import chroma from 'chroma-js';

import { MuscleBodyMap } from '@/components/stats/MuscleBodyMap';
import { THEMES } from '@/theme';
import type { MuscleSlug } from '@/utils/muscleGroupMapping';
import {
  type MuscleSlugPeriodStats,
  MUSCLE_SLUGS,
  SLUG_TO_MUSCLE_GROUP,
} from '@/utils/trainingStats/muscles';

let mockBodyProps: {
  slugColors?: ReadonlyMap<MuscleSlug, string>;
  onMusclePress?: (slug: MuscleSlug) => void;
} = {};
let mockThemeId: keyof typeof THEMES = 'kinetic-depth';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
    t: (key: string, options?: Record<string, unknown>) => {
      if (key === 'muscleSets.legend.zero') {
        return '0';
      }

      if (key === 'muscleSets.legend.range') {
        return `${String(options?.from)}-${String(options?.to)}`;
      }

      if (key === 'muscleSets.legend.moreThan') {
        return `>${String(options?.value)}`;
      }

      return key;
    },
  }),
}));
jest.mock('@/components/BodyHighlighter', () => ({
  __esModule: true,
  default: (props: {
    slugColors?: ReadonlyMap<MuscleSlug, string>;
    onMusclePress?: (slug: MuscleSlug) => void;
  }) => {
    mockBodyProps = props;
    return require('react').createElement('div', { 'data-testid': 'body-highlighter' });
  },
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES[mockThemeId],
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value) }),
}));

function statsWith(
  overrides: Partial<
    Record<MuscleSlug, [number, MuscleSlugPeriodStats['shown'][MuscleSlug]['level']]>
  >
) {
  const shown = {} as MuscleSlugPeriodStats['shown'];
  const sets = {} as MuscleSlugPeriodStats['sets'];
  const weeklyAverage = {} as MuscleSlugPeriodStats['weeklyAverage'];
  for (const slug of MUSCLE_SLUGS) {
    const [value, level] = overrides[slug] ?? [0, 'none'];
    shown[slug] = { value, level };
    sets[slug] = value;
    weeklyAverage[slug] = value;
  }

  return {
    period: '30d',
    weeks: 30 / 7,
    sets,
    weeklyAverage,
    shown,
  } as MuscleSlugPeriodStats;
}

describe('MuscleBodyMap', () => {
  beforeEach(() => {
    mockThemeId = 'kinetic-depth';
  });

  it('colours every body muscle by its own level', () => {
    const onSelectSlug = jest.fn();
    render(
      <MuscleBodyMap
        stats={statsWith({
          chest: [12, 'green'],
          quadriceps: [9, 'yellow'],
          triceps: [2, 'blue'],
        })}
        onSelectSlug={onSelectSlug}
      />
    );

    const theme = THEMES['kinetic-depth'];
    const colors = mockBodyProps.slugColors!;
    expect(colors.get('chest')).toBe(theme.colors.muscleLevels.green);
    expect(colors.get('quadriceps')).toBe(theme.colors.muscleLevels.yellow);
    expect(colors.get('triceps')).toBe(theme.colors.muscleLevels.blue);
    expect(colors.get('biceps')).toBe(theme.colors.muscleLevels.none);
    expect(colors.size).toBe(MUSCLE_SLUGS.length);

    mockBodyProps.onMusclePress?.('chest');
    expect(onSelectSlug).toHaveBeenCalledWith('chest');
  });

  it.each([
    ['kinetic-depth', 'dark'],
    ['kinetic-silver-light', 'light'],
  ] as const)(
    '%s paints never-counted body parts with one neutral inactive grey',
    (themeId, mode) => {
      mockThemeId = themeId;
      render(<MuscleBodyMap stats={statsWith({})} onSelectSlug={jest.fn()} />);

      const theme = THEMES[themeId];
      const colors = mockBodyProps.slugColors!;
      const neverCounted = MUSCLE_SLUGS.filter((slug) => SLUG_TO_MUSCLE_GROUP[slug] === null);
      expect(neverCounted).toEqual(
        expect.arrayContaining(['hands', 'feet', 'head', 'neck', 'knees', 'tibialis'])
      );

      const inactive = colors.get(neverCounted[0])!;
      expect(inactive).toBeDefined();
      for (const slug of neverCounted) {
        expect(colors.get(slug)).toBe(inactive);
      }

      expect(chroma(inactive).lch()[1]).toBeLessThanOrEqual(2);
      const zeroLuminance = chroma(theme.colors.muscleLevels.none).luminance();
      const inactiveLuminance = chroma(inactive).luminance();
      if (mode === 'dark') {
        expect(inactiveLuminance).toBeLessThan(zeroLuminance - 0.08);
      } else {
        expect(inactiveLuminance).toBeGreaterThan(zeroLuminance + 0.15);
      }
    }
  );

  it('shows the five legend levels with their numbers', () => {
    render(<MuscleBodyMap stats={statsWith({})} onSelectSlug={jest.fn()} />);

    expect(screen.getByTestId('muscle-level-legend')).toBeTruthy();
    expect(screen.getByTestId('muscle-legend-none').textContent).toContain('0');
    expect(screen.getByTestId('muscle-legend-blue').textContent).toContain('1-4');
    expect(screen.getByTestId('muscle-legend-yellow').textContent).toContain('5-9');
    expect(screen.getByTestId('muscle-legend-green').textContent).toContain('10-20');
    expect(screen.getByTestId('muscle-legend-orange').textContent).toContain('>20');
  });
});
