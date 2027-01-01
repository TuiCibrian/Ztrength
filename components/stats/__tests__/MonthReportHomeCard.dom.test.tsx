/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { MonthReportHomeCard } from '@/components/stats/MonthReportHomeCard';
import type { AppLockScope } from '@/constants/settings';

const mockPush = jest.fn();
const mockGet = jest.fn();
const mockSet = jest.fn(() => Promise.resolve());
let mockToday = new Date(2026, 0, 2, 12).getTime();
let mockLocked = false;
let mockPending = false;
let mockHasWorkout = true;
let mockIsLoading = false;
let mockDismissed = '';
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
      if (key === 'monthReport.homeCard.title') {
        return `Your ${String(options?.month)} report`;
      }

      return key;
    },
  }),
}));
jest.mock('lucide-react-native', () => ({ X: () => null }));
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
jest.mock('@/components/theme/IconButton', () => ({
  IconButton: ({
    accessibilityLabel,
    onPress,
    testID,
  }: {
    accessibilityLabel: string;
    onPress?: () => void;
    testID?: string;
  }) => (
    <button type="button" onClick={onPress} aria-label={accessibilityLabel} data-testid={testID} />
  ),
}));
jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({
    isLocked: (scope: AppLockScope) => mockPending || (scope === 'workout' && mockLocked),
    pending: mockPending,
  }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('@/hooks/useLocalToday', () => ({ useLocalToday: () => mockToday }));
jest.mock('@/hooks/useTrainingProfile', () => ({
  useTrainingWorkoutInMonth: () => ({ data: mockHasWorkout, isLoading: mockIsLoading }),
}));
jest.mock('@/hooks/useKeyedAsync', () => ({
  useKeyedAsync: () => ({
    value: mockDismissed,
    isLoading: false,
    failed: mockFailed,
  }),
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: (...args: unknown[]) => mockGet(...args),
    set: (...args: unknown[]) => mockSet(...args),
  },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

describe('MonthReportHomeCard', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockGet.mockReset();
    mockGet.mockResolvedValue('');
    mockSet.mockClear();
    mockToday = new Date(2026, 0, 2, 12).getTime();
    mockLocked = false;
    mockPending = false;
    mockHasWorkout = true;
    mockIsLoading = false;
    mockDismissed = '';
    mockFailed = false;
  });

  it('offers the finished month on day 1 to 7 and opens its report', () => {
    render(<MonthReportHomeCard />);

    expect(screen.getByTestId('month-report-home-card')).toBeTruthy();
    expect(screen.getByText('Your December report')).toBeTruthy();
    fireEvent.click(screen.getByTestId('month-report-home-open'));
    expect(mockPush).toHaveBeenCalledWith('/app/workout/month-report?month=2025-12');
  });

  it('hides the card from day 8', () => {
    mockToday = new Date(2026, 0, 8, 12).getTime();
    render(<MonthReportHomeCard />);

    expect(screen.queryByTestId('month-report-home-card')).toBeNull();
  });

  it('hides the card when the finished month had no workout', () => {
    mockHasWorkout = false;
    render(<MonthReportHomeCard />);

    expect(screen.queryByTestId('month-report-home-card')).toBeNull();
  });

  it('stays hidden while the finished month is loading and when the dismissal read fails', () => {
    mockIsLoading = true;
    const { rerender } = render(<MonthReportHomeCard />);
    expect(screen.queryByTestId('month-report-home-card')).toBeNull();

    mockIsLoading = false;
    mockFailed = true;
    rerender(<MonthReportHomeCard />);
    expect(screen.queryByTestId('month-report-home-card')).toBeNull();
  });

  it('hides the card for that month once it was closed and saves the setting', async () => {
    render(<MonthReportHomeCard />);

    fireEvent.click(screen.getByTestId('month-report-home-dismiss'));
    expect(screen.queryByTestId('month-report-home-card')).toBeNull();
    await waitFor(() => {
      expect(mockSet).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'month_report_dismissed_month' }),
        '2025-12'
      );
    });
  });

  it('stays hidden when the month was already dismissed', () => {
    mockDismissed = '2025-12';
    render(<MonthReportHomeCard />);

    expect(screen.queryByTestId('month-report-home-card')).toBeNull();
  });

  it('does not render or load behind the workout lock', () => {
    mockLocked = true;
    render(<MonthReportHomeCard />);

    expect(screen.queryByTestId('month-report-home-card')).toBeNull();
  });
});
