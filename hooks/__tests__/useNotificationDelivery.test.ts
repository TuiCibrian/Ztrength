/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import { Platform } from 'react-native';

import { SettingsService } from '@/database/services/SettingsService';
import { useNotificationDelivery } from '@/hooks/useNotificationDelivery';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import { NotificationService } from '@/services/NotificationService';

let mockNotifications = true;
let mockAppStateListener: ((state: string) => void) | null = null;

jest.mock('react-native', () => ({
  AppState: {
    addEventListener: jest.fn((_event: string, listener: (state: string) => void) => {
      mockAppStateListener = listener;
      return { remove: jest.fn() };
    }),
  },
  Platform: { OS: 'android' },
}));

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ notifications: mockNotifications }),
}));

jest.mock('@/services/NotificationService', () => ({
  NotificationService: {
    getDeliveryStatus: jest.fn(),
    requestPermissions: jest.fn(),
  },
}));

jest.mock('@/services/notificationRefresh', () => ({
  refreshAllNotifications: jest.fn(async () => undefined),
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { getNotifications: jest.fn() },
}));

const mockService = NotificationService as jest.Mocked<typeof NotificationService>;
const mockSettings = SettingsService as jest.Mocked<typeof SettingsService>;
const mockRefreshAll = refreshAllNotifications as jest.MockedFunction<
  typeof refreshAllNotifications
>;

describe('useNotificationDelivery', () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    Platform.OS = 'android';
    mockNotifications = true;
    mockAppStateListener = null;
    mockService.getDeliveryStatus.mockResolvedValue({ permission: 'granted', pending: 0 } as never);
    mockSettings.getNotifications.mockImplementation(async () => mockNotifications);
    mockService.requestPermissions.mockResolvedValue(true);
  });

  afterEach(() => {
    Platform.OS = originalOs;
  });

  it('is blocked when the app notifications switch is off', async () => {
    mockNotifications = false;
    const { result } = renderHook(() => useNotificationDelivery());

    await waitFor(() => expect(mockService.getDeliveryStatus).toHaveBeenCalledTimes(1));
    expect(mockSettings.getNotifications).toHaveBeenCalled();
    expect(result.current.appEnabled).toBe(false);
    expect(result.current.blocked).toBe(true);
  });

  it('unblocks when the app notifications switch is turned on', async () => {
    mockNotifications = false;
    const { result, rerender } = renderHook(() => useNotificationDelivery());
    await waitFor(() => expect(result.current.blocked).toBe(true));

    mockNotifications = true;
    rerender();

    await waitFor(() => expect(result.current.blocked).toBe(false));
    expect(result.current.appEnabled).toBe(true);
  });

  it('is blocked when the system permission is not granted, and unblocks once granted', async () => {
    mockService.getDeliveryStatus.mockResolvedValueOnce({
      permission: 'denied',
      pending: 0,
    } as never);
    const { result } = renderHook(() => useNotificationDelivery());

    await waitFor(() => expect(result.current.blocked).toBe(true));
    expect(result.current.permission).toBe('denied');

    mockService.getDeliveryStatus.mockResolvedValue({ permission: 'granted', pending: 0 } as never);
    act(() => {
      mockAppStateListener?.('active');
    });

    await waitFor(() => expect(result.current.blocked).toBe(false));
    expect(result.current.permission).toBe('granted');
  });

  it('is not blocked while everything works', async () => {
    const { result } = renderHook(() => useNotificationDelivery());

    await waitFor(() => expect(result.current.permission).toBe('granted'));
    expect(result.current.blocked).toBe(false);
  });

  it('shows nothing and checks nothing on the web', async () => {
    Platform.OS = 'web';
    mockNotifications = false;
    const { result } = renderHook(() => useNotificationDelivery());

    expect(result.current.blocked).toBe(false);
    expect(mockService.getDeliveryStatus).not.toHaveBeenCalled();
    await expect(result.current.requestPermission()).resolves.toBe(false);
  });

  it('asks for the system permission and refreshes other notifications when granted', async () => {
    mockService.getDeliveryStatus.mockResolvedValueOnce({
      permission: 'denied',
      pending: 0,
    } as never);
    const { result } = renderHook(() => useNotificationDelivery());
    await waitFor(() => expect(result.current.blocked).toBe(true));

    mockService.getDeliveryStatus.mockResolvedValue({ permission: 'granted', pending: 0 } as never);
    let granted = false;
    await act(async () => {
      granted = await result.current.requestPermission();
    });

    expect(granted).toBe(true);
    expect(mockService.requestPermissions).toHaveBeenCalledTimes(1);
    expect(mockRefreshAll).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(result.current.blocked).toBe(false));
  });

  it('stays blocked and refreshes nothing when permission is refused', async () => {
    mockService.getDeliveryStatus.mockResolvedValue({ permission: 'denied', pending: 0 } as never);
    mockService.requestPermissions.mockResolvedValue(false);
    const { result } = renderHook(() => useNotificationDelivery());
    await waitFor(() => expect(result.current.blocked).toBe(true));

    let granted = true;
    await act(async () => {
      granted = await result.current.requestPermission();
    });

    expect(granted).toBe(false);
    expect(mockRefreshAll).not.toHaveBeenCalled();
    expect(result.current.blocked).toBe(true);
  });
});
