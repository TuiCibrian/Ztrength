/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { WaterContainerService } from '@/database/services/WaterContainerService';
import { WaterService } from '@/database/services/WaterService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { useWaterDayData } from '@/hooks/useWaterDayData';
import { useWaterWeekTotals } from '@/hooks/useWaterWeekTotals';
import { drainWaterWidgetQueue } from '@/widgets/waterWidgetQueue';

const mockFiles = new Map<string, string>();
const mockLogs = new Map<string, Record<string, unknown>>();
const mockListeners = new Set<{ tables: string[]; listener: () => void }>();

jest.mock('expo-file-system', () => {
  class File {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = parts
        .map((part) => (typeof part === 'string' ? part : (part as { uri: string }).uri))
        .join('/');
    }
    get name() {
      return this.uri.split('/').pop() ?? '';
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    async text() {
      const value = mockFiles.get(this.uri);
      if (value === undefined) {
        throw new Error('missing file');
      }
      return value;
    }
    delete() {
      mockFiles.delete(this.uri);
    }
  }
  class Directory {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = parts
        .map((part) => (typeof part === 'string' ? part : (part as { uri: string }).uri))
        .join('/');
    }
    get exists() {
      for (const key of mockFiles.keys()) {
        if (key.startsWith(`${this.uri}/`)) {
          return true;
        }
      }
      return false;
    }
    list() {
      return [...mockFiles.keys()]
        .filter(
          (key) => key.startsWith(`${this.uri}/`) && !key.slice(this.uri.length + 1).includes('/')
        )
        .map((key) => new File(key));
    }
    delete() {
      for (const key of [...mockFiles.keys()]) {
        if (key.startsWith(`${this.uri}/`)) {
          mockFiles.delete(key);
        }
      }
    }
  }
  return { Directory, File };
});

jest.mock('@/database/database-instance', () => ({
  database: {
    withChangesForTables: (tables: string[]) => ({
      subscribe: (listener: () => void) => {
        const entry = { tables, listener };
        mockListeners.add(entry);
        return {
          unsubscribe: () => {
            mockListeners.delete(entry);
          },
        };
      },
    }),
    write: async (work: () => Promise<unknown>) => work(),
    get: () => ({
      find: async (id: string) => {
        const existing = mockLogs.get(id);
        if (!existing) {
          throw new Error('not found');
        }
        return existing;
      },
      create: async (build: (record: Record<string, unknown>) => void) => {
        const record: Record<string, unknown> = { _raw: {} };
        build(record);
        const raw = record._raw as { id: string };
        mockLogs.set(raw.id, record);
        for (const entry of [...mockListeners]) {
          if (entry.tables.includes('water_logs')) {
            entry.listener();
          }
        }
        return record;
      },
    }),
  },
}));

jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]),
}));

jest.mock('@/database/services/WaterContainerService', () => ({
  WaterContainerService: { getById: jest.fn(), list: jest.fn() },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn() },
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getLatestWeightKg: jest.fn() },
}));
jest.mock('@/database/services/WaterService', () => ({
  WaterService: { getLogsForDay: jest.fn(), getTotalForDayMl: jest.fn() },
}));
jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getWorkoutHistory: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const root = 'file:///widgets';
const tapsDirectory = `${root}/water-taps`;
const date = new Date(2026, 5, 10, 12, 0, 0);

beforeEach(() => {
  jest.clearAllMocks();
  mockFiles.clear();
  mockLogs.clear();
  mockListeners.clear();
  (WaterContainerService.getById as jest.Mock).mockResolvedValue({
    id: 'builtin-glass',
    builtinKey: 'glass',
    name: null,
    drawing: 'glass',
    amountMl: 250,
    order: 0,
  });
  (WaterContainerService.list as jest.Mock).mockResolvedValue([]);
  (SettingsService.get as jest.Mock).mockImplementation(async (definition: { type: string }) => {
    if (definition.type === SETTINGS.waterGoalAutomatic.type) {
      return true;
    }
    if (definition.type === SETTINGS.waterWorkoutBonus.type) {
      return false;
    }
    if (definition.type === SETTINGS.waterManualGoalMl.type) {
      return null;
    }
    return null;
  });
  (UserMetricService.getLatestWeightKg as jest.Mock).mockResolvedValue(82.4);
  (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue([]);
  (WaterService.getLogsForDay as jest.Mock).mockImplementation(async () =>
    [...mockLogs.entries()].map(([id, record]) => ({ id, ...record }))
  );
  (WaterService.getTotalForDayMl as jest.Mock).mockImplementation(async () =>
    [...mockLogs.values()].reduce((sum, log) => sum + (log.amountMl as number), 0)
  );
});

it('refreshes a focused water day, card and week totals after a widget tap is drained', async () => {
  const day = renderHook(() => useWaterDayData(date));
  const week = renderHook(() => useWaterWeekTotals(date));

  await waitFor(() => expect(day.result.current.data?.summary.drunkMl).toBe(0));
  await waitFor(() => expect(week.result.current.isLoading).toBe(false));
  expect(week.result.current.totals).toEqual([0, 0, 0, 0, 0, 0, 0]);
  expect(mockListeners.size).toBe(2);

  mockFiles.set(
    `${tapsDirectory}/tap.json`,
    JSON.stringify({ id: 'tap-1', loggedAt: date.getTime() })
  );
  await act(async () => {
    await expect(drainWaterWidgetQueue(root)).resolves.toBe(1);
  });

  await waitFor(() => expect(day.result.current.data?.summary.drunkMl).toBe(250));
  await waitFor(() => expect(week.result.current.totals[0]).toBe(250));
  expect(day.result.current.data?.logs).toHaveLength(1);
  expect((day.result.current.data?.logs[0] as { id?: string }).id).toBe('water-widget-tap-1');

  day.unmount();
  week.unmount();
  expect(mockListeners.size).toBe(0);
});
