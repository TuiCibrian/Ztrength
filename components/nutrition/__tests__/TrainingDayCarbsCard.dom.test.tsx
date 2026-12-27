import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BehaviorSubject } from 'rxjs';

import { TrainingDayCarbsCard } from '@/components/nutrition/TrainingDayCarbsCard';
import { SettingsService } from '@/database/services/SettingsService';
import { planTrainingDayCarbs as mockPlan } from '@/utils/trainingDayCarbs';

const mockDays = new BehaviorSubject<number[]>([]);

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: object) => (values ? `${key} ${JSON.stringify(values)}` : key),
  }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (kcal: number) => `${kcal} kcal` }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: String }),
}));
jest.mock('@/utils/workout', () => ({
  getWeekdayLabels: () => ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    observe: () => mockDays,
    set: jest.fn(async (_setting: unknown, days: number[]) => mockDays.next(days)),
  },
}));
jest.mock('@/database/services/NutritionTargetService', () => ({
  NutritionTargetService: {
    trainingDayPlan: jest.fn(async (base, days) => mockPlan(base, days, 1500)),
  },
}));

describe('TrainingDayCarbsCard', () => {
  beforeEach(() => mockDays.next([]));

  it('saves a tapped day and shows both targets', async () => {
    render(<TrainingDayCarbsCard totalCalories={2200} carbs={250} />);
    expect(screen.queryByText('goalsManagement.trainingDays.training')).toBeNull();

    fireEvent.click(screen.getByText('Mo'));

    expect(SettingsService.set).toHaveBeenCalledWith(expect.anything(), [0]);
    await waitFor(() =>
      expect(screen.getByText('goalsManagement.trainingDays.training')).toBeTruthy()
    );
    expect(screen.getByText(/"calories":"2488 kcal","carbs":"322"/)).toBeTruthy();
    expect(screen.getByText('goalsManagement.trainingDays.rest')).toBeTruthy();
  });

  it('says so when the chosen days leave no room', async () => {
    render(<TrainingDayCarbsCard totalCalories={2200} carbs={250} />);

    await act(async () => mockDays.next([0, 1, 2, 3, 4, 5, 6]));

    await waitFor(() =>
      expect(screen.getByText('goalsManagement.trainingDays.unchanged')).toBeTruthy()
    );
  });
});
