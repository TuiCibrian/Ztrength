/**
 * @jest-environment jsdom
 */

import { renderHook, waitFor } from '@testing-library/react';

import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { useHasProteinGoal } from '@/hooks/useHasProteinGoal';

jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: { getCurrent: jest.fn() },
}));

const getCurrent = NutritionGoalService.getCurrent as jest.Mock;

describe('useHasProteinGoal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('does not query while hidden', () => {
    const { result } = renderHook(() => useHasProteinGoal(false));

    expect(result.current).toBe(false);
    expect(getCurrent).not.toHaveBeenCalled();
  });

  it('is true when the current goal has a protein target', async () => {
    getCurrent.mockResolvedValue({ protein: 150 });
    const { result } = renderHook(() => useHasProteinGoal(true));

    await waitFor(() => expect(result.current).toBe(true));
    expect(getCurrent).toHaveBeenCalledTimes(1);
  });

  it('is false without a goal, with a zero protein target, or when the lookup fails', async () => {
    getCurrent.mockResolvedValue(null);
    const noGoal = renderHook(() => useHasProteinGoal(true));
    await waitFor(() => expect(getCurrent).toHaveBeenCalledTimes(1));
    expect(noGoal.result.current).toBe(false);

    getCurrent.mockResolvedValue({ protein: 0 });
    const zeroGoal = renderHook(() => useHasProteinGoal(true));
    await waitFor(() => expect(getCurrent).toHaveBeenCalledTimes(2));
    expect(zeroGoal.result.current).toBe(false);

    getCurrent.mockRejectedValue(new Error('offline'));
    const failed = renderHook(() => useHasProteinGoal(true));
    await waitFor(() => expect(getCurrent).toHaveBeenCalledTimes(3));
    expect(failed.result.current).toBe(false);
  });
});
