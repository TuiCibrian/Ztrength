/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react';
import { es as esES } from 'date-fns/locale';

import { MonthReportShareCard } from '@/components/stats/MonthReportShareCard';
import { at, block, exercise, workout } from '@/utils/trainingStats/__tests__/fixtures';
import { monthReport, monthTrainingGrid } from '@/utils/trainingStats/monthReport';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      if (key === 'monthReport.weeks') {
        return `${String(options?.count)} weeks`;
      }

      return key;
    },
  }),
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

const bench = exercise('bench', { name: 'Bench' });
const december = workout({
  id: 'dec1',
  startedAt: at(2026, 12, 1, 10),
  exercises: [block(bench, [{ weight: 80, reps: 8 }])],
});
const month = at(2026, 12, 1, 0);
const report = monthReport({
  workouts: [december],
  month,
  today: at(2027, 1, 5),
  weekStartsOn: 1,
});
const grid = monthTrainingGrid({ workouts: [december], month, weekStartsOn: 1 });

describe('MonthReportShareCard', () => {
  it('draws week rows of seven cells with capital letters and 1 December under Tuesday in Spanish', () => {
    render(
      <MonthReportShareCard
        captureRef={{ current: null }}
        report={report}
        month={month}
        monthLabel="Diciembre 2026"
        grid={grid}
        weekStartsOn={1}
        locale={esES}
        units="metric"
        inProgress={false}
      />
    );

    expect(screen.getByTestId('month-share-card')).toBeTruthy();
    const label = screen.getByText('monthReport.trainedDays');
    const gridContainer = label.parentElement!.children[2] as HTMLElement;
    const header = label.parentElement!.children[1] as HTMLElement;
    const letters = Array.from(header.children).map((cell) => cell.textContent);
    expect(letters).toEqual(['L', 'M', 'M', 'J', 'V', 'S', 'D']);
    expect(gridContainer.children.length).toBeGreaterThan(1);
    for (const week of Array.from(gridContainer.children)) {
      expect(week.children).toHaveLength(7);
    }

    const tuesdayIndex = letters.indexOf('M');
    expect(tuesdayIndex).toBe(1);
    const firstWeek = gridContainer.children[0] as HTMLElement;
    expect(firstWeek.children[tuesdayIndex].textContent).toBe('1');
  });
});
