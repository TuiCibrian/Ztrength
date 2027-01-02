import { render, screen } from '@testing-library/react';

import { InlineExerciseCard } from '../InlineExerciseCard';
import { buildSessionBlocks } from '../sessionModel';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => (key === 'workoutSession.kg' ? 'kg' : key),
  }),
  initReactI18next: { type: '3rdParty', init: () => undefined },
}));
jest.mock('lucide-react-native', () => {
  const icon = () => null;

  return new Proxy(
    { __esModule: true },
    { get: (target, name) => (name in target ? target[name as keyof typeof target] : icon) }
  );
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('@/hooks/useDurationLabel', () => ({ useDurationLabel: () => (n: number) => `${n}s` }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number) => String(value),
  }),
}));
jest.mock('@/components/workout/session/ExerciseHeader', () => ({
  ExerciseThumbnail: () => null,
}));
jest.mock('@/components/theme/NumericTextField', () => ({
  NumericTextField: ({
    testID,
    value,
    onChangeText,
    editable,
    placeholder,
    accessibilityLabel,
  }: {
    testID?: string;
    value?: string;
    onChangeText?: (text: string) => void;
    editable?: boolean;
    placeholder?: string;
    accessibilityLabel?: string;
  }) => (
    <input
      data-testid={testID}
      aria-label={accessibilityLabel}
      data-placeholder={placeholder ?? ''}
      value={value ?? ''}
      readOnly={editable === false}
      onChange={(event) => onChangeText?.(event.target.value)}
    />
  ),
}));

const baseSet = {
  logExerciseId: 'le-plank',
  exerciseId: 'ex-plank',
  setType: 'normal',
  weight: 0,
  repsInReserve: 0,
  partials: 0,
  restTimeAfter: 60,
  adjustment: null,
  trackingType: 'duration',
  equipmentType: 'bodyweight',
};

const block = buildSessionBlocks([
  {
    ...baseSet,
    id: 'legacy',
    setOrder: 1,
    completionStatus: 'performed',
    reps: 60,
  },
  {
    ...baseSet,
    id: 'planned',
    setOrder: 2,
    completionStatus: 'planned',
    reps: 14,
  },
] as never)[0];

const valuesFor = (setId: string) =>
  setId === 'legacy'
    ? ({ weight: '0', reps: '60' } as never)
    : ({ weight: '0', reps: '14', duration: '' } as never);

describe('InlineExerciseCard typed planned set next to a legacy performed set', () => {
  it('shows the exercise type header and empty time while keeping the old set as v8', () => {
    render(
      <InlineExerciseCard
        block={block}
        exercise={{ id: 'ex-plank', name: 'Plank', trackingType: 'duration' } as never}
        state="holding"
        units="metric"
        previousColumn="any"
        drafts={{}}
        valuesFor={valuesFor}
        notes={[]}
        restSeconds={60}
        busy={false}
        onWhy={jest.fn()}
        onRevert={jest.fn()}
        onMenu={jest.fn()}
        onReorder={jest.fn()}
        onNotes={jest.fn()}
        onEdit={jest.fn()}
        onComplete={jest.fn()}
        onSetType={jest.fn()}
        onAddSet={jest.fn()}
      />
    );

    expect(screen.getByText('WORKOUTSESSION.TIME')).toBeTruthy();
    expect(screen.queryByText('TRAININGFLOW.COLUMNS.REPS')).toBeNull();
    expect(screen.queryByText('KG')).toBeNull();

    expect((screen.getByTestId('set-planned-duration') as HTMLInputElement).value).toBe('');
    expect(screen.getByTestId('set-planned-duration').getAttribute('data-placeholder')).toBe(
      '0:00'
    );
    expect(screen.queryByTestId('set-planned-weight')).toBeNull();
    expect(screen.queryByTestId('set-planned-reps')).toBeNull();

    expect(screen.getByText('0 kg × 60')).toBeTruthy();
    expect(screen.queryByTestId('set-legacy-duration')).toBeNull();
  });

  it('shows the start adjustment sentence from the first render, before the warm-up is ticked', () => {
    const startAdjustment = JSON.stringify({
      cause: 'repeat',
      field: 'weight',
      from: 80,
      to: 90,
      plan: { weightKg: 80, reps: 10 },
      last: { weightKg: 90, reps: 10, averageRepsInReserve: 2 },
      now: { weightKg: 90, reps: 10 },
    });
    const warmupBlock = buildSessionBlocks([
      {
        ...baseSet,
        id: 'warmup',
        setOrder: 1,
        setType: 'warmup',
        completionStatus: 'planned',
        weight: 40,
        reps: 10,
        trackingType: 'weight_reps',
      },
      {
        ...baseSet,
        id: 'work',
        setOrder: 2,
        setType: 'normal',
        completionStatus: 'planned',
        weight: 90,
        reps: 10,
        adjustmentJson: startAdjustment,
        trackingType: 'weight_reps',
      },
    ] as never)[0];

    render(
      <InlineExerciseCard
        block={warmupBlock}
        exercise={{ id: 'ex-bench', name: 'Bench Press', trackingType: 'weight_reps' } as never}
        state="holding"
        units="metric"
        previousColumn="any"
        drafts={{}}
        valuesFor={() => ({ weight: '90', reps: '10' }) as never}
        notes={[]}
        restSeconds={60}
        busy={false}
        onWhy={jest.fn()}
        onRevert={jest.fn()}
        onMenu={jest.fn()}
        onReorder={jest.fn()}
        onNotes={jest.fn()}
        onEdit={jest.fn()}
        onComplete={jest.fn()}
        onSetType={jest.fn()}
        onAddSet={jest.fn()}
      />
    );

    expect(screen.getByTestId('set-adjustment-notice').textContent).toBe(
      'workoutSession.adjustment.startRepeatWeight'
    );
  });

  it('heads distance with the account unit and keeps the weight override separate', () => {
    const distanceBlock = buildSessionBlocks([
      {
        ...baseSet,
        id: 'planned',
        setOrder: 1,
        completionStatus: 'planned',
        weight: 0,
        reps: 0,
        trackingType: 'distance_duration',
        distanceM: undefined,
        durationS: undefined,
      },
    ] as never)[0];

    render(
      <InlineExerciseCard
        block={distanceBlock}
        exercise={{ id: 'ex-row', name: 'Rowing', trackingType: 'distance_duration' } as never}
        state="holding"
        units="imperial"
        distanceUnits="metric"
        previousColumn="any"
        drafts={{}}
        valuesFor={() => ({ weight: '', reps: '', distance: '', duration: '' }) as never}
        notes={[]}
        restSeconds={60}
        busy={false}
        onWhy={jest.fn()}
        onRevert={jest.fn()}
        onMenu={jest.fn()}
        onReorder={jest.fn()}
        onNotes={jest.fn()}
        onEdit={jest.fn()}
        onComplete={jest.fn()}
        onSetType={jest.fn()}
        onAddSet={jest.fn()}
      />
    );

    expect(screen.getByText('KM')).toBeTruthy();
    expect(screen.queryByText('MI')).toBeNull();
    expect(screen.queryByText('WORKOUTSESSION.DISTANCE')).toBeNull();
    const distance = screen.getByTestId('set-planned-distance') as HTMLInputElement;
    expect(distance.value).toBe('');
    expect(distance.getAttribute('data-placeholder')).toBe('0');
    expect(distance.getAttribute('aria-label')).toBe(
      'trainingFlow.setLabel, workoutSession.distance (km)'
    );
  });
});
