import { renderHook, waitFor } from '@testing-library/react';

import { WaterService } from '@/database/services/WaterService';
import { getTimezoneAt } from '@/utils/timezone';

import { useWaterLogDataLogs } from '../useWaterLogDataLogs';

jest.mock('@/database/services/WaterService', () => ({
  WaterService: { getPaginated: jest.fn() },
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));
jest.mock('@/utils/formatDateLabels', () => ({
  formatRelativeDay: () => 'today',
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric' }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: {
      status: { info: 'info', info10: 'info-10' },
      accent: { primary: 'accent', primary10: 'accent-10' },
    },
  }),
}));

const DAY = new Date(2026, 5, 10, 10, 0).getTime();
const getPaginated = WaterService.getPaginated as jest.Mock;

const log = (
  id: string,
  amountMl: number,
  containerName: string | null,
  containerDrawing: string | null
) => ({
  id,
  amountMl,
  loggedAt: DAY,
  timezone: getTimezoneAt(DAY),
  containerName,
  containerDrawing,
  createdAt: DAY,
  updatedAt: DAY,
});

beforeEach(() => {
  getPaginated.mockReset();
});

describe('useWaterLogDataLogs', () => {
  it('shows the copied container name, its translated built-in name or the other amount', async () => {
    getPaginated.mockResolvedValue([
      log('w1', 300, 'Mine', 'bottle'),
      log('w2', 250, null, 'glass'),
      log('w3', 500, null, null),
    ]);

    const { result } = renderHook(() => useWaterLogDataLogs());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const items = result.current.dayGroups.flatMap((group) => group.items);
    expect(items.map(({ name }) => name)).toEqual([
      'Mine',
      'nutrition.water.containerNames.glass',
      'nutrition.water.otherAmount',
    ]);
    expect(items[0]).toMatchObject({
      volumeLabel: '300 ml',
      icon: 'water-drop',
      iconColor: 'info',
      iconBgColor: 'info-10',
    });
  });
});
