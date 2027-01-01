/**
 * @jest-environment jsdom
 */

import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';

import { MonthReportSummaryCard } from '@/components/stats/MonthReportSummaryCard';
import { THEMES } from '@/theme';
import type { MonthReport } from '@/utils/trainingStats/monthReport';
import type { StatsDifference } from '@/utils/trainingStats/totals';

type ThemeId = keyof typeof THEMES;

let mockThemeId: ThemeId = 'kinetic-depth';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      switch (key) {
        case 'monthReport.workouts':
          return 'Workouts';
        case 'monthReport.duration':
          return 'Duration';
        case 'monthReport.volume':
          return 'Volume';
        case 'monthReport.streak':
          return 'Streak';
        case 'monthReport.weeks':
          return `${String(options?.count)} weeks`;
        case 'monthReport.average':
          return `${String(options?.value)} average`;
        case 'monthReport.moreThan':
          return `${String(options?.value)} more than in ${String(options?.month)}`;
        case 'monthReport.lessThan':
          return `${String(options?.value)} less than in ${String(options?.month)}`;
        case 'monthReport.sameAs':
          return `Same as in ${String(options?.month)}`;
        case 'workoutSession.kg':
          return 'kg';
        default:
          return key;
      }
    },
  }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES[mockThemeId],
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatGroupedInteger: (value: number) => String(value),
    formatInteger: (value: number) => String(value),
  }),
}));
jest.mock('@/hooks/useDurationLabel', () => ({
  useDurationLabel: () => (totalSeconds: number) => `${Math.floor(totalSeconds / 60)} min`,
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

const totals = {
  workouts: 6,
  durationMs: 7_200_000,
  averageDurationMs: 3_600_000,
  volumeKg: 1200,
  sets: 20,
};

const report = (difference: StatsDifference): MonthReport => ({
  monthStart: 0,
  monthEndExclusive: 1,
  totals,
  previousTotals: totals,
  difference,
  trainedDays: [],
  records: [],
  weekStreak: 2,
});

const normalizeColor = (color: string) => {
  const element = document.createElement('div');
  element.style.color = color;
  return element.style.color;
};

const detail = (cellKey: string, text: string) =>
  within(screen.getByTestId(`month-summary-${cellKey}`)).getByText(text);

describe('MonthReportSummaryCard comparison colours', () => {
  it.each(Object.keys(THEMES) as ThemeId[])(
    '%s colours positive workout and volume differences green',
    (themeId) => {
      mockThemeId = themeId;
      const green = THEMES[themeId].colors.status.green;
      expect(green).toBeDefined();
      render(
        <MonthReportSummaryCard
          report={report({ workouts: 2, durationMs: 0, volumeKg: 300, sets: 0 })}
          units="metric"
          inProgress={false}
          previousMonthLabel="November"
        />
      );

      expect(detail('workouts', '2 more than in November').style.color).toBe(normalizeColor(green));
      expect(detail('volume', '300 kg more than in November').style.color).toBe(
        normalizeColor(green)
      );
    }
  );

  it.each(Object.keys(THEMES) as ThemeId[])(
    '%s keeps down, same and average-duration details neutral',
    (themeId) => {
      mockThemeId = themeId;
      const theme = THEMES[themeId];
      render(
        <MonthReportSummaryCard
          report={report({ workouts: 0, durationMs: -600_000, volumeKg: -300, sets: 0 })}
          units="metric"
          inProgress={false}
          previousMonthLabel="November"
        />
      );

      const neutralDetails = [
        detail('workouts', 'Same as in November'),
        detail('volume', '300 kg less than in November'),
        detail('duration', '60 min average'),
      ];
      for (const element of neutralDetails) {
        expect(element.style.color).not.toBe(normalizeColor(theme.colors.status.green));
        if (element.style.color) {
          expect(element.style.color).toBe(normalizeColor(theme.colors.text.secondary));
        }
      }
    }
  );

  it.each(Object.keys(THEMES) as ThemeId[])(
    '%s hides comparisons while the month is in progress',
    (themeId) => {
      mockThemeId = themeId;
      render(
        <MonthReportSummaryCard
          report={report({ workouts: 2, durationMs: 0, volumeKg: 300, sets: 0 })}
          units="metric"
          inProgress
          previousMonthLabel="November"
        />
      );

      expect(screen.getByTestId('month-summary-workouts').textContent).not.toContain('November');
      expect(screen.getByTestId('month-summary-volume').textContent).not.toContain('November');
      expect(detail('duration', '60 min average')).toBeTruthy();
    }
  );
});
