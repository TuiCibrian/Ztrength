/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { enUS } from 'date-fns/locale';

import { MonthReportShareSheet } from '@/components/stats/MonthReportShareSheet';
import { at, block, exercise, workout } from '@/utils/trainingStats/__tests__/fixtures';
import { monthReport, monthTrainingGrid } from '@/utils/trainingStats/monthReport';

const mockCaptureAndShare = jest.fn();

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  DEFAULT_LANG: 'en-US',
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useChartCapture', () => ({
  useChartCapture: () => ({
    captureRef: { current: null },
    isCapturing: false,
    captureAndShare: mockCaptureAndShare,
  }),
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    visible,
    footer,
    children,
  }: {
    visible: boolean;
    footer?: React.ReactNode;
    children?: React.ReactNode;
  }) =>
    visible ? (
      <div data-testid="share-sheet">
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress?: () => void }) => (
    <button type="button" onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/stats/MonthReportShareCard', () => ({
  MonthReportShareCard: () => <div data-testid="month-share-card" />,
}));

const bench = exercise('bench', { name: 'Bench' });
const december = workout({
  id: 'dec1',
  startedAt: at(2026, 12, 5),
  exercises: [block(bench, [{ weight: 80, reps: 8 }])],
});

describe('MonthReportShareSheet', () => {
  it('shares the month image through the chart capture hook', () => {
    const month = at(2026, 12, 1, 0);
    const report = monthReport({
      workouts: [december],
      month,
      today: at(2027, 1, 5),
      weekStartsOn: 1,
    });
    const grid = monthTrainingGrid({ workouts: [december], month });

    render(
      <MonthReportShareSheet
        visible
        onClose={jest.fn()}
        report={report}
        month={month}
        monthLabel="December 2026"
        grid={grid}
        weekStartsOn={1}
        locale={enUS}
        units="metric"
        inProgress={false}
      />
    );

    expect(screen.getByTestId('month-share-card')).toBeTruthy();
    fireEvent.click(screen.getByText('monthReport.shareAction'));
    expect(mockCaptureAndShare).toHaveBeenCalledWith('month-report-2026-12');
  });

  it('renders nothing while closed', () => {
    const month = at(2026, 12, 1, 0);
    const report = monthReport({
      workouts: [december],
      month,
      today: at(2027, 1, 5),
      weekStartsOn: 1,
    });

    render(
      <MonthReportShareSheet
        visible={false}
        onClose={jest.fn()}
        report={report}
        month={month}
        monthLabel="December 2026"
        grid={[]}
        weekStartsOn={1}
        locale={enUS}
        units="metric"
        inProgress
      />
    );

    expect(screen.queryByTestId('share-sheet')).toBeNull();
  });
});
