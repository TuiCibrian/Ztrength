import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { StatsTotalsCard } from '@/components/stats/StatsTotalsCard';
import { THEMES } from '@/theme';
import type { StatsPeriodComparison } from '@/utils/trainingStats/totals';

type ThemeId = keyof typeof THEMES;

let mockThemeId: ThemeId = 'kinetic-depth';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      if (key === 'stats.diff.more') {
        return `${String(options?.value)} more`;
      }
      if (key === 'stats.diff.less') {
        return `${String(options?.value)} less`;
      }
      if (key === 'stats.diff.same') {
        return 'same';
      }
      return key;
    },
  }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES[mockThemeId],
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatGroupedInteger: (value: number) => String(value),
  }),
}));
jest.mock('@/hooks/useDurationLabel', () => ({
  useDurationLabel: () => (totalSeconds: number) => `${Math.floor(totalSeconds / 60)} min`,
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

const comparison = (difference: StatsPeriodComparison['difference']): StatsPeriodComparison => ({
  period: '30d',
  range: {} as StatsPeriodComparison['range'],
  totals: {
    workouts: 4,
    durationMs: 7_200_000,
    averageDurationMs: 3_600_000,
    volumeKg: 1200,
    sets: 20,
  },
  previous: null,
  difference,
});

const normalizeColor = (color: string) => {
  const element = document.createElement('div');
  element.style.color = color;
  return element.style.color;
};

describe('StatsTotalsCard difference colours', () => {
  it.each(Object.keys(THEMES) as ThemeId[])(
    '%s colours up green and down or same neutral',
    (themeId) => {
      mockThemeId = themeId;
      const theme = THEMES[themeId];
      const green = (theme.colors.status as unknown as Record<string, string>).green;
      expect(green).toBeDefined();
      render(
        <StatsTotalsCard
          comparison={comparison({
            workouts: 1,
            durationMs: 0,
            volumeKg: 300,
            sets: -2,
          })}
          units="metric"
        />
      );

      expect(screen.getByTestId('stats-diff-workouts').style.color).toBe(normalizeColor(green));
      expect(screen.getByTestId('stats-diff-volume').style.color).toBe(normalizeColor(green));
      expect(screen.getByTestId('stats-diff-duration').style.color).toBe(
        normalizeColor(theme.colors.text.secondary)
      );
      expect(screen.getByTestId('stats-diff-sets').style.color).toBe(
        normalizeColor(theme.colors.text.secondary)
      );
    }
  );
});
