/**
 * @jest-environment jsdom
 */

import { renderHook, waitFor } from '@testing-library/react';

import { WorkoutService } from '@/database/services/WorkoutService';
import { useExerciseGoalProgress } from '@/hooks/useExerciseGoalProgress';

let mockWeekStartsOn = 0;

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn(() => ({})),
    eq: jest.fn(),
    take: jest.fn(),
  },
}));

jest.mock('@/database', () => ({
  database: {
    get: jest.fn(() => ({
      query: jest.fn(() => ({
        observe: jest.fn(() => ({
          subscribe: jest.fn(() => ({ unsubscribe: jest.fn() })),
        })),
      })),
    })),
  },
}));

jest.mock('@/database/services/ExerciseGoalService', () => ({
  ExerciseGoalService: {
    load1rmGoalInputs: jest.fn(),
    project1rmGoal: jest.fn(() => null),
    updateBaseline1rm: jest.fn(),
  },
}));

jest.mock('@/database/services/WorkoutAnalytics', () => ({
  WorkoutAnalytics: { getRecentFirstSetAverage1RM: jest.fn() },
}));

jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getWeeklyStrengthWorkoutCount: jest.fn() },
}));

jest.mock('@/hooks/useWeekStart', () => ({
  useWeekStart: () => mockWeekStartsOn,
}));

const mockCount = WorkoutService.getWeeklyStrengthWorkoutCount as jest.Mock;
const goal = { id: 'g1', goalType: 'consistency', baseline1rm: null } as never;

describe('useExerciseGoalProgress weekly sessions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockWeekStartsOn = 0;
    mockCount.mockResolvedValue(3);
  });

  it('counts the strength workouts of this week with the chosen week start', async () => {
    const { result } = renderHook(() => useExerciseGoalProgress(goal));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockCount).toHaveBeenCalledWith(expect.any(Date), 0);
    expect(result.current.sessionsThisWeek).toBe(3);
  });
});
