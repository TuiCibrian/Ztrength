import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';

import { RoutineExercisesSection } from '@/components/workout/routine/RoutineExercisesSection';
import {
  appendExercises,
  arrangeExercises,
  type RoutineExercise,
  withRows,
} from '@/utils/routineExercises';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'group' }));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
let mockAccountUnits: 'metric' | 'imperial' = 'metric';
const mockWeightUnits: Record<string, 'metric' | 'imperial'> = {};
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ defaultRestSeconds: 90, units: mockAccountUnits }),
}));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({
    unitsFor: (id: string | undefined) => mockWeightUnits[id ?? ''] ?? 'metric',
  }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ locale: 'es-ES', formatInteger: (n: number) => String(n) }),
}));
jest.mock('@/hooks/useDurationLabel', () => ({ useDurationLabel: () => (n: number) => `${n}s` }));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('@/hooks/useKeyedAsync', () => ({
  useKeyedAsync: () => ({ value: new Map(), previous: new Map(), isLoading: false }),
}));
jest.mock('@/database/queryByIds', () => ({ fetchByIds: jest.fn() }));
jest.mock('@/components/BottomPopUp', () => ({ BottomPopUp: () => null }));
jest.mock('@/components/modals/AddExercisesModal', () => ({
  AddExercisesModal: ({ addedExerciseIds }: { addedExerciseIds: string[] }) => (
    <div>picker {addedExerciseIds.join()}</div>
  ),
}));
jest.mock('@/components/modals/ReorderExercisesModal', () => ({
  ReorderExercisesModal: () => <div>reorder-modal</div>,
}));
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({
    items,
    onClose,
  }: {
    items: { testID?: string; title: string; onPress: () => void }[];
    onClose: () => void;
  }) => (
    <div>
      {items.map((item) => (
        <button
          key={item.title}
          data-testid={item.testID}
          onClick={() => {
            onClose();
            item.onPress();
          }}
        >
          {item.title}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('@/components/workout/ProgressionRuleEditor', () => ({
  ProgressionRuleSheet: () => null,
  progressionRuleSummary: () => 'rule',
}));
jest.mock('@/components/workout/session/RestDurationSheet', () => ({
  RestDurationSheet: () => null,
}));
jest.mock('@/components/workout/session/SetTypeSheet', () => ({
  SetTypeSheet: ({
    current,
    onSelect,
    onRemove,
    onClose,
  }: {
    current?: string;
    onSelect: (type: string) => void;
    onRemove?: () => void;
    onClose: () => void;
  }) => (
    <div>
      {['normal', 'warmup', 'drop_set', 'failure'].map((type) => (
        <button
          key={type}
          data-testid={`set-type-${type}`}
          data-selected={String(current === type)}
          onClick={() => {
            onClose();
            onSelect(type);
          }}
        >
          {type}
        </button>
      ))}
      {onRemove ? (
        <button
          data-testid="set-type-remove"
          onClick={() => {
            onClose();
            onRemove();
          }}
        >
          remove
        </button>
      ) : null}
    </div>
  ),
}));
jest.mock('@/components/workout/session/ExerciseHeader', () => ({
  ExerciseThumbnail: () => null,
}));

let latest: RoutineExercise[] = [];

beforeEach(() => {
  mockAccountUnits = 'metric';
  for (const key of Object.keys(mockWeightUnits)) {
    delete mockWeightUnits[key];
  }
});

function Harness() {
  const [exercises, setExercises] = useState(() =>
    appendExercises(
      [],
      [
        {
          id: 'ex-1',
          name: 'Bench',
          sets: 1,
          reps: 8,
          weight: 62.5,
          isBodyweight: false,
          setRows: [{ reps: 8, weightKg: 62.5, setType: 'normal' }],
        },
      ]
    )
  );
  latest = exercises;

  return (
    <RoutineExercisesSection
      exercises={exercises}
      isLoading={false}
      addExercises={jest.fn()}
      updateRows={(key, update) =>
        setExercises((previous) =>
          previous.map((item) => (item.key === key ? withRows(item, update(item.setRows)) : item))
        )
      }
      setRest={jest.fn()}
      setNotes={jest.fn()}
      setRule={jest.fn()}
      toggleSuperset={jest.fn()}
      applyArrangement={(arrangement) =>
        setExercises((previous) => arrangeExercises(previous, arrangement))
      }
    />
  );
}

const weight = (index: number) =>
  screen.getByTestId(`routine-weight-ex-1-${index}`) as HTMLInputElement;

describe('RoutineExercisesSection', () => {
  it('shows the typed comma, adds a copy of the last set and turns it into a warm-up', () => {
    render(<Harness />);
    expect(weight(0).value).toBe('62,5');

    fireEvent.change(weight(0), { target: { value: '70,' } });
    expect(weight(0).value).toBe('70,');

    act(() => {
      fireEvent.click(screen.getByTestId('routine-add-set-ex-1'));
    });
    expect(latest[0].setRows.map((row) => row.weightKg)).toEqual([70, 70]);

    fireEvent.click(screen.getByTestId('routine-set-ex-1-0'));
    fireEvent.click(screen.getByTestId('set-type-warmup'));

    expect(latest[0].setRows.map((row) => row.setType)).toEqual(['warmup', 'normal']);
    expect(screen.getByTestId('routine-set-ex-1-0').textContent).toBe('trainingFlow.warmupShort');
    expect(screen.getByTestId('routine-set-ex-1-1').textContent).toBe('1');
  });

  it('changes a set to failure and removes one while another remains', () => {
    render(<Harness />);
    fireEvent.click(screen.getByTestId('routine-add-set-ex-1'));

    fireEvent.click(screen.getByTestId('routine-set-ex-1-0'));
    fireEvent.click(screen.getByTestId('set-type-failure'));
    expect(latest[0].setRows[0].setType).toBe('failure');
    expect(screen.getByTestId('routine-set-ex-1-0').textContent).toBe('trainingFlow.failureShort');

    fireEvent.click(screen.getByTestId('routine-set-ex-1-1'));
    fireEvent.click(screen.getByTestId('set-type-remove'));
    expect(latest[0].setRows).toHaveLength(1);
  });

  it('opens the picker with the exercises already there', () => {
    render(<Harness />);

    fireEvent.click(screen.getByTestId('routine-add-exercise'));

    expect(screen.getByText('picker ex-1')).toBeTruthy();
  });

  it('removes an exercise from its menu', () => {
    render(<Harness />);

    fireEvent.click(screen.getByTestId('routine-menu-ex-1'));
    fireEvent.click(screen.getByTestId('routine-menu-remove'));

    expect(latest).toEqual([]);
  });
});

function DurationHarness({ trackingType }: { trackingType: 'duration' | null }) {
  const [exercises, setExercises] = useState(() =>
    appendExercises(
      [],
      [
        {
          id: 'ex-plank',
          name: 'Plank',
          sets: 1,
          reps: 8,
          weight: 0,
          isBodyweight: true,
          trackingType,
          setRows: [{ reps: 8, weightKg: 0, setType: 'normal' }],
        },
      ]
    )
  );
  latest = exercises;

  return (
    <RoutineExercisesSection
      exercises={exercises}
      isLoading={false}
      addExercises={jest.fn()}
      updateRows={(key, update) =>
        setExercises((previous) =>
          previous.map((item) => (item.key === key ? withRows(item, update(item.setRows)) : item))
        )
      }
      setRest={jest.fn()}
      setNotes={jest.fn()}
      setRule={jest.fn()}
      toggleSuperset={jest.fn()}
      applyArrangement={jest.fn()}
    />
  );
}

function CardHarness({
  trackingType,
  setRows,
}: {
  trackingType: 'duration' | 'distance_duration' | 'distance_weight' | null;
  setRows?: RoutineExercise['setRows'];
}) {
  const [exercises, setExercises] = useState(() =>
    appendExercises(
      [],
      [
        {
          id: 'ex-1',
          name: 'Cardio',
          sets: 1,
          reps: 0,
          weight: 0,
          isBodyweight: false,
          trackingType,
          setRows: setRows ?? [{ reps: 0, weightKg: 0, setType: 'normal' }],
        },
      ]
    )
  );
  latest = exercises;

  return (
    <RoutineExercisesSection
      exercises={exercises}
      isLoading={false}
      addExercises={jest.fn()}
      updateRows={(key, update) =>
        setExercises((previous) =>
          previous.map((item) => (item.key === key ? withRows(item, update(item.setRows)) : item))
        )
      }
      setRest={jest.fn()}
      setNotes={jest.fn()}
      setRule={jest.fn()}
      toggleSuperset={jest.fn()}
      applyArrangement={jest.fn()}
    />
  );
}

describe('RoutineExercisesSection typed fields', () => {
  it('shows an empty time for an old reps target instead of converting it', () => {
    render(<DurationHarness trackingType="duration" />);

    const duration = screen.getByTestId('routine-duration-ex-plank-0') as HTMLInputElement;
    expect(duration.value).toBe('');
    expect(screen.queryByTestId('routine-weight-ex-plank-0')).toBeNull();
    expect(screen.queryByTestId('routine-reps-ex-plank-0')).toBeNull();
    expect(latest[0].setRows[0].durationS).toBeUndefined();
  });

  it('types time as m:ss and keeps only the time fields on a duration exercise', () => {
    render(<DurationHarness trackingType="duration" />);

    fireEvent.change(screen.getByTestId('routine-duration-ex-plank-0'), {
      target: { value: '1:30' },
    });

    expect(latest[0].setRows[0]).toMatchObject({ durationS: 90, durationText: '1:30', reps: 8 });
  });

  it('shows an existing stored target on open instead of losing it', () => {
    render(
      <CardHarness
        trackingType="duration"
        setRows={[{ reps: 0, weightKg: 0, setType: 'normal', durationS: 90 }]}
      />
    );

    expect((screen.getByTestId('routine-duration-ex-1-0') as HTMLInputElement).value).toBe('1:30');
  });

  it('keeps distance in metric account units while weight follows a pounds override', () => {
    mockWeightUnits['ex-1'] = 'imperial';

    render(
      <CardHarness
        trackingType="distance_weight"
        setRows={[{ reps: 0, weightKg: 20, setType: 'normal', distanceM: 30 }]}
      />
    );

    const distance = screen.getByTestId('routine-distance-ex-1-0') as HTMLInputElement;
    const weightField = screen.getByTestId('routine-weight-ex-1-0') as HTMLInputElement;
    expect(screen.getByText('M')).toBeTruthy();
    expect(distance.getAttribute('aria-label')).toBe(
      'trainingFlow.setLabel, workoutSession.distance (m)'
    );
    expect(distance.value).toBe('30');
    expect(weightField.value).toBe('44,09');

    fireEvent.change(distance, { target: { value: '' } });
    expect(screen.getByText('m')).toBeTruthy();
    fireEvent.change(distance, { target: { value: '40' } });
    fireEvent.change(weightField, { target: { value: '44' } });
    expect(latest[0].setRows[0].distanceM).toBe(40);
    expect(latest[0].setRows[0].weightKg).toBeCloseTo(19.96, 2);
  });

  it('keeps a long distance in metric account units with a pounds override', () => {
    mockWeightUnits['ex-1'] = 'imperial';

    render(
      <CardHarness
        trackingType="distance_duration"
        setRows={[{ reps: 0, weightKg: 0, setType: 'normal', durationS: 1500, distanceM: 5000 }]}
      />
    );

    const distance = screen.getByTestId('routine-distance-ex-1-0') as HTMLInputElement;
    expect(screen.getByText('KM')).toBeTruthy();
    expect(distance.getAttribute('aria-label')).toBe(
      'trainingFlow.setLabel, workoutSession.distance (km)'
    );
    expect(distance.value).toBe('5');

    fireEvent.change(distance, { target: { value: '' } });
    expect(screen.getByText('km')).toBeTruthy();
    fireEvent.change(distance, { target: { value: '10' } });
    expect(latest[0].setRows[0].distanceM).toBe(10000);
  });

  it('keeps distance in imperial account units while weight follows a kg override', () => {
    mockAccountUnits = 'imperial';
    mockWeightUnits['ex-1'] = 'metric';

    render(
      <CardHarness
        trackingType="distance_weight"
        setRows={[{ reps: 0, weightKg: 20, setType: 'normal', distanceM: 18.288 }]}
      />
    );

    const distance = screen.getByTestId('routine-distance-ex-1-0') as HTMLInputElement;
    const weightField = screen.getByTestId('routine-weight-ex-1-0') as HTMLInputElement;
    expect(screen.getByText('YD')).toBeTruthy();
    expect(distance.getAttribute('aria-label')).toBe(
      'trainingFlow.setLabel, workoutSession.distance (yd)'
    );
    expect(distance.value).toBe('20');
    expect(weightField.value).toBe('20');

    fireEvent.change(distance, { target: { value: '' } });
    expect(screen.getByText('yd')).toBeTruthy();
    fireEvent.change(distance, { target: { value: '10' } });
    fireEvent.change(weightField, { target: { value: '25' } });
    expect(latest[0].setRows[0].distanceM).toBeCloseTo(9.144, 3);
    expect(latest[0].setRows[0].weightKg).toBe(25);
  });

  it('keeps a long distance in imperial account units with a kg override', () => {
    mockAccountUnits = 'imperial';
    mockWeightUnits['ex-1'] = 'metric';

    render(
      <CardHarness
        trackingType="distance_duration"
        setRows={[
          { reps: 0, weightKg: 0, setType: 'normal', durationS: 1500, distanceM: 1609.344 },
        ]}
      />
    );

    const distance = screen.getByTestId('routine-distance-ex-1-0') as HTMLInputElement;
    expect(screen.getByText('MI')).toBeTruthy();
    expect(distance.getAttribute('aria-label')).toBe(
      'trainingFlow.setLabel, workoutSession.distance (mi)'
    );
    expect(distance.value).toBe('1');

    fireEvent.change(distance, { target: { value: '' } });
    expect(screen.getByText('mi')).toBeTruthy();
    fireEvent.change(distance, { target: { value: '2' } });
    expect(latest[0].setRows[0].distanceM).toBeCloseTo(3218.688, 3);
  });
});
