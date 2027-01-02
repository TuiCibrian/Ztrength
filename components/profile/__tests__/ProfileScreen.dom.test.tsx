/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

import ProfileScreen from '@/app/app/(tabs)/profile';
import { useAppLock } from '@/context/AppLockContext';
import { useConsistencyGoalHistory } from '@/hooks/useConsistencyGoals';
import { useNeedsSetup } from '@/hooks/useNeedsSetup';
import { useTrainingFeed, useTrainingWorkouts } from '@/hooks/useTrainingProfile';
import { useUserMetrics } from '@/hooks/useUserMetrics';

const mockNavigate = jest.fn();

jest.mock('expo-router', () => ({
  useIsFocused: () => true,
  useRouter: () => ({ navigate: mockNavigate }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (k: string, o?: { count?: number }) => (o?.count === undefined ? k : `${k}:${o.count}`),
    i18n: { language: 'en-US' },
  }),
}));
jest.mock('lucide-react-native', () => {
  return new Proxy({ __esModule: true }, { get: () => () => null });
});
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ colors: { accent: {}, text: {}, background: {}, border: {} } }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').es,
}));
jest.mock('@/utils/bmiHelper', () => ({ calculateBMIWithStatus: () => ({ bmi: 24.5 }) }));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useDisplayName', () => ({ useDisplayName: () => 'Diego' }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatDecimal: (v: number) => String(v),
    formatInteger: (v: number) => String(v),
    formatRoundedDecimal: (v: number) => String(v),
    locale: 'en-US',
  }),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric', weightUnit: 'kg', heightUnit: 'cm' }),
}));
jest.mock('@/hooks/useLocalToday', () => ({
  useLocalToday: () => new Date(2026, 11, 31).getTime(),
}));
jest.mock('@/hooks/useSupporter', () => ({ useSupporterRecord: () => null }));
jest.mock('@/hooks/useSyncTracking', () => ({
  useSyncTracking: () => ({ isSyncing: false, syncInBackground: jest.fn() }),
}));
jest.mock('@/hooks/useUser', () => ({
  useUser: () => ({ user: { fitnessGoal: 'weight_loss' }, isLoading: false }),
}));
jest.mock('@/hooks/useUserMetrics', () => ({ useUserMetrics: jest.fn() }));
jest.mock('@/hooks/useNeedsSetup', () => ({ useNeedsSetup: jest.fn() }));
jest.mock('@/context/AppLockContext', () => ({ useAppLock: jest.fn() }));
jest.mock('@/context/ChartTooltipContext', () => ({
  ChartTooltipProvider: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('@/hooks/useTrainingProfile', () => ({
  useTrainingWorkouts: jest.fn(),
  useTrainingFeed: jest.fn(),
}));
jest.mock('@/hooks/useConsistencyGoals', () => ({
  useConsistencyGoalHistory: jest.fn(),
}));
jest.mock('@/components/MasterLayout', () => ({
  MasterLayout: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ leading }: any) =>
    leading ? <button onClick={leading.onPress}>{leading.label}</button> : null,
}));
jest.mock('@/components/theme/IconButton', () => ({
  IconButton: ({ onPress, testID }: any) => <button data-testid={testID} onClick={onPress} />,
}));
jest.mock('@/components/theme/ProgressIndicator', () => ({ ProgressIndicator: () => null }));
jest.mock('@/components/theme/TextButton', () => ({
  TextButton: ({ label, onPress }: any) => <button onClick={onPress}>{label}</button>,
}));
jest.mock('@/components/StatStrip', () => ({
  StatStrip: ({ items }: any) => (
    <div>
      {items.map((item: any) => (
        <button key={item.key} data-testid={`body-${item.key}`} onClick={item.onPress}>
          {item.value}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('@/components/profile/ProfileAvatar', () => ({ ProfileAvatar: () => null }));
jest.mock('@/components/supporter/SupporterBadge', () => ({ SupporterBadge: () => null }));
jest.mock('@/components/profile/ProfilePanel', () => ({
  ProfilePanel: ({ onStatistics }: any) => <button onClick={onStatistics}>statistics</button>,
}));
jest.mock('@/components/profile/TrainingChart', () => ({
  TrainingChart: () => <div data-testid="chart" />,
}));
jest.mock('@/components/profile/WeightPredictionCard', () => ({
  WeightPredictionCard: () => <div data-testid="prediction" />,
}));
jest.mock('@/components/profile/RestGameHighscoreCard', () => ({
  RestGameHighscoreCard: () => null,
}));
jest.mock('@/components/profile/FinishSetupCard', () => ({
  FinishSetupCard: () => <div data-testid="finish-setup" />,
}));
jest.mock('@/components/profile/ProfileFeedCard', () => ({
  ProfileFeedCard: ({ item, onOpen, onMenu }: any) => (
    <div>
      <button onClick={() => onOpen(item.log.id)}>{`open-${item.log.id}`}</button>
      <button onClick={() => onMenu(item.log.id)}>{`menu-${item.log.id}`}</button>
    </div>
  ),
}));
jest.mock('@/components/modals/PastWorkoutDetailModal', () => ({
  __esModule: true,
  default: ({ workoutId, openMenu }: any) => (
    <div data-testid="detail">{`${workoutId}:${openMenu}`}</div>
  ),
}));
jest.mock('@/components/modals/EditProfileModal', () => ({
  EditProfileModal: () => <div data-testid="edit-profile" />,
}));
jest.mock('@/components/modals/ExercisesModal', () => ({ __esModule: true, default: () => null }));

const at = (date: number) => ({
  id: String(date),
  day: new Date(2026, 11, date).getTime(),
  startedAt: new Date(2026, 11, date, 18).getTime(),
  completedAt: new Date(2026, 11, date, 18, 30).getTime(),
  type: 'strength',
  activity: null,
  durationMinutes: 30,
  volumeKg: 0,
});

const lock = (...areas: string[]) =>
  jest.mocked(useAppLock).mockReturnValue({
    isLocked: (area: string) => areas.includes(area),
  } as never);

beforeEach(() => {
  jest.clearAllMocks();
  lock();
  jest.mocked(useNeedsSetup).mockReturnValue({ needsSetup: false, finishSetup: jest.fn() });
  jest.mocked(useUserMetrics).mockReturnValue({ metrics: { weight: 75 } } as never);
  jest.mocked(useTrainingWorkouts).mockReturnValue({
    data: [at(29), at(22), at(1)],
    isLoading: false,
  } as never);
  jest.mocked(useTrainingFeed).mockReturnValue({
    data: { items: [{ log: { id: 'w1' }, exercises: [] }], hasMore: true },
    isLoading: false,
  } as never);
  jest.mocked(useConsistencyGoalHistory).mockReturnValue({
    data: [],
    isLoading: false,
    failed: false,
    retry: jest.fn(),
  } as never);
});

it('shows totals, the week streak and missing body values as a dash', () => {
  render(<ProfileScreen />);

  expect(screen.getByTestId('profile-stat-profileHome.workouts').textContent).toContain('3');
  expect(screen.getByTestId('profile-stat-profileHome.thisMonth').textContent).toContain('3');
  expect(screen.getByTestId('profile-stat-profileHome.streak').textContent).toContain(
    'profileHome.weeksShort:2'
  );
  expect(screen.getByTestId('body-weight').textContent).toBe('75');
  expect(screen.getByTestId('body-height').textContent).toBe('–');
  fireEvent.click(screen.getByTestId('body-bmi'));
  expect(mockNavigate).toHaveBeenCalledWith('/app/measurements');
});

it('leaves cardio activities out of the profile totals, month and streak', () => {
  jest.mocked(useTrainingWorkouts).mockReturnValue({
    data: [
      at(29),
      {
        ...at(28),
        id: 'walk',
        type: 'cardio',
        activity: 'walk',
        durationMinutes: 90,
      },
    ],
    isLoading: false,
  } as never);
  render(<ProfileScreen />);

  expect(screen.getByTestId('profile-stat-profileHome.workouts').textContent).toContain('1');
  expect(screen.getByTestId('profile-stat-profileHome.thisMonth').textContent).toContain('1');
  expect(screen.getByTestId('profile-stat-profileHome.streak').textContent).toContain(
    'profileHome.weeksShort:1'
  );
});

it('counts only weeks that meet the weekly goal in the profile streak', () => {
  jest.mocked(useTrainingWorkouts).mockReturnValue({
    data: [at(29), at(30), at(22), at(23), at(15)],
    isLoading: false,
  } as never);
  jest.mocked(useConsistencyGoalHistory).mockReturnValue({
    data: [
      {
        targetSessionsPerWeek: 2,
        createdAt: new Date(2026, 11, 1).getTime(),
        effectiveUntil: null,
      },
    ],
    isLoading: false,
    failed: false,
    retry: jest.fn(),
  } as never);
  render(<ProfileScreen />);

  expect(screen.getByTestId('profile-stat-profileHome.streak').textContent).toContain(
    'profileHome.weeksShort:2'
  );
});

it('opens the statistics screen from the dashboard panel', () => {
  render(<ProfileScreen />);
  fireEvent.click(screen.getByText('statistics'));

  expect(mockNavigate).toHaveBeenCalledWith('/app/workout/statistics');
});

it('opens the editor from the header', () => {
  render(<ProfileScreen />);
  fireEvent.click(screen.getByText('profileHome.editProfile'));

  expect(screen.getByTestId('edit-profile')).toBeTruthy();
});

it('offers setup and still opens the editor while the profile is empty', () => {
  jest.mocked(useNeedsSetup).mockReturnValue({ needsSetup: true, finishSetup: jest.fn() });
  render(<ProfileScreen />);

  expect(screen.getByTestId('finish-setup')).toBeTruthy();
  fireEvent.click(screen.getByText('profileHome.editProfile'));

  expect(screen.getByTestId('edit-profile')).toBeTruthy();
});

it('opens a workout, or its menu, and loads five more', () => {
  render(<ProfileScreen />);
  expect(useTrainingFeed).toHaveBeenLastCalledWith(5);
  fireEvent.click(screen.getByText('open-w1'));
  expect(screen.getByTestId('detail').textContent).toBe('w1:false');
  fireEvent.click(screen.getByText('profileHome.seeMore'));
  expect(useTrainingFeed).toHaveBeenLastCalledWith(10);
});

it('opens the workout with its menu from the three dots', () => {
  render(<ProfileScreen />);
  fireEvent.click(screen.getByText('menu-w1'));

  expect(screen.getByTestId('detail').textContent).toBe('w1:true');
});

it('hides what the locks cover', () => {
  lock('workout', 'progress');
  render(<ProfileScreen />);

  expect(screen.getByTestId('profile-locked')).toBeTruthy();
  expect(screen.queryByTestId('chart')).toBeNull();
  expect(screen.queryByTestId('profile-feed')).toBeNull();
  expect(screen.queryByTestId('profile-stat-profileHome.workouts')).toBeNull();
  expect(screen.queryByTestId('body-weight')).toBeNull();
  expect(screen.queryByTestId('prediction')).toBeNull();
  expect(useTrainingWorkouts).toHaveBeenCalledWith(false);
});
