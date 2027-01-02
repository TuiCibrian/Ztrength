import { renderHook, waitFor } from '@testing-library/react';

import { CustomActivityService } from '@/database/services/CustomActivityService';

import { useCustomActivityDataLogs } from '../useCustomActivityDataLogs';

jest.mock('@/database/services/CustomActivityService', () => ({
  CustomActivityService: { getPaginated: jest.fn() },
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
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: {
      accent: { primary: 'accent', primary10: 'accent-10' },
    },
  }),
}));

const DAY = new Date(2026, 5, 10, 10, 0).getTime();
const getPaginated = CustomActivityService.getPaginated as jest.Mock;

beforeEach(() => {
  getPaginated.mockReset();
});

describe('useCustomActivityDataLogs', () => {
  it('shows each custom activity with its drawing icon and intensity', async () => {
    getPaginated.mockResolvedValue([
      {
        id: 'a1',
        name: 'Padel',
        drawing: 'padel',
        intensity: 'hard',
        createdAt: DAY,
        updatedAt: DAY,
      },
      {
        id: 'a2',
        name: 'Unknown',
        drawing: 'other' as string,
        intensity: 'easy',
        createdAt: DAY,
        updatedAt: DAY,
      },
    ]);

    const { result } = renderHook(() => useCustomActivityDataLogs());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const items = result.current.dayGroups.flatMap((group) => group.items);
    expect(items.map(({ name, icon, intensity }) => [name, icon, intensity])).toEqual([
      ['Padel', 'sports-tennis', 'hard'],
      ['Unknown', 'directions-run', 'easy'],
    ]);
    expect(items[0]).toMatchObject({
      iconColor: 'accent',
      iconBgColor: 'accent-10',
      drawing: 'padel',
    });
  });
});
