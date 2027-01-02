/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { FastingService } from '@/database/services/FastingService';
import { useActiveFast } from '@/hooks/useActiveFast';
import { handleError } from '@/utils/handleError';

let mockListener: (() => void) | null = null;

jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]),
}));
jest.mock('@/database/services/FastingService', () => ({
  FastingService: { getActive: jest.fn() },
}));
jest.mock('@/utils/fasting/events', () => ({
  subscribeFastingChanged: (listener: () => void) => {
    mockListener = listener;
    return () => {
      if (mockListener === listener) {
        mockListener = null;
      }
    };
  },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const mockGetActive = FastingService.getActive as jest.Mock;
const mockHandleError = handleError as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockListener = null;
  mockGetActive.mockResolvedValue({ id: 'f1' });
});

describe('useActiveFast', () => {
  it('loads the open fast and reloads when fasting changes', async () => {
    const { result } = renderHook(() => useActiveFast());
    await waitFor(() => expect(result.current.fast).toEqual({ id: 'f1' }));
    expect(result.current.isLoading).toBe(false);

    mockGetActive.mockResolvedValue(null);
    await act(async () => {
      mockListener?.();
    });
    await waitFor(() => expect(result.current.fast).toBeNull());
    expect(mockGetActive).toHaveBeenCalledTimes(2);
  });

  it('marks an error without throwing', async () => {
    mockGetActive.mockRejectedValue(new Error('broken'));
    const { result } = renderHook(() => useActiveFast());
    await waitFor(() => expect(result.current.hasError).toBe(true));
    expect(result.current.fast).toBeNull();
    expect(mockHandleError).toHaveBeenCalled();
  });

  it('stays empty while hidden', async () => {
    const { result } = renderHook(() => useActiveFast({ visible: false }));
    expect(result.current.fast).toBeNull();
    expect(result.current.isLoading).toBe(false);
    expect(mockGetActive).not.toHaveBeenCalled();
  });
});
