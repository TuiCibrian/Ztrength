import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import HealthActivitiesRoute from '@/app/app/workout/health-activities';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import {
  EMPTY_HEALTH_ACTIVITY_OVERVIEW,
  type HealthActivityOverview,
  type HealthActivityRecord,
} from '@/utils/healthActivities';

const mockSync = jest.fn();
const mockAdd = jest.fn();
const mockDismiss = jest.fn();
const mockRequestPermissions = jest.fn(async () => true);
const mockShowSnackbar = jest.fn();
const mockObserved: Record<string, boolean> = {
  read_health_activities: true,
  health_activities_ask_before_adding: true,
};
const mockObservedLoading: Record<string, boolean> = {};

jest.mock('@/services/healthActivitiesSync', () => ({
  addHealthActivity: (...args: unknown[]) => mockAdd(...args),
  dismissHealthActivity: (...args: unknown[]) => mockDismiss(...args),
  syncHealthActivities: (...args: unknown[]) => mockSync(...args),
}));
jest.mock('@/services/healthActivities', () => ({
  requestHealthActivityPermissions: () => mockRequestPermissions(),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { set: jest.fn(async () => {}) },
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/hooks/useObservedSetting', () => ({
  useObservedSetting: (setting: { type: string }) => ({
    value: mockObserved[setting.type],
    isLoading: mockObservedLoading[setting.type] ?? false,
  }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric' }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ locale: 'en-US', formatInteger: (value: number) => String(value) }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (kcal: number) => `${kcal} kcal` }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => {
  const { enUS } = jest.requireActual('date-fns/locale/en-US');
  return { useDateFnsLocale: () => enUS };
});
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => {
    const { useEffect } = require('react');
    useEffect(callback, [callback]);
  },
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) =>
      values ? `${key} ${JSON.stringify(values)}` : key,
  }),
}));
jest.mock('@/components/ScreenLayout', () => ({
  ScreenLayout: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
let mockLocked = false;
jest.mock('@/components/lock/AreaLockGate', () => ({
  AreaLockGate: ({ area, children }: { area: string; children?: ReactNode }) =>
    mockLocked && area === 'workout' ? null : <div>{children}</div>,
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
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
      disabled?: boolean;
    }[];
  }) => (
    <div>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          disabled={item.disabled}
          onClick={() => item.onValueChange(!item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('@/components/theme/EmptyStateCard', () => ({
  EmptyStateCard: ({
    title,
    description,
    buttonLabel,
    onButtonPress,
  }: {
    title: string;
    description: string;
    buttonLabel: string;
    onButtonPress: () => void;
  }) => (
    <div>
      <span>{title}</span>
      <span>{description}</span>
      <button type="button" onClick={onButtonPress}>
        {buttonLabel}
      </button>
    </div>
  ),
}));
jest.mock('@/components/theme/ErrorStateCard', () => ({
  ErrorStateCard: ({
    title,
    description,
    onButtonPress,
  }: {
    title: string;
    description: string;
    onButtonPress: () => void;
  }) => (
    <div>
      <span>{title}</span>
      <span>{description}</span>
      <button type="button" onClick={onButtonPress}>
        retry
      </button>
    </div>
  ),
}));
jest.mock('@/components/theme/IconButton', () => ({
  IconButton: ({
    accessibilityLabel,
    onPress,
    disabled,
    testID,
  }: {
    accessibilityLabel: string;
    onPress: () => void;
    disabled?: boolean;
    testID?: string;
  }) => (
    <button
      type="button"
      aria-label={accessibilityLabel}
      disabled={disabled}
      onClick={onPress}
      data-testid={testID}
    />
  ),
}));

const MINUTE = 60_000;
const START = new Date(2026, 5, 15, 8, 10, 0).getTime();

function record(overrides: Partial<HealthActivityRecord> & { sourceRecordId: string }) {
  return {
    healthType: 'running',
    sport: 'run',
    startedAt: START,
    endedAt: START + 31 * MINUTE,
    timezone: '+02:00',
    distanceM: 5200,
    caloriesKcal: 410,
    ...overrides,
  };
}

const pendingRecord = record({ sourceRecordId: 'r1' });
const loggedRecord = record({
  sourceRecordId: 'r2',
  healthType: 'padel',
  sport: 'padel',
  startedAt: START + 3 * 60 * MINUTE,
  endedAt: START + 4 * 60 * MINUTE,
  distanceM: null,
  caloriesKcal: 300,
});

function overviewWith(pending: HealthActivityRecord[], logged = false): HealthActivityOverview {
  return {
    pending,
    logged: logged ? [{ record: loggedRecord, sport: 'padel', workoutId: 'w1' }] : [],
  };
}

describe('HealthActivitiesScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocked = false;
    mockObserved.read_health_activities = true;
    mockObserved.health_activities_ask_before_adding = true;
    mockObservedLoading.read_health_activities = false;
    mockObservedLoading.health_activities_ask_before_adding = false;
    mockSync.mockReset();
    mockSync.mockResolvedValue(overviewWith([pendingRecord], true));
    mockAdd.mockReset();
    mockAdd.mockResolvedValue({});
    mockDismiss.mockReset();
    mockDismiss.mockResolvedValue(undefined);
    mockRequestPermissions.mockReset();
    mockRequestPermissions.mockResolvedValue(true);
  });

  it('shows loading and then the pending and logged activities', async () => {
    let resolveSync: (value: HealthActivityOverview) => void = () => {};
    mockSync.mockReturnValueOnce(
      new Promise<HealthActivityOverview>((resolve) => {
        resolveSync = resolve;
      })
    );

    render(<HealthActivitiesRoute />);

    expect(screen.getByText('common.loading')).toBeTruthy();
    await act(async () => {
      resolveSync(overviewWith([pendingRecord], true));
    });

    await waitFor(() => expect(screen.getByTestId('health-activity-pending-r1')).toBeTruthy());
    expect(screen.getByText(/healthConnect.activities.rowWithDistance/)).toBeTruthy();
    expect(screen.getByText(/healthConnect.activities.rowSubtitle/)).toBeTruthy();
    expect(screen.getByTestId('health-activity-logged-r2')).toBeTruthy();
    expect(screen.getByTestId('health-activity-logged-check-r2')).toBeTruthy();
    expect(screen.getByText('healthConnect.activities.loggedBoth')).toBeTruthy();
  });

  it('adds and dismisses a source record', async () => {
    render(<HealthActivitiesRoute />);
    await waitFor(() => expect(screen.getByTestId('health-activity-pending-r1')).toBeTruthy());

    fireEvent.click(screen.getByTestId('health-activity-add-r1'));
    await waitFor(() => expect(mockAdd).toHaveBeenCalledWith(pendingRecord));
    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith('success', expect.any(String))
    );
    expect(mockSync.mock.calls.length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByTestId('health-activity-dismiss-r1'));
    await waitFor(() => expect(mockDismiss).toHaveBeenCalledWith(pendingRecord));
  });

  it('offers to bring activities when off and asks permission only then', async () => {
    mockObserved.read_health_activities = false;

    render(<HealthActivitiesRoute />);

    expect(screen.getByText('healthConnect.activities.disabledTitle')).toBeTruthy();
    expect(mockSync).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(screen.getByText('healthConnect.activities.enable'));
    });

    await waitFor(() => expect(mockRequestPermissions).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.readHealthActivities, true)
    );
    await waitFor(() => expect(mockSync).toHaveBeenCalled());
  });

  it('keeps the switch off and warns when permission is denied', async () => {
    mockObserved.read_health_activities = false;
    mockRequestPermissions.mockResolvedValueOnce(false);

    render(<HealthActivitiesRoute />);
    await act(async () => {
      fireEvent.click(screen.getByText('healthConnect.activities.enable'));
    });

    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith('error', 'healthConnect.permissionsDenied')
    );
    expect(SettingsService.set).not.toHaveBeenCalled();
    expect(mockSync).not.toHaveBeenCalled();
  });

  it('shows an empty state when there is nothing to review', async () => {
    mockSync.mockResolvedValue(EMPTY_HEALTH_ACTIVITY_OVERVIEW);

    render(<HealthActivitiesRoute />);

    await waitFor(() =>
      expect(screen.getByText('healthConnect.activities.emptyTitle')).toBeTruthy()
    );
  });

  it('shows an error state with a retry', async () => {
    mockSync.mockRejectedValueOnce(new Error('read failed'));
    mockSync.mockResolvedValueOnce(overviewWith([pendingRecord], false));

    render(<HealthActivitiesRoute />);

    await waitFor(() =>
      expect(screen.getByText('healthConnect.activities.loadError')).toBeTruthy()
    );
    fireEvent.click(screen.getByText('retry'));
    await waitFor(() => expect(screen.getByTestId('health-activity-pending-r1')).toBeTruthy());
  });

  it('saves the ask setting and reloads when it changes', async () => {
    render(<HealthActivitiesRoute />);
    await waitFor(() => expect(screen.getByTestId('health-activity-pending-r1')).toBeTruthy());

    fireEvent.click(screen.getByText('healthConnect.activities.ask'));

    await waitFor(() =>
      expect(SettingsService.set).toHaveBeenCalledWith(
        SETTINGS.healthActivitiesAskBeforeAdding,
        false
      )
    );
    await waitFor(() => expect(mockSync.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  it('does not load while the workout area is locked', () => {
    mockLocked = true;

    render(<HealthActivitiesRoute />);

    expect(screen.queryByTestId('health-activities-screen')).toBeNull();
    expect(mockSync).not.toHaveBeenCalled();
  });
});
