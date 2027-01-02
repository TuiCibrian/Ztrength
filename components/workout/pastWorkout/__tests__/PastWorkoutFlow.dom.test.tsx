/**
 * @jest-environment jsdom
 */

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import { PastWorkoutFlow } from '@/components/workout/pastWorkout/PastWorkoutFlow';
import { PastWorkoutService } from '@/database/services/PastWorkoutService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { usePreventRemove } from 'expo-router';

const mockNavigateBack = jest.fn();
const mockShowSnackbar = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
  usePreventRemove: jest.fn(),
}));

jest.mock('@/components/theme/screenHeaderForm', () => ({
  navigateBack: (...args: unknown[]) => mockNavigateBack(...args),
}));

jest.mock('@/services/notificationRefresh', () => ({
  refreshAllNotifications: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string, options?: { value?: string; count?: number }) => {
      if (options?.value !== undefined) {
        return `${key}=${options.value}`;
      }

      if (options?.count !== undefined) {
        return `${key}=${options.count}`;
      }

      return key;
    },
  }),
}));

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value), locale: 'en-US' }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({
    unitsFor: () => 'metric',
    countBothExerciseIds: new Set(['dumbbell-1']),
  }),
}));

jest.mock('@/database/services/PastWorkoutService', () => {
  class MockPastWorkoutSaveError extends Error {
    code: string;

    constructor(code: string, message?: string) {
      super(message ?? code);
      this.name = 'PastWorkoutSaveError';
      this.code = code;
    }
  }

  return {
    PastWorkoutSaveError: MockPastWorkoutSaveError,
    PastWorkoutService: {
      checkTiming: jest.fn(),
      buildDraftFromTemplate: jest.fn(),
      buildDraftFromWorkout: jest.fn(),
      buildExerciseDrafts: jest.fn(),
      savePastWorkout: jest.fn(),
      listRoutineCandidates: jest.fn(),
      listRepeatCandidates: jest.fn(),
    },
  };
});

jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: {
    getUserBodyWeightKgForVolume: jest.fn().mockResolvedValue(80),
  },
}));

jest.mock('@/components/workout/pastWorkout/PastWorkoutPickerModal', () => ({
  PastWorkoutPickerModal: ({
    visible,
    mode,
    onClose,
    onSelectTemplate,
    onSelectWorkout,
  }: {
    visible: boolean;
    mode: 'routine' | 'workout';
    onClose: () => void;
    onSelectTemplate: (id: string) => void;
    onSelectWorkout: (id: string) => void;
  }) =>
    visible ? (
      <div>
        <button type="button" onClick={onClose}>
          close-picker
        </button>
        {mode === 'routine' ? (
          <button type="button" onClick={() => onSelectTemplate('template-1')}>
            pick-routine
          </button>
        ) : (
          <button type="button" onClick={() => onSelectWorkout('workout-1')}>
            pick-workout
          </button>
        )}
      </div>
    ) : null,
}));

jest.mock('@/components/modals/AddExercisesModal', () => ({
  AddExercisesModal: ({
    visible,
    onClose,
    onAdd,
  }: {
    visible: boolean;
    onClose: () => void;
    onAdd: (ids: string[]) => Promise<void>;
  }) =>
    visible ? (
      <div>
        <button
          type="button"
          onClick={() => {
            void onAdd(['dumbbell-1']).then(onClose);
          }}
        >
          add-exercise
        </button>
      </div>
    ) : null,
}));

jest.mock('@/components/modals/EditPastWorkoutDataModal', () => ({
  __esModule: true,
  default: ({
    visible,
    initialSets,
    onClose,
    onSave,
  }: {
    visible: boolean;
    initialSets: { id: string; weight: number; reps: number }[];
    onClose: () => void;
    onSave: (sets: { id: string; weight: number; reps: number }[]) => Promise<void>;
  }) =>
    visible ? (
      <div>
        <span data-testid="editor-initial">{`${initialSets[0]?.weight}:${initialSets[0]?.reps}`}</span>
        <button type="button" onClick={() => void onSave(initialSets)}>
          save-editor
        </button>
        <button type="button" onClick={onClose}>
          close-editor
        </button>
      </div>
    ) : null,
}));

jest.mock('@/components/modals/TimePickerModal', () => ({
  TimePickerModal: ({ visible, onClose }: { visible: boolean; onClose: () => void }) =>
    visible ? (
      <button type="button" onClick={onClose}>
        close-time-picker
      </button>
    ) : null,
}));

jest.mock('@/components/modals/DiscardChangesModal', () => ({
  DiscardChangesModal: ({
    visible,
    onClose,
    onConfirm,
  }: {
    visible: boolean;
    onClose: () => void;
    onConfirm: () => void;
  }) =>
    visible ? (
      <div>
        <button type="button" onClick={onClose}>
          discard-cancel
        </button>
        <button type="button" onClick={onConfirm}>
          discard-confirm
        </button>
      </div>
    ) : null,
}));

jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/ListGroup', () => ({
  ListGroup: ({
    children,
    heading,
    testID,
  }: {
    children?: React.ReactNode;
    heading?: string;
    testID?: string;
  }) => (
    <div data-testid={testID} data-heading={heading}>
      {children}
    </div>
  ),
}));
jest.mock('@/components/theme/ListRow', () => ({
  ListRow: ({
    variant,
    title,
    subtitle,
    value,
    onPress,
    disabled,
    testID,
  }: {
    variant?: string;
    title: string;
    subtitle?: string;
    value?: string;
    onPress?: () => void;
    disabled?: boolean;
    testID?: string;
  }) => (
    <button
      type="button"
      data-testid={testID}
      data-variant={variant}
      onClick={onPress}
      disabled={disabled}
    >
      <span>{title}</span>
      {subtitle ? <span>{subtitle}</span> : null}
      {value ? <span>{value}</span> : null}
    </button>
  ),
}));
jest.mock('@/components/theme/SectionLabel', () => ({
  SectionLabel: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/StepperInlineInput', () => ({
  StepperInlineInput: ({
    label,
    subtitle,
    value,
    embedded,
  }: {
    label: string;
    subtitle?: string;
    value: number;
    embedded?: boolean;
  }) => (
    <div data-testid="duration-row" data-embedded={embedded ? 'true' : 'false'}>
      <span>{label}</span>
      <span>{subtitle}</span>
      <span>{value}</span>
    </div>
  ),
}));
jest.mock('@/components/theme/FormFooter', () => ({
  FormFooter: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button type="button" onClick={onPress} disabled={disabled}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/TextButton', () => ({
  TextButton: ({ label, onPress }: { label: string; onPress?: () => void }) => (
    <button type="button" onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/EmptyStateCard', () => ({
  EmptyStateCard: ({
    title,
    buttonLabel,
    onButtonPress,
  }: {
    title: string;
    buttonLabel: string;
    onButtonPress: () => void;
  }) => (
    <div>
      <span>{title}</span>
      <button type="button" onClick={onButtonPress}>
        {buttonLabel}
      </button>
    </div>
  ),
}));
jest.mock('@/components/theme/ListAddButton', () => ({
  ListAddButton: ({ label, onPress }: { label: string; onPress?: () => void }) => (
    <button type="button" onClick={onPress}>
      {label}
    </button>
  ),
}));

const checkTiming = jest.mocked(PastWorkoutService.checkTiming);
const buildDraftFromTemplate = jest.mocked(PastWorkoutService.buildDraftFromTemplate);
const buildDraftFromWorkout = jest.mocked(PastWorkoutService.buildDraftFromWorkout);
const buildExerciseDrafts = jest.mocked(PastWorkoutService.buildExerciseDrafts);
const savePastWorkout = jest.mocked(PastWorkoutService.savePastWorkout);
const listRepeatCandidates = jest.mocked(PastWorkoutService.listRepeatCandidates);

function timing(overrides: Record<string, unknown> = {}) {
  return {
    startedAt: new Date(2025, 11, 1, 18, 0).getTime(),
    completedAt: new Date(2025, 11, 1, 19, 0).getTime(),
    timezone: '+00:00',
    future: false,
    overlapsActive: false,
    overlappingWorkouts: [],
    ...overrides,
  };
}

const day = new Date(2025, 11, 1);

beforeEach(() => {
  jest.clearAllMocks();
  checkTiming.mockResolvedValue(timing());
  listRepeatCandidates.mockResolvedValue([]);
  buildDraftFromTemplate.mockResolvedValue({
    source: 'routine',
    sourceId: 'template-1',
    workoutName: 'Push day',
    templateId: 'template-1',
    type: 'strength',
    exercises: [
      {
        key: 'ex-key',
        exerciseId: 'dumbbell-1',
        name: 'Dumbbell press',
        trackingType: 'weight_reps',
        equipmentType: 'dumbbell',
        templateExerciseId: 'te-1',
        sets: [
          {
            key: 'set-1',
            weightKg: 20,
            reps: 10,
            partials: 0,
            restTimeAfter: 90,
            repsInReserve: 2,
            rirRecorded: true,
            setType: 'normal',
          },
        ],
      },
    ],
  });
  buildDraftFromWorkout.mockResolvedValue({
    source: 'workout',
    sourceId: 'workout-1',
    workoutName: 'Old push',
    type: 'strength',
    exercises: [],
  });
  buildExerciseDrafts.mockResolvedValue([
    {
      key: 'new-ex',
      exerciseId: 'dumbbell-1',
      name: 'Dumbbell press',
      trackingType: 'weight_reps',
      equipmentType: 'dumbbell',
      sets: [
        {
          key: 'new-set',
          weightKg: 0,
          reps: 10,
          partials: 0,
          restTimeAfter: 0,
          repsInReserve: 0,
          rirRecorded: false,
          setType: 'normal',
        },
      ],
    },
  ]);
  savePastWorkout.mockResolvedValue({
    workoutLogId: 'log-1',
    startedAt: day.getTime(),
    completedAt: day.getTime() + 60 * 60_000,
  });
  jest.mocked(UserMetricService.getUserBodyWeightKgForVolume).mockResolvedValue(80);
});

it('starts from a routine, shows count-both volume and saves the workout', async () => {
  render(<PastWorkoutFlow day={day} />);

  fireEvent.click(screen.getByTestId('past-workout-with-routine'));
  fireEvent.click(screen.getByText('pick-routine'));

  await waitFor(() => expect(buildDraftFromTemplate).toHaveBeenCalledWith('template-1'));
  await waitFor(() =>
    expect(screen.getByTestId('past-workout-with-routine').textContent).toContain('Push day')
  );

  const continueButton = screen.getByText('pastWorkout.continue') as HTMLButtonElement;
  await waitFor(() => expect(continueButton.disabled).toBe(false));
  fireEvent.click(continueButton);

  expect(screen.getByTestId('past-workout-exercise-dumbbell-1')).toBeTruthy();
  await waitFor(() => expect(screen.getByText(/pastWorkout\.volumeValue=400/)).toBeTruthy());

  fireEvent.click(screen.getByTestId('past-workout-exercise-dumbbell-1'));
  expect(screen.getByTestId('editor-initial').textContent).toBe('20:10');
  fireEvent.click(screen.getByText('save-editor'));

  fireEvent.click(screen.getByText('pastWorkout.save'));

  await waitFor(() => expect(savePastWorkout).toHaveBeenCalledTimes(1));
  expect(savePastWorkout).toHaveBeenCalledWith(
    expect.objectContaining({
      day,
      startMinutes: expect.any(Number),
      durationMinutes: expect.any(Number),
      workoutName: 'Push day',
      templateId: 'template-1',
      exercises: [
        expect.objectContaining({
          exerciseId: 'dumbbell-1',
          templateExerciseId: 'te-1',
          sets: [
            expect.objectContaining({
              weightKg: 20,
              reps: 10,
              repsInReserve: 2,
              rirRecorded: true,
            }),
          ],
        }),
      ],
    })
  );
  expect(mockShowSnackbar).toHaveBeenCalledWith('success', 'pastWorkout.saved');
  await waitFor(() =>
    expect(mockNavigateBack).toHaveBeenCalledWith(expect.anything(), '/app/workout/calendar')
  );
});

it('draws the setup rows and duration as grouped rows inside one card per section', async () => {
  render(<PastWorkoutFlow day={day} />);

  const source = screen.getByTestId('past-workout-source');
  expect(source.getAttribute('data-heading')).toBe('pastWorkout.whatDidYouDo');
  const sourceRows = within(source).getAllByRole('button');
  expect(sourceRows).toHaveLength(3);
  for (const row of sourceRows) {
    expect(row.getAttribute('data-variant')).toBe('grouped');
  }

  const when = screen.getByTestId('past-workout-when');
  expect(when.getAttribute('data-heading')).toBe('pastWorkout.when');
  expect(within(when).getByTestId('past-workout-started').getAttribute('data-variant')).toBe(
    'grouped'
  );
  expect(within(when).getByTestId('duration-row').getAttribute('data-embedded')).toBe('true');

  fireEvent.click(screen.getByTestId('past-workout-scratch'));
  const continueButton = screen.getByText('pastWorkout.continue') as HTMLButtonElement;
  await waitFor(() => expect(continueButton.disabled).toBe(false));
  fireEvent.click(continueButton);
  fireEvent.click(screen.getAllByText('pastWorkout.addExercise')[0]);
  fireEvent.click(screen.getByText('add-exercise'));

  await waitFor(() => expect(screen.getByTestId('past-workout-exercise-dumbbell-1')).toBeTruthy());
  expect(screen.getByTestId('past-workout-exercise-dumbbell-1').getAttribute('data-variant')).toBe(
    'grouped'
  );
});

it('uses 18:00 for a past day when there is no previous workout', async () => {
  render(<PastWorkoutFlow day={day} />);

  await waitFor(() =>
    expect(checkTiming).toHaveBeenCalledWith(
      expect.objectContaining({
        day,
        startMinutes: 18 * 60,
        durationMinutes: 60,
      })
    )
  );
});

it('uses the start hour of the last workout for a past day', async () => {
  listRepeatCandidates.mockResolvedValue([
    {
      id: 'w1',
      name: 'Old',
      startedAt: new Date(2026, 10, 3, 7, 45).getTime(),
      completedAt: new Date(2026, 10, 3, 8, 30).getTime(),
      exerciseCount: 2,
    },
  ]);
  render(<PastWorkoutFlow day={day} />);

  await waitFor(() =>
    expect(checkTiming).toHaveBeenCalledWith(
      expect.objectContaining({
        startMinutes: 7 * 60,
        durationMinutes: 60,
      })
    )
  );
});

it('adds an exercise from scratch and saves it', async () => {
  render(<PastWorkoutFlow day={day} />);
  const continueButton = screen.getByText('pastWorkout.continue') as HTMLButtonElement;
  await waitFor(() => expect(continueButton.disabled).toBe(false));
  fireEvent.click(continueButton);

  fireEvent.click(screen.getAllByText('pastWorkout.addExercise')[0]);
  fireEvent.click(screen.getByText('add-exercise'));
  await waitFor(() => expect(buildExerciseDrafts).toHaveBeenCalledWith(['dumbbell-1']));
  await waitFor(() => expect(screen.getByTestId('past-workout-exercise-dumbbell-1')).toBeTruthy());

  const saveButton = screen.getByText('pastWorkout.save') as HTMLButtonElement;
  await waitFor(() => expect(saveButton.disabled).toBe(false));
  fireEvent.click(saveButton);

  await waitFor(() => expect(savePastWorkout).toHaveBeenCalledTimes(1));
  expect(savePastWorkout).toHaveBeenCalledWith(
    expect.objectContaining({
      workoutName: 'freeTraining.workoutName',
      exercises: [expect.objectContaining({ exerciseId: 'dumbbell-1' })],
    })
  );
});

it('warns about overlapping workouts and blocks a time that overlaps the active workout', async () => {
  checkTiming.mockResolvedValue(
    timing({
      overlappingWorkouts: [
        {
          id: 'other',
          name: 'Other',
          startedAt: day.getTime(),
          completedAt: day.getTime() + 60 * 60_000,
        },
      ],
    })
  );
  const { unmount } = render(<PastWorkoutFlow day={day} />);
  await waitFor(() => expect(screen.getByTestId('past-workout-overlap-warning')).toBeTruthy());
  unmount();

  checkTiming.mockResolvedValue(timing({ overlapsActive: true }));
  render(<PastWorkoutFlow day={day} />);
  await waitFor(() => expect(screen.getByTestId('past-workout-active-error')).toBeTruthy());
  expect((screen.getByText('pastWorkout.continue') as HTMLButtonElement).disabled).toBe(true);
});

it('asks before leaving after changes and repeats the navigation when discarded', async () => {
  render(<PastWorkoutFlow day={day} />);
  fireEvent.click(screen.getByTestId('past-workout-scratch'));

  const preventCall = [...jest.mocked(usePreventRemove).mock.calls]
    .reverse()
    .find(([enabled]) => enabled === true);
  expect(preventCall).toBeTruthy();

  const repeat = jest.fn();
  act(() => {
    preventCall![1]({ repeat } as never);
  });
  expect(screen.getByText('discard-confirm')).toBeTruthy();
  fireEvent.click(screen.getByText('discard-cancel'));

  const secondCall = [...jest.mocked(usePreventRemove).mock.calls]
    .reverse()
    .find(([enabled]) => enabled === true);
  act(() => {
    secondCall![1]({ repeat } as never);
  });
  fireEvent.click(screen.getByText('discard-confirm'));
  await waitFor(() => expect(repeat).toHaveBeenCalledTimes(1));
});
