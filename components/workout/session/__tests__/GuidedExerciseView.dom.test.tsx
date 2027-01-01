import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { GuidedExerciseView } from '../GuidedExerciseView';
import { buildSessionBlocks } from '../sessionModel';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: '3rdParty', init: () => undefined },
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));
jest.mock('lucide-react-native', () => {
  const icon = () => null;

  return new Proxy(
    { __esModule: true },
    { get: (target, name) => (name in target ? target[name as keyof typeof target] : icon) }
  );
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('@/hooks/useExerciseImageSource', () => ({ useExerciseImageSource: () => undefined }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number) => String(value),
  }),
}));
jest.mock('@/components/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/skin/SkinSurface', () => ({
  SkinSurface: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/Button', () => ({ Button: () => null }));
jest.mock('@/components/theme/IconButton', () => ({ IconButton: () => null }));
jest.mock('@/components/theme/ListAddButton', () => ({ ListAddButton: () => null }));
jest.mock('@/components/theme/ListRow', () => ({ ListRow: () => null }));
jest.mock('@/components/theme/TextButton', () => ({ TextButton: () => null }));
jest.mock('@/components/theme/NumericTextField', () => ({
  NumericTextField: ({
    testID,
    value,
    accessibilityLabel,
  }: {
    testID?: string;
    value?: string;
    accessibilityLabel?: string;
  }) => <input data-testid={testID} aria-label={accessibilityLabel} value={value ?? ''} readOnly />,
}));
jest.mock('@/components/workout/session/ExerciseHeader', () => ({
  ExerciseActionChips: () => null,
  useExerciseCategory: () => null,
}));
jest.mock('@/components/workout/session/ExerciseNotes', () => ({ ExerciseNotes: () => null }));
jest.mock('@/components/workout/session/GuidanceSummary', () => ({
  GuidanceSummary: () => null,
}));
jest.mock('@/components/workout/session/RirQuickPick', () => ({ RirQuickPick: () => null }));

const block = buildSessionBlocks([
  {
    id: 's1',
    logExerciseId: 'le-row',
    exerciseId: 'ex-row',
    setOrder: 1,
    setType: 'normal',
    completionStatus: 'planned',
    weight: 0,
    reps: 0,
    repsInReserve: 0,
    partials: 0,
    restTimeAfter: 60,
    adjustment: null,
    trackingType: 'distance_duration',
    equipmentType: 'machine',
  },
] as never)[0];

function renderGuided(distanceUnits: 'metric' | 'imperial') {
  render(
    <GuidedExerciseView
      block={block}
      exercise={{ id: 'ex-row', name: 'Rowing', trackingType: 'distance_duration' } as never}
      row={block.rows[0]}
      values={{ weight: '', reps: '', duration: '', distance: '', rir: '' } as never}
      state="holding"
      units="imperial"
      distanceUnits={distanceUnits}
      previousColumn="any"
      weightStep={2.5}
      exerciseIndex={0}
      exerciseCount={1}
      notes={[]}
      warmup={null}
      busy={false}
      onWhy={jest.fn()}
      onRevert={jest.fn()}
      onAction={jest.fn()}
      onEdit={jest.fn()}
      onDetails={jest.fn()}
      onSetType={jest.fn()}
      onAddSet={jest.fn()}
    />
  );
}

describe('GuidedExerciseView distance field', () => {
  it.each([
    ['metric', 'workoutSession.distance (km)'],
    ['imperial', 'workoutSession.distance (mi)'],
  ] as const)('names the distance field with its account unit in %s', (distanceUnits, label) => {
    renderGuided(distanceUnits);

    expect(screen.getByTestId('set-s1-distance').getAttribute('aria-label')).toBe(label);
    expect(screen.getByTestId('set-s1-duration').getAttribute('aria-label')).toBe(
      'workoutSession.time'
    );
  });
});
