import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { WaterDiaryCard } from '@/components/water/WaterDiaryCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

const mockPush = jest.fn();
const mockAddFromContainer = jest.fn(async () => ({}));
const mockRemoveLast = jest.fn(async () => ({}));
const mockReload = jest.fn(async () => {});
const mockSchedule = jest.fn(async () => {});
let mockHookState: {
  data: any;
  isLoading: boolean;
  hasError: boolean;
} = { data: null, isLoading: true, hasError: false };

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock('lucide-react-native', () => ({
  ChevronRight: () => null,
}));

jest.mock('@/hooks/useWaterDayData', () => ({
  useWaterDayData: () => ({ ...mockHookState, reload: mockReload }),
}));

jest.mock('@/hooks/useTheme', () => ({
  useTheme: jest.fn(),
}));
const mockedTheme = jest.mocked(useTheme);

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric' }),
}));

jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number) => String(value),
  }),
}));

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
  }),
}));

jest.mock('@/database/services/WaterService', () => ({
  WaterService: {
    addFromContainer: (...args: unknown[]) => mockAddFromContainer(...args),
    removeLast: (...args: unknown[]) => mockRemoveLast(...args),
  },
}));

jest.mock('@/services/WaterNotificationService', () => ({
  WaterNotificationService: {
    scheduleWaterReminders: () => mockSchedule(),
  },
}));

jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: unknown } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Path: host('path'),
  };
});

function dataWithGoal(goalMl = 3000, drunkMl = 1750, glassMl = 250) {
  return {
    dayKey: '2026-06-10',
    logs: [],
    containers: [],
    workouts: [],
    summary: {
      drunkMl,
      goal: { baseMl: goalMl - 500, workoutBonusMl: 500, totalMl: goalMl, source: 'automatic' },
    },
    weightKg: 82.4,
    settings: { automatic: true, workoutBonus: true, manualGoalMl: null },
    glass: {
      id: 'builtin-glass',
      builtinKey: 'glass',
      name: null,
      drawing: 'glass',
      amountMl: glassMl,
      order: 0,
    },
  };
}

describe('WaterDiaryCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedTheme.mockReturnValue(THEMES['kinetic-silver']);
    mockHookState = { data: dataWithGoal(), isLoading: false, hasError: false };
  });

  it('draws one glass per glass amount, caps large goals at twelve and shows the workout bonus', () => {
    render(<WaterDiaryCard date={new Date(2026, 5, 10)} />);

    expect(screen.getAllByTestId(/^water-glass-/)).toHaveLength(12);
    expect(screen.getByTestId('water-card-goal').textContent).toContain('ofGoal');
    expect(screen.getByText(/workoutBonus/)).toBeTruthy();
  });

  it('adds a glass when an empty one is tapped', async () => {
    render(<WaterDiaryCard date={new Date(2026, 5, 10)} />);

    fireEvent.click(screen.getByTestId('water-glass-9'));
    await waitFor(() => expect(mockAddFromContainer).toHaveBeenCalledTimes(1));
    expect(mockAddFromContainer).toHaveBeenCalledWith('builtin-glass', {
      loggedAt: expect.any(Number),
    });
  });

  it('removes a glass when the last full one is tapped', async () => {
    render(<WaterDiaryCard date={new Date(2026, 5, 10)} />);

    fireEvent.click(screen.getByTestId('water-glass-6'));
    await waitFor(() => expect(mockRemoveLast).toHaveBeenCalledTimes(1));
    expect(mockRemoveLast).toHaveBeenCalledWith({ day: expect.any(Date) });
  });

  it('ignores full glasses that are not the last full one and shows the goal reached note', () => {
    mockHookState = {
      data: {
        ...dataWithGoal(2500, 2500),
        summary: {
          drunkMl: 2500,
          goal: { baseMl: 2500, workoutBonusMl: 0, totalMl: 2500, source: 'automatic' },
        },
      },
      isLoading: false,
      hasError: false,
    };
    render(<WaterDiaryCard date={new Date(2026, 5, 10)} />);

    expect(screen.getByText('nutrition.water.goalReached')).toBeTruthy();
    fireEvent.click(screen.getByTestId('water-glass-0'));
    expect(mockRemoveLast).not.toHaveBeenCalled();
  });

  it('shows every full glass at the same full blue and opacity, not only the tappable last one', () => {
    render(<WaterDiaryCard date={new Date(2026, 5, 10)} />);
    const water = THEMES['kinetic-silver'].colors.status.water;

    for (let index = 0; index <= 6; index += 1) {
      const glass = screen.getByTestId(`water-glass-${index}`);
      expect(Number(glass.style.opacity || 1)).toBe(1);
      const filledPath = glass.querySelector('path[fill]');
      expect(filledPath?.getAttribute('fill')).toBe(water);
      expect(
        filledPath?.getAttribute('fillOpacity') ?? filledPath?.getAttribute('fill-opacity')
      ).toBe('1');
    }

    expect(screen.getByTestId('water-glass-6').getAttribute('aria-disabled')).toBeNull();
    for (let index = 0; index < 6; index += 1) {
      expect(screen.getByTestId(`water-glass-${index}`).getAttribute('aria-disabled')).toBe('true');
    }
  });

  it('opens the water screen from the header and offers the goal prompt without a goal', () => {
    mockHookState = {
      data: { ...dataWithGoal(0, 0), summary: { drunkMl: 0, goal: null } },
      isLoading: false,
      hasError: false,
    };
    render(<WaterDiaryCard date={new Date(2026, 5, 10)} />);

    expect(screen.getByTestId('water-card-goal').textContent).toBe('nutrition.water.setGoal');
    expect(screen.queryAllByTestId(/^water-glass-/)).toHaveLength(0);
    fireEvent.click(screen.getByLabelText('nutrition.water.title'));
    expect(mockPush).toHaveBeenCalledWith('/app/nutrition/water?date=2026-06-10');
  });

  it('shows a retry action when loading fails', () => {
    mockHookState = { data: null, isLoading: false, hasError: true };
    render(<WaterDiaryCard date={new Date(2026, 5, 10)} />);

    expect(screen.getByText('nutrition.water.loadError')).toBeTruthy();
    fireEvent.click(screen.getByText('common.tryAgain'));
    expect(mockReload).toHaveBeenCalled();
  });
});
