/**
 * @jest-environment jsdom
 */

import { render, screen, waitFor } from '@testing-library/react';

import { MonthReportHomeCard } from '@/components/stats/MonthReportHomeCard';
import type { AppLockScope } from '@/constants/settings';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  DEFAULT_LANG: 'en-US',
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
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
  Button: ({ label, testID }: { label: string; testID?: string }) => (
    <button type="button" data-testid={testID}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/IconButton', () => ({
  IconButton: ({ testID }: { testID?: string }) => <button type="button" data-testid={testID} />,
}));
jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({
    isLocked: (_scope: AppLockScope) => false,
    pending: false,
  }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('@/hooks/useLocalToday', () => ({
  useLocalToday: () => new Date(2026, 0, 2, 12).getTime(),
}));
jest.mock('@/hooks/useKeyedAsync', () => ({
  useKeyedAsync: () => ({ value: '', isLoading: false, failed: false }),
}));
jest.mock('@/database/database-instance', () => ({
  database: {
    withChangesForTables: jest.fn(() => ({
      subscribe: () => ({ unsubscribe: jest.fn() }),
    })),
  },
}));
jest.mock('@/database/repositories/TrainingProfileRepository', () => ({
  TrainingProfileRepository: {
    fetchWorkouts: jest.fn(async () => [
      {
        id: 'w1',
        day: new Date(2025, 11, 10).getTime(),
        durationMinutes: 30,
        volumeKg: 0,
      },
    ]),
    fetchFeed: jest.fn(),
    fetchReps: jest.fn(),
    hasFinishedWorkoutInWindow: jest.fn(async () => true),
  },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: jest.fn(async () => ''),
    set: jest.fn(async () => undefined),
  },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const repository = jest.requireMock('@/database/repositories/TrainingProfileRepository')
  .TrainingProfileRepository as {
  fetchWorkouts: jest.Mock;
  hasFinishedWorkoutInWindow: jest.Mock;
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('MonthReportHomeCard month check', () => {
  it('asks only whether the previous month had a finished workout without loading the full history', async () => {
    render(<MonthReportHomeCard />);

    await waitFor(() => expect(screen.getByTestId('month-report-home-card')).toBeTruthy());
    expect(repository.fetchWorkouts).not.toHaveBeenCalled();
    expect(repository.hasFinishedWorkoutInWindow).toHaveBeenCalledWith({
      start: new Date(2025, 11, 1).getTime(),
      endExclusive: new Date(2026, 0, 1).getTime(),
    });
  });
});
