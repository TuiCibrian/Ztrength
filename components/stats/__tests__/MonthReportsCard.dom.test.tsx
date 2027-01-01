/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';

import { MonthReportsCard, MonthReportsCardView } from '@/components/stats/MonthReportsCard';
import { at, block, exercise, workout } from '@/utils/trainingStats/__tests__/fixtures';

const mockPush = jest.fn();
const mockRetry = jest.fn();
let mockDataset: { workouts: ReturnType<typeof workout>[]; bodyWeightKg: number } | null = null;
let mockIsLoading = false;
let mockFailed = false;

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  DEFAULT_LANG: 'en-US',
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      if (key === 'monthReport.statistics.openMonth') {
        return `Open the ${String(options?.month)} report`;
      }

      return key;
    },
  }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ colors: { accent: { primary: '#f00' } } }),
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    testID,
  }: {
    label: string;
    onPress?: () => void;
    testID?: string;
  }) => (
    <button type="button" onClick={onPress} data-testid={testID}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/Chip', () => ({
  Chip: ({
    label,
    onPress,
    testID,
    accessibilityLabel,
  }: {
    label: string;
    onPress?: () => void;
    testID?: string;
    accessibilityLabel?: string;
  }) => (
    <button type="button" onClick={onPress} data-testid={testID} aria-label={accessibilityLabel}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/stats/useTrainingStatsData', () => ({
  useTrainingStatsData: () => ({
    dataset: mockDataset,
    isLoading: mockIsLoading,
    failed: mockFailed,
    retry: mockRetry,
  }),
}));

const bench = exercise('bench', { name: 'Bench' });
const december = workout({
  id: 'dec1',
  startedAt: at(2026, 12, 5),
  exercises: [block(bench, [{ weight: 80, reps: 8 }])],
});
const november = workout({
  id: 'nov1',
  startedAt: at(2026, 11, 5),
  exercises: [block(bench, [{ weight: 70, reps: 8 }])],
});

describe('MonthReportsCard', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockRetry.mockClear();
    mockDataset = { workouts: [december, november], bodyWeightKg: 0 };
    mockIsLoading = false;
    mockFailed = false;
  });

  it('lists every month with workouts and opens its report from Statistics', () => {
    render(<MonthReportsCard />);

    expect(screen.getByTestId('month-reports-month-2026-12')).toBeTruthy();
    expect(screen.getByTestId('month-reports-month-2026-11')).toBeTruthy();
    fireEvent.click(screen.getByTestId('month-reports-month-2026-11'));
    expect(mockPush).toHaveBeenCalledWith('/app/workout/month-report?month=2026-11');
    expect(screen.getByTestId('month-reports-month-2026-12').textContent).toBe('Dec 2026');
  });

  it('uses workouts handed by the Statistics screen without loading the dataset again', () => {
    mockDataset = null;
    render(<MonthReportsCard workouts={[december, november]} />);

    expect(screen.getByTestId('month-reports-month-2026-12')).toBeTruthy();
    expect(screen.queryByText('common.loading')).toBeNull();
  });

  it('shows the loading, empty and error states', () => {
    const onOpenMonth = jest.fn();
    const { rerender } = render(
      <MonthReportsCardView
        workouts={null}
        isLoading
        failed={false}
        onRetry={mockRetry}
        onOpenMonth={onOpenMonth}
      />
    );
    expect(screen.getByTestId('month-reports-card')).toBeTruthy();
    expect(screen.getByText('common.loading')).toBeTruthy();

    rerender(
      <MonthReportsCardView
        workouts={[]}
        isLoading={false}
        failed={false}
        onRetry={mockRetry}
        onOpenMonth={onOpenMonth}
      />
    );
    expect(screen.getByText('monthReport.statistics.empty')).toBeTruthy();

    rerender(
      <MonthReportsCardView
        workouts={null}
        isLoading={false}
        failed
        onRetry={mockRetry}
        onOpenMonth={onOpenMonth}
      />
    );
    expect(screen.getByText('monthReport.statistics.loadFailed')).toBeTruthy();
    fireEvent.click(screen.getByTestId('month-reports-retry'));
    expect(mockRetry).toHaveBeenCalledTimes(1);
  });

  it('offers nothing to open when there are no workouts', () => {
    mockDataset = { workouts: [], bodyWeightKg: 0 };
    render(<MonthReportsCard />);

    expect(screen.getByText('monthReport.statistics.empty')).toBeTruthy();
    expect(screen.queryByTestId('month-reports-month-2026-12')).toBeNull();
  });
});
