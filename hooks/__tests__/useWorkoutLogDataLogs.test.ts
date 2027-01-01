import { renderHook, waitFor } from '@testing-library/react';

import { WorkoutService } from '@/database/services/WorkoutService';
import type { DataLogFilterState } from '@/utils/dataLogFilters';

import { useWorkoutLogDataLogs } from '../useWorkoutLogDataLogs';

const mockFetchShownVolumes = jest.fn();
jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getWorkoutHistory: jest.fn() },
}));
jest.mock('@/database/repositories/TrainingStatsRepository', () => ({
  TrainingStatsRepository: {
    fetchShownVolumesForLogs: (...args: unknown[]) => mockFetchShownVolumes(...args),
  },
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/utils/handleError', () => ({
  handleError: jest.fn(),
}));
jest.mock('@/utils/formatDateLabels', () => ({
  formatRelativeDay: () => 'today',
}));

let mockTheme: unknown;
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => mockTheme,
}));

const makeTheme = (name: string) => ({
  colors: { accent: { primary: `accent-${name}`, primary10: `accent-${name}-10` } },
});

const DAY_AT = new Date(2026, 5, 10).getTime();

const log = (id: string, workoutName: string | null, totalVolume = 1200) =>
  ({
    id,
    workoutName,
    startedAt: DAY_AT,
    completedAt: DAY_AT + 3_600_000,
    totalVolume,
  }) as never;

const service = WorkoutService.getWorkoutHistory as jest.Mock;

beforeEach(() => {
  service.mockReset();
  mockFetchShownVolumes
    .mockReset()
    .mockImplementation(
      async (logs: { id: string }[]) => new Map(logs.map((entry) => [entry.id, 1200]))
    );
  mockTheme = makeTheme('red');
});

describe('useWorkoutLogDataLogs', () => {
  it('shows each loaded workout with its name and an unknown-name fallback', async () => {
    service.mockResolvedValue([log('w1', 'Push Day'), log('w2', null)]);

    const { result } = renderHook(() => useWorkoutLogDataLogs());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const items = result.current.dayGroups.flatMap((group) => group.items);
    expect(items.map((item) => item.name)).toEqual([
      'Push Day',
      'workoutLog.manageWorkoutLogData.unknownWorkout',
    ]);
    expect(items[0]).toMatchObject({
      id: 'w1',
      isCompleted: true,
      totalVolume: 1200,
      iconColor: 'accent-red',
      iconBgColor: 'accent-red-10',
    });
  });

  it('shows 1395 kg for 90x10 and 82.5x6 from one batched shown-volume lookup, not stored 211.8', async () => {
    service.mockResolvedValue([log('w1', 'Push Day', 211.8), log('w2', 'Pull Day', 280)]);
    mockFetchShownVolumes.mockResolvedValue(
      new Map([
        ['w1', 1395],
        ['w2', 90 * 8 + 60 * 10],
      ])
    );

    const { result } = renderHook(() => useWorkoutLogDataLogs());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const items = result.current.dayGroups.flatMap((group) => group.items);
    expect(items.map((item) => [item.id, item.totalVolume])).toEqual([
      ['w1', 1395],
      ['w2', 90 * 8 + 60 * 10],
    ]);
    expect(mockFetchShownVolumes).toHaveBeenCalledTimes(1);
    expect(mockFetchShownVolumes.mock.calls[0][0].map((entry: { id: string }) => entry.id)).toEqual(
      ['w1', 'w2']
    );
  });

  it('passes the type selection and a date range to the service', async () => {
    service.mockResolvedValue([]);
    const filters: DataLogFilterState = {
      variant: 'workoutLog',
      selected: { types: ['cardio'], range: ['7d'] },
    };

    const { result } = renderHook(() => useWorkoutLogDataLogs({ filters }));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(service).toHaveBeenCalledWith(
      expect.objectContaining({ startDate: expect.any(Number), endDate: expect.any(Number) }),
      expect.any(Number),
      0,
      { types: ['cardio'], searchTerm: '' }
    );
  });

  it('recolours the loaded rows for a new theme without reading the service again', async () => {
    service.mockResolvedValue([log('w1', 'Push Day')]);

    const { result, rerender } = renderHook(() => useWorkoutLogDataLogs());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    service.mockClear();

    mockTheme = makeTheme('blue');
    rerender();

    const [item] = result.current.dayGroups.flatMap((group) => group.items);
    expect(item.iconColor).toBe('accent-blue');
    expect(service).not.toHaveBeenCalled();
  });
});
