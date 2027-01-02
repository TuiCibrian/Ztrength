import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { ExerciseUserSettingsSection } from '@/components/workout/ExerciseUserSettingsSection';
import { ExerciseUserSettingsService } from '@/database/services/ExerciseUserSettingsService';

const mockDictionary = {
  ...require('@/lang/locales/en-us/exercises.json'),
  ...require('@/lang/locales/en-us/common.json'),
  ...require('@/lang/locales/en-us/workoutSession.json'),
};

const mockT = (key: string, options?: Record<string, unknown>) => {
  const value = key
    .split('.')
    .reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], mockDictionary);
  if (typeof value !== 'string') {
    return key;
  }

  return value.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => String(options?.[name] ?? ''));
};

let mockSettings: { countBoth?: boolean } = {};

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: mockT }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number) => String(value),
    formatDecimal: (value: number) => String(value),
  }),
}));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({
    get: () => ({ countBoth: mockSettings.countBoth === true }),
    isLoading: false,
  }),
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/Button', () => ({ Button: () => null }));
jest.mock('@/components/theme/TextInput', () => ({ TextInput: () => null }));
jest.mock('@/components/theme/ToggleInput', () => ({
  ToggleInput: ({
    items,
  }: {
    items: {
      key: string;
      label: string;
      subtitle?: string;
      value: boolean;
      onValueChange: (value: boolean) => void;
    }[];
  }) => (
    <div>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          aria-label={item.label}
          data-subtitle={item.subtitle}
          data-value={String(item.value)}
          onClick={() => item.onValueChange(!item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('@/components/workout/WeightUnitOverridePicker', () => ({
  WeightUnitOverridePicker: () => null,
}));
jest.mock('@/components/workout/BodyweightRepCeilingPicker', () => ({
  BodyweightRepCeilingPicker: () => null,
}));
jest.mock('@/database/services/ExerciseUserSettingsService', () => ({
  ExerciseUserSettingsService: {
    setCountBoth: jest.fn(async () => undefined),
    setNote: jest.fn(async () => undefined),
    setRepCeiling: jest.fn(async () => undefined),
    setWeightUnit: jest.fn(async () => undefined),
  },
}));

describe('ExerciseUserSettingsSection count both', () => {
  beforeEach(() => {
    mockSettings = {};
    jest.clearAllMocks();
  });

  it('offers count both for dumbbell weight and reps exercises with the example', () => {
    render(
      <ExerciseUserSettingsSection
        exerciseId="ex-db"
        equipmentType="dumbbell"
        trackingType="weight_reps"
      />
    );

    const toggle = screen.getByLabelText('Count both dumbbells');
    expect(toggle.getAttribute('data-subtitle')).toBe('20 kg × 10 adds 400 kg');
    expect(toggle.getAttribute('data-value')).toBe('false');
  });

  it('offers count both for kettlebell weight and reps exercises', () => {
    render(
      <ExerciseUserSettingsSection
        exerciseId="ex-kb"
        equipmentType="kettlebell"
        trackingType="weight_reps"
      />
    );

    expect(screen.getByLabelText('Count both dumbbells')).toBeTruthy();
  });

  it.each([
    ['barbell', 'weight_reps'],
    ['dumbbell', 'bodyweight_weighted'],
    ['dumbbell', 'duration'],
    ['cable', 'weight_reps'],
  ])('hides count both for %s %s exercises', (equipmentType, trackingType) => {
    render(
      <ExerciseUserSettingsSection
        exerciseId="ex-other"
        equipmentType={equipmentType}
        trackingType={trackingType}
      />
    );

    expect(screen.queryByLabelText('Count both dumbbells')).toBeNull();
  });

  it('saves the choice per exercise', async () => {
    render(
      <ExerciseUserSettingsSection
        exerciseId="ex-db"
        equipmentType="dumbbell"
        trackingType="weight_reps"
      />
    );

    fireEvent.click(screen.getByLabelText('Count both dumbbells'));

    await waitFor(() =>
      expect(ExerciseUserSettingsService.setCountBoth).toHaveBeenCalledWith('ex-db', true)
    );
  });

  it('shows the saved state', () => {
    mockSettings = { countBoth: true };
    render(
      <ExerciseUserSettingsSection
        exerciseId="ex-db"
        equipmentType="dumbbell"
        trackingType="weight_reps"
      />
    );

    expect(screen.getByLabelText('Count both dumbbells').getAttribute('data-value')).toBe('true');
  });
});
