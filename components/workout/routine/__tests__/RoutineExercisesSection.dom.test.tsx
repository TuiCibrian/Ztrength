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
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ defaultRestSeconds: 90 }) }));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({ unitsFor: () => 'metric' }),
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
jest.mock('@/components/workout/session/ExerciseHeader', () => ({
  ExerciseThumbnail: () => null,
}));

let latest: RoutineExercise[] = [];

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
    fireEvent.click(screen.getByTestId('routine-set-type-warmup'));

    expect(latest[0].setRows.map((row) => row.setType)).toEqual(['warmup', 'normal']);
    expect(screen.getByTestId('routine-set-ex-1-0').textContent).toBe('trainingFlow.warmupShort');
    expect(screen.getByTestId('routine-set-ex-1-1').textContent).toBe('1');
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
