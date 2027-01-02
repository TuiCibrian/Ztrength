/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import { Subject } from 'rxjs';

import { database } from '@/database/database-instance';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { RestDayService } from '@/database/services/RestDayService';
import { useConsistencyGoalHistory } from '@/hooks/useConsistencyGoals';
import { useRestDays } from '@/hooks/useRestDays';
import { getTimezoneAt } from '@/utils/timezone';

jest.mock('@/database/database-instance', () => ({
  database: { withChangesForTables: jest.fn() },
}));
jest.mock('@/database/services/ExerciseGoalService', () => ({
  ExerciseGoalService: { getConsistencyGoals: jest.fn() },
}));
jest.mock('@/database/services/RestDayService', () => ({
  RestDayService: { list: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const getConsistencyGoals = jest.mocked(ExerciseGoalService.getConsistencyGoals);
const listRestDays = jest.mocked(RestDayService.list);

function mockChanges() {
  const changes = new Subject<void>();
  jest.mocked(database.withChangesForTables).mockReturnValue({
    subscribe: (observer: () => void) => {
      const subscription = changes.subscribe(observer);
      return {
        unsubscribe: () => subscription.unsubscribe(),
      };
    },
  } as never);
  return changes;
}

beforeEach(() => {
  jest.clearAllMocks();
});

it('loads every consistency goal period including superseded ones and watches goal changes', async () => {
  const changes = mockChanges();
  const goals = [
    { targetSessionsPerWeek: 3, createdAt: 100, effectiveUntil: 200 },
    { targetSessionsPerWeek: 5, createdAt: 200, effectiveUntil: null },
  ];
  getConsistencyGoals.mockResolvedValueOnce(goals).mockResolvedValueOnce([goals[1]]);
  const { result } = renderHook(() => useConsistencyGoalHistory());

  expect(result.current.isLoading).toBe(true);
  await waitFor(() => expect(result.current.data).toEqual(goals));
  expect(database.withChangesForTables).toHaveBeenCalledWith(['exercise_goals']);

  act(() => changes.next());
  await waitFor(() => expect(result.current.data).toEqual([goals[1]]));
});

it('loads live rest days as local day starts and watches rest day changes', async () => {
  const changes = mockChanges();
  const date = new Date(2026, 11, 20).getTime();
  const timezone = getTimezoneAt(date);
  listRestDays.mockResolvedValueOnce([{ date, timezone }]).mockResolvedValueOnce([]);
  const { result } = renderHook(() => useRestDays());

  await waitFor(() => expect(result.current.data).toEqual([date]));
  expect(database.withChangesForTables).toHaveBeenCalledWith(['rest_days']);

  act(() => changes.next());
  await waitFor(() => expect(result.current.data).toEqual([]));
});

it('reads nothing while disabled', async () => {
  const { result } = renderHook(() => useRestDays(false));
  await act(async () => undefined);

  expect(result.current.data).toEqual([]);
  expect(result.current.isLoading).toBe(false);
  expect(result.current.failed).toBe(false);
  expect(listRestDays).not.toHaveBeenCalled();
});
