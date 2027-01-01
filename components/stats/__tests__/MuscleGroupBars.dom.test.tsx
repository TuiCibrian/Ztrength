import { fireEvent, render, screen } from '@testing-library/react';

import { MuscleGroupBars } from '@/components/stats/MuscleGroupBars';
import { THEMES } from '@/theme';
import type { MuscleGroupKey, MuscleGroupPeriodStats } from '@/utils/trainingStats/muscles';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
    t: (key: string, options?: Record<string, unknown>) => {
      if (key === 'muscleSets.weekly.total') {
        return `${String(options?.value)} sets total`;
      }

      if (key === 'muscleSets.bars.a11y') {
        return `${String(options?.muscle)}: ${String(options?.value)} sets per week`;
      }

      return key;
    },
  }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value) }),
}));

const shown: MuscleGroupPeriodStats['shown'] = {
  chest: { value: 12, level: 'green' },
  back: { value: 14, level: 'green' },
  shoulders: { value: 9, level: 'yellow' },
  legs: { value: 11, level: 'green' },
  arms: { value: 8, level: 'yellow' },
  abs: { value: 3, level: 'blue' },
};

const stats: MuscleGroupPeriodStats = {
  period: '30d',
  weeks: 30 / 7,
  sets: Object.fromEntries(
    Object.entries(shown).map(([group, entry]) => [group, entry.value])
  ) as Record<MuscleGroupKey, number>,
  weeklyAverage: Object.fromEntries(
    Object.entries(shown).map(([group, entry]) => [group, entry.value])
  ) as Record<MuscleGroupKey, number>,
  shown,
  totalSets: 57,
  totalWeeklyAverage: 57 / (30 / 7),
  totalShown: { value: 57, level: 'orange' },
};

describe('MuscleGroupBars', () => {
  it('shows the six groups sorted by weekly average with their numbers and levels', () => {
    const onSelectGroup = jest.fn();
    render(<MuscleGroupBars stats={stats} onSelectGroup={onSelectGroup} />);

    expect(screen.getByText('muscleSets.weekly.title')).toBeTruthy();
    expect(screen.getByText('57 sets total')).toBeTruthy();

    const buttons = screen.getAllByRole('button');
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
      'workout.muscleGroups.back: 14 sets per week',
      'workout.muscleGroups.chest: 12 sets per week',
      'workout.muscleGroups.legs: 11 sets per week',
      'workout.muscleGroups.shoulders: 9 sets per week',
      'workout.muscleGroups.arms: 8 sets per week',
      'workout.muscleGroups.abs: 3 sets per week',
    ]);

    const theme = THEMES['kinetic-depth'];
    const rgb = (hex: string) => {
      const value = hex.replace('#', '');
      return `rgb(${parseInt(value.slice(0, 2), 16)}, ${parseInt(value.slice(2, 4), 16)}, ${parseInt(value.slice(4, 6), 16)})`;
    };
    expect(screen.getByTestId('muscle-group-bar-shoulders').style.backgroundColor).toBe(
      rgb(theme.colors.muscleLevels.yellow)
    );
    expect(screen.getByTestId('muscle-group-bar-abs').style.backgroundColor).toBe(
      rgb(theme.colors.muscleLevels.blue)
    );
    expect(screen.getByTestId('muscle-group-bar-back').style.backgroundColor).toBe(
      rgb(theme.colors.muscleLevels.green)
    );
    expect(screen.getAllByTestId('muscle-group-target')).toHaveLength(6);
    expect(screen.getByTestId('muscle-group-bar-back').style.width).toBe('100%');
    expect(screen.getByTestId('muscle-group-bar-abs').style.width).toBe(`${(3 / 14) * 100}%`);
  });

  it('reports the pressed group', () => {
    const onSelectGroup = jest.fn();
    render(<MuscleGroupBars stats={stats} onSelectGroup={onSelectGroup} />);

    fireEvent.click(
      screen.getByRole('button', { name: 'workout.muscleGroups.chest: 12 sets per week' })
    );

    expect(onSelectGroup).toHaveBeenCalledWith('chest');
  });
});
