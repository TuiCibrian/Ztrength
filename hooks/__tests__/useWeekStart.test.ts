import { renderHook } from '@testing-library/react';

import { useWeekStart } from '@/hooks/useWeekStart';

let mockSettings: { weekStart: 0 | 1 | 2 | 3 | 4 | 5 | 6 | null; language: string } = {
  weekStart: null,
  language: 'en-US',
};

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => mockSettings,
}));

describe('useWeekStart', () => {
  it('uses the saved week start when one is chosen', () => {
    mockSettings = { weekStart: 6, language: 'es-ES' };
    expect(renderHook(() => useWeekStart()).result.current).toBe(6);
  });

  it('falls back to the language default when none is saved', () => {
    mockSettings = { weekStart: null, language: 'en-US' };
    expect(renderHook(() => useWeekStart()).result.current).toBe(0);

    mockSettings = { weekStart: null, language: 'es-ES' };
    expect(renderHook(() => useWeekStart()).result.current).toBe(1);
  });
});
