import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';

import { TrainingPreferencesSection } from '@/components/settings/TrainingPreferencesSection';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { SettingsService } from '@/database/services/SettingsService';
import { refreshAllNotifications } from '@/services/notificationRefresh';

const mockUpdate = jest.fn(async () => undefined);
let mockGoalState: {
  value: number | null;
  isLoading: boolean;
  failed: boolean;
  reload: jest.Mock;
} = { value: 3, isLoading: false, failed: false, reload: jest.fn() };
let mockPrefs = { goalAtRisk: false };
let mockWeekStart = 1;

const mockLabels: Record<string, string> = {
  'workoutSettings.week.monday': 'Monday',
  'workoutSettings.week.saturday': 'Saturday',
  'workoutSettings.week.sunday': 'Sunday',
  'common.tryAgain': 'Try again',
};

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => mockLabels[key] ?? key }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useWeekStart', () => ({ useWeekStart: () => mockWeekStart }));
jest.mock('@/hooks/useKeyedAsync', () => ({
  useKeyedAsync: () => mockGoalState,
}));
jest.mock('@/hooks/useNotificationPreferences', () => ({
  useNotificationPreferences: () => ({ prefs: mockPrefs, update: mockUpdate }),
}));
jest.mock('@/hooks/useNotificationDelivery', () => ({
  useNotificationDelivery: () => ({ blocked: false }),
}));
jest.mock('@/components/notifications/NotificationsOffNotice', () => ({
  NotificationsOffNotice: () => <div data-testid="notices-off" />,
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children?: ReactNode }) => <div data-testid="card">{children}</div>,
}));
jest.mock('@/components/theme/ListRow', () => ({
  ListRow: ({
    variant,
    title,
    subtitle,
    onPress,
    disabled,
    testID,
  }: {
    variant?: string;
    title: string;
    subtitle?: string;
    onPress?: () => void;
    disabled?: boolean;
    testID?: string;
  }) => (
    <button
      type="button"
      data-variant={variant}
      data-testid={testID}
      onClick={onPress}
      disabled={disabled}
    >
      <span>{title}</span>
      {subtitle ? <span>{subtitle}</span> : null}
    </button>
  ),
}));
jest.mock('@/components/theme/SegmentedControl', () => ({
  SegmentedControl: ({
    options,
    value,
    onValueChange,
  }: {
    options: { value: string; label: string }[];
    value: string;
    onValueChange: (value: string) => void;
  }) => (
    <div>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onValueChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('@/components/theme/StepperInput', () => ({
  StepperInput: ({
    label,
    value,
    onIncrement,
    onDecrement,
  }: {
    label: string;
    value: number;
    onIncrement: () => void;
    onDecrement: () => void;
  }) => (
    <div>
      <span>{label}</span>
      <span data-testid="goal-value">{value}</span>
      <button type="button" aria-label="goal-increment" onClick={onIncrement} />
      <button type="button" aria-label="goal-decrement" onClick={onDecrement} />
    </div>
  ),
}));
jest.mock('@/components/theme/ToggleInput', () => ({
  ToggleInput: ({
    items,
  }: {
    items: {
      key: string;
      label: string;
      value: boolean;
      onValueChange: (value: boolean) => void;
    }[];
  }) => (
    <div>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          aria-label={item.label}
          aria-pressed={item.value}
          onClick={() => item.onValueChange(!item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('@/components/theme/TextButton', () => ({
  TextButton: ({
    label,
    onPress,
    disabled,
    testID,
  }: {
    label: string;
    onPress?: () => void;
    disabled?: boolean;
    testID?: string;
  }) => (
    <button type="button" onClick={onPress} disabled={disabled} data-testid={testID}>
      {label}
    </button>
  ),
}));
jest.mock('@/database/services/ExerciseGoalService', () => ({
  ExerciseGoalService: {
    saveGoal: jest.fn(async () => undefined),
    getActiveConsistencyGoal: jest.fn(async () => ({ id: 'goal-1' })),
    deleteGoal: jest.fn(async () => undefined),
  },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { setWeekStart: jest.fn(async () => undefined) },
}));
jest.mock('@/services/NotificationService', () => ({
  NotificationService: { requestPermissions: jest.fn(async () => true) },
}));
jest.mock('@/services/notificationRefresh', () => ({
  refreshAllNotifications: jest.fn(async () => undefined),
}));
jest.mock('@/utils/inBackground', () => ({
  inBackground: (promise: Promise<unknown> | undefined) => {
    void promise;
  },
}));

describe('TrainingPreferencesSection', () => {
  beforeEach(() => {
    mockGoalState = { value: 3, isLoading: false, failed: false, reload: jest.fn() };
    mockPrefs = { goalAtRisk: false };
    mockWeekStart = 1;
    jest.clearAllMocks();
    jest.useRealTimers();
    jest.mocked(ExerciseGoalService.saveGoal).mockResolvedValue(undefined as never);
    jest
      .mocked(ExerciseGoalService.getActiveConsistencyGoal)
      .mockResolvedValue({ id: 'goal-1' } as never);
    jest.mocked(ExerciseGoalService.deleteGoal).mockResolvedValue(undefined);
  });

  it('offers Monday, Saturday and Sunday and saves the chosen week start', async () => {
    render(<TrainingPreferencesSection visible />);

    expect(screen.getByText('Monday').getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText('Saturday')).toBeTruthy();
    expect(screen.getByText('Sunday')).toBeTruthy();

    fireEvent.click(screen.getByText('Sunday'));

    expect(SettingsService.setWeekStart).toHaveBeenCalledWith(0);
    await act(async () => {});
    expect(refreshAllNotifications).toHaveBeenCalled();
  });

  it('puts the week and the goal in their own cards, with the count-both note after them', () => {
    render(<TrainingPreferencesSection visible />);

    const cards = screen.getAllByTestId('card');
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByTestId('week-start-settings')).toBeTruthy();
    expect(within(cards[1]).getByTestId('weekly-goal-settings')).toBeTruthy();
    const note = screen.getByTestId('count-both-note');
    expect(note.textContent).toBe('workoutSettings.weeklyGoal.note');
    for (const card of cards) {
      expect(within(card).queryByTestId('count-both-note')).toBeNull();
    }
  });

  it('shows the weekly goal and toggles the last-day notice', async () => {
    render(<TrainingPreferencesSection visible />);

    expect(screen.getByTestId('goal-value').textContent).toBe('3');
    fireEvent.click(screen.getByLabelText('workoutSettings.weeklyGoal.notice'));

    expect(mockUpdate).toHaveBeenCalledWith({ goalAtRisk: true });
    await waitFor(() => expect(refreshAllNotifications).toHaveBeenCalled());
  });

  it('saves the changed weekly sessions', async () => {
    jest.useFakeTimers();
    render(<TrainingPreferencesSection visible />);

    fireEvent.click(screen.getByLabelText('goal-increment'));
    expect(screen.getByTestId('goal-value').textContent).toBe('4');

    await act(async () => {
      jest.advanceTimersByTime(600);
    });
    expect(ExerciseGoalService.saveGoal).toHaveBeenCalledWith({
      goalType: 'consistency',
      targetSessionsPerWeek: 4,
    });
  });

  it('offers the weekly goal row with an add action when there is no goal and creates it', async () => {
    mockGoalState = { value: null, isLoading: false, failed: false, reload: jest.fn() };
    render(<TrainingPreferencesSection visible />);

    const add = screen.getByTestId('weekly-goal-add');
    expect(add.getAttribute('data-variant')).toBe('grouped');
    expect(within(add).getByText('workoutSettings.weeklyGoal.sessionsPerWeek')).toBeTruthy();
    expect(within(add).getByText('workoutSettings.weeklyGoal.sessionsHint')).toBeTruthy();
    expect(screen.queryByTestId('goal-value')).toBeNull();

    fireEvent.click(add);

    await waitFor(() =>
      expect(ExerciseGoalService.saveGoal).toHaveBeenCalledWith({
        goalType: 'consistency',
        targetSessionsPerWeek: 3,
      })
    );
    await waitFor(() => expect(mockGoalState.reload).toHaveBeenCalled());
    expect(refreshAllNotifications).not.toHaveBeenCalled();
  });

  it('lets the weekly goal be removed again', async () => {
    render(<TrainingPreferencesSection visible />);

    fireEvent.click(screen.getByTestId('weekly-goal-remove'));

    await waitFor(() => expect(ExerciseGoalService.getActiveConsistencyGoal).toHaveBeenCalled());
    await waitFor(() => expect(ExerciseGoalService.deleteGoal).toHaveBeenCalledWith('goal-1'));
    await waitFor(() => expect(mockGoalState.reload).toHaveBeenCalled());
    expect(refreshAllNotifications).not.toHaveBeenCalled();
  });

  it('shows an error when adding the weekly goal fails', async () => {
    mockGoalState = { value: null, isLoading: false, failed: false, reload: jest.fn() };
    jest.mocked(ExerciseGoalService.saveGoal).mockRejectedValueOnce(new Error('nope'));
    render(<TrainingPreferencesSection visible />);

    fireEvent.click(screen.getByTestId('weekly-goal-add'));

    expect(await screen.findByTestId('weekly-goal-action-error')).toBeTruthy();
    expect(screen.getByText('workoutSettings.weeklyGoal.saveFailed')).toBeTruthy();
  });

  it('shows the error state with retry', () => {
    mockGoalState = { value: null, isLoading: false, failed: true, reload: jest.fn() };
    render(<TrainingPreferencesSection visible />);

    expect(screen.getByText('workoutSettings.weeklyGoal.loadFailed')).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    expect(mockGoalState.reload).toHaveBeenCalled();
  });
});
