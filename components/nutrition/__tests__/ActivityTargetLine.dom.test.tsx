import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import {
  ACTIVITY_TARGET_ROUTE,
  ActivityTargetLine,
} from '@/components/nutrition/ActivityTargetLine';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import {
  activityLogContribution,
  buildActivityDay,
  computeActivityTarget,
  type ActivityTargetResult,
} from '@/utils/activityTarget';
import { formatLocalCalendarDayIso, localCalendarDayPlusDays } from '@/utils/calendarDate';

const mockObserved: Record<string, boolean> = {
  activity_target: true,
  activity_target_invite_dismissed: false,
};
const mockPush = jest.fn();

jest.mock('@/hooks/useObservedSetting', () => ({
  useObservedSetting: (setting: { type: string }) => ({
    value: mockObserved[setting.type],
    isLoading: false,
  }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergy: (kcal: number) => String(Math.round(kcal)) }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { set: jest.fn(async () => {}) },
}));
jest.mock('@/utils/inBackground', () => ({
  inBackground: (task: PromiseLike<unknown>) => Promise.resolve(task),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: object) => (values ? `${key} ${JSON.stringify(values)}` : key),
  }),
}));

const base = {
  totalCalories: 2400,
  protein: 165,
  carbs: 266,
  fats: 75,
  fiber: 30,
};

function activityFor(kind: 'workout' | 'steps' | 'none'): ActivityTargetResult {
  const startedAt = new Date(2026, 11, 10, 10, 0).getTime();
  const contributions =
    kind === 'workout'
      ? [
          activityLogContribution({
            id: 'w1',
            name: 'Push A',
            startedAt,
            completedAt: startedAt + 60 * 60 * 1000,
            caloriesBurned: 310,
          })!,
        ]
      : [];
  const today = buildActivityDay({
    contributions,
    rawSteps: kind === 'none' ? 0 : kind === 'workout' ? 4750 : 2500,
    countSteps: true,
  });
  return computeActivityTarget({
    base,
    activityLevel: 2,
    today,
    history: {
      dayTotalsKcal: Array.from({ length: 28 }, () => 260),
      recordedDays: 28,
    },
    minimumCalories: 1500,
    minimumDisabled: false,
  });
}

function dayIso(offsetDays: number) {
  return formatLocalCalendarDayIso(localCalendarDayPlusDays(new Date(), offsetDays));
}

describe('ActivityTargetLine', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockObserved.activity_target = true;
    mockObserved.activity_target_invite_dismissed = false;
  });

  it('shows the activity line and opens the target screen', () => {
    const today = dayIso(0);
    render(<ActivityTargetLine activity={activityFor('workout')} dateIso={today} />);

    expect(screen.getByText('activityTarget.line.activityAmount {"energy":"500"}')).toBeTruthy();
    expect(screen.getByText('activityTarget.line.activitySuffix')).toBeTruthy();

    fireEvent.click(screen.getByTestId('activity-target-line'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: ACTIVITY_TARGET_ROUTE,
      params: { date: today },
    });
  });

  it('shows the steps wording on a day with only steps', () => {
    render(<ActivityTargetLine activity={activityFor('steps')} dateIso={dayIso(0)} />);
    expect(screen.getByText('activityTarget.line.stepsAmount {"energy":"100"}')).toBeTruthy();
    expect(screen.getByText('activityTarget.line.stepsSuffix')).toBeTruthy();
  });

  it('shows no zero: says there is no activity today', () => {
    render(<ActivityTargetLine activity={activityFor('none')} dateIso={dayIso(0)} />);
    expect(screen.getByText('activityTarget.line.noActivity')).toBeTruthy();
    expect(screen.queryByText(/activityTarget.line.activityAmount/)).toBeNull();
  });

  it('uses the neutral activity suffix on a past day', () => {
    render(<ActivityTargetLine activity={activityFor('workout')} dateIso={dayIso(-1)} />);

    expect(screen.getByText('activityTarget.line.activitySuffixDay')).toBeTruthy();
    expect(screen.queryByText('activityTarget.line.activitySuffix')).toBeNull();
  });

  it('uses the neutral activity suffix on a future day', () => {
    render(<ActivityTargetLine activity={activityFor('workout')} dateIso={dayIso(1)} />);

    expect(screen.getByText('activityTarget.line.activitySuffixDay')).toBeTruthy();
    expect(screen.queryByText('activityTarget.line.activitySuffix')).toBeNull();
  });

  it('uses the neutral no-activity wording on a past day', () => {
    render(<ActivityTargetLine activity={activityFor('none')} dateIso={dayIso(-1)} />);

    expect(screen.getByText('activityTarget.line.noActivityDay')).toBeTruthy();
    expect(screen.queryByText('activityTarget.line.noActivity')).toBeNull();
  });

  it('does not draw the empty no-activity row on a future day', () => {
    render(<ActivityTargetLine activity={activityFor('none')} dateIso={dayIso(1)} />);

    expect(screen.queryByTestId('activity-target-line')).toBeNull();
    expect(screen.queryByText('activityTarget.line.noActivity')).toBeNull();
    expect(screen.queryByText('activityTarget.line.noActivityDay')).toBeNull();
  });

  it('invites to the feature while off and hides the invite for good', async () => {
    mockObserved.activity_target = false;
    render(<ActivityTargetLine activity={null} dateIso={dayIso(0)} />);

    expect(screen.getByText('activityTarget.line.invite')).toBeTruthy();
    fireEvent.click(screen.getByText('activityTarget.line.invite'));
    expect(mockPush).toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText('activityTarget.line.dismiss'));
    await waitFor(() =>
      expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.activityTargetInviteDismissed, true)
    );
  });

  it('renders nothing when the invite was dismissed or in intuitive eating', () => {
    mockObserved.activity_target = false;
    mockObserved.activity_target_invite_dismissed = true;
    const { container, rerender } = render(
      <ActivityTargetLine activity={null} dateIso={dayIso(0)} />
    );
    expect(container.firstChild).toBeNull();

    mockObserved.activity_target = true;
    rerender(
      <ActivityTargetLine activity={activityFor('workout')} dateIso={dayIso(0)} intuitiveMode />
    );
    expect(container.firstChild).toBeNull();
  });
});
