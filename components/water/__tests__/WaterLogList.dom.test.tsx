import { fireEvent, render, screen } from '@testing-library/react';

import { WaterLogList } from '@/components/water/WaterLogList';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('lucide-react-native', () => ({
  Droplet: () => null,
}));

jest.mock('@/hooks/useTheme', () => ({
  useTheme: jest.fn(),
}));
const mockedTheme = jest.mocked(useTheme);
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric' }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ locale: 'en-US', formatInteger: (value: number) => String(value) }),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
  }),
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

const log = (overrides: Record<string, unknown>) =>
  ({
    id: 'log-1',
    amountMl: 250,
    loggedAt: Date.UTC(2026, 5, 10, 18, 20),
    timezone: '+00:00',
    containerName: null,
    containerDrawing: 'glass',
    ...overrides,
  }) as never;

describe('WaterLogList', () => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(THEMES['kinetic-silver']);
  });

  it('marks an entry logged during a finished workout and opens its menu on tap', () => {
    const onPressLog = jest.fn();
    const duringLog = log({});
    render(
      <WaterLogList
        title="Today"
        logs={[duringLog]}
        workouts={
          [
            {
              startedAt: Date.UTC(2026, 5, 10, 17, 30),
              completedAt: Date.UTC(2026, 5, 10, 18, 45),
            },
          ] as never
        }
        onPressLog={onPressLog}
      />
    );

    expect(screen.getByText(/duringWorkout/)).toBeTruthy();
    fireEvent.click(screen.getByTestId('water-log-log-1'));
    expect(onPressLog).toHaveBeenCalledWith(duringLog);
  });

  it('shows the empty state when the day has no logs', () => {
    render(<WaterLogList title="Today" logs={[]} workouts={[]} onPressLog={jest.fn()} />);

    expect(screen.getByTestId('water-log-empty')).toBeTruthy();
    expect(screen.getByText('nutrition.water.dayEmptyTitle')).toBeTruthy();
  });
});
