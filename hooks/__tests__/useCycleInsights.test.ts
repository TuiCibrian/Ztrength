import { renderHook, waitFor } from '@testing-library/react';

import { WorkoutService } from '@/database/services/WorkoutService';
import { useCycleInsights } from '@/hooks/useCycleInsights';
import { useMenstrualCycle } from '@/hooks/useMenstrualCycle';
import { localDayClosedRangeForLastCalendarDays } from '@/utils/calendarDate';
import { computeInsights } from '@/utils/cycle/cycleInsights';

const mockFetchShownVolumes = jest.fn(async () => new Map());
jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getWorkoutHistory: jest.fn(async () => []) },
}));
jest.mock('@/database/repositories/TrainingStatsRepository', () => ({
  TrainingStatsRepository: {
    fetchShownVolumesForLogs: (...args: unknown[]) => mockFetchShownVolumes(...args),
  },
}));
jest.mock('@/database/repositories/TrainingWeekRepository', () => ({
  TrainingWeekRepository: { lighterWeekWindows: jest.fn(async () => []) },
}));
jest.mock('@/hooks/useMenstrualCycle', () => ({ useMenstrualCycle: jest.fn() }));
jest.mock('@/utils/cycle/cycleInsights', () => ({ computeInsights: jest.fn(() => []) }));
jest.mock('@/utils/calendarDate', () => ({
  ...jest.requireActual('@/utils/calendarDate'),
  localDayClosedRangeForLastCalendarDays: jest.fn(),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockFetchShownVolumes.mockResolvedValue(new Map());
});

it.each([
  ['spring', 2, 29, 23],
  ['fall', 9, 25, 25],
] as const)('queries all of the %s-transition date', async (_season, month, day, hours) => {
  const today = new Date(2026, month, day).getTime();
  const range = {
    startDate: today - (400 * 24 - 1) * 3_600_000,
    endDate: today + hours * 3_600_000 - 1,
  };
  jest.mocked(useMenstrualCycle).mockReturnValue({
    periods: [{}, {}, {}],
    history: [],
    dayLogs: [],
    moods: [],
    today,
    isActive: true,
  } as unknown as ReturnType<typeof useMenstrualCycle>);
  jest.mocked(localDayClosedRangeForLastCalendarDays).mockReturnValue(range);
  renderHook(() => useCycleInsights());
  await waitFor(() => expect(WorkoutService.getWorkoutHistory).toHaveBeenLastCalledWith(range));
  expect(localDayClosedRangeForLastCalendarDays).toHaveBeenLastCalledWith(new Date(today), 401);
});

it('passes shown workout volume to cycle insights instead of stored totalVolume', async () => {
  const today = new Date(2026, 5, 10).getTime();
  jest.mocked(useMenstrualCycle).mockReturnValue({
    periods: [{}, {}, {}],
    history: [],
    dayLogs: [],
    moods: [],
    today,
    isActive: true,
  } as unknown as ReturnType<typeof useMenstrualCycle>);
  jest.mocked(localDayClosedRangeForLastCalendarDays).mockReturnValue({
    startDate: today - 400 * 3_600_000,
    endDate: today,
  });
  jest.mocked(WorkoutService.getWorkoutHistory).mockResolvedValue([
    {
      id: 'w1',
      workoutName: 'Push Day',
      templateId: 'tpl-1',
      startedAt: today,
      totalVolume: 211.8,
    },
  ] as never);
  mockFetchShownVolumes.mockResolvedValue(new Map([['w1', 1395]]));

  renderHook(() => useCycleInsights());

  await waitFor(() => {
    const calls = jest.mocked(computeInsights).mock.calls;
    expect(calls.some(([input]) => (input.workouts?.length ?? 0) > 0)).toBe(true);
  });
  const call = jest
    .mocked(computeInsights)
    .mock.calls.find(([input]) => (input.workouts?.length ?? 0) > 0);
  expect(call?.[0].workouts?.[0]).toMatchObject({ id: 'w1', volume: 1395 });
  expect(mockFetchShownVolumes).toHaveBeenCalledTimes(1);
});
