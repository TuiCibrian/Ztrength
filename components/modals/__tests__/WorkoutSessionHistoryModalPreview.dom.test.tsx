/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { WorkoutSessionHistoryModal } from '@/components/modals/WorkoutSessionHistoryModal';
import { WorkoutProgressionService } from '@/database/services/WorkoutProgressionService';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({ unitsFor: () => 'metric' }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (n: number) => `int:${n}`,
    formatNumber: (n: number) => String(n),
  }),
}));
const mockShareText = jest.fn();
jest.mock('@/hooks/useNativeShareText', () => ({
  useNativeShareText: () => ({ shareText: mockShareText }),
}));
jest.mock('@/hooks/useSessionTotalTime', () => ({
  useSessionTotalTime: () => ({ hours: 0, minutes: 0, seconds: 0 }),
}));
jest.mock('@/hooks/useSubModalVisibility', () => ({
  useSubModalVisibility: () => [false, jest.fn()],
}));
jest.mock('@/hooks/useTemplateHasSessions', () => ({ useTemplateHasSessions: () => false }));
jest.mock('@/utils/snackbarService', () => ({ showSnackbar: jest.fn() }));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getUserBodyWeightKgForVolume: () => Promise.resolve(80) },
}));
jest.mock('@/database/services/WorkoutProgressionService', () => ({
  WorkoutProgressionService: { projectTemplate: jest.fn() },
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    headerRight,
    children,
  }: {
    visible: boolean;
    headerRight: React.ReactNode;
    children: React.ReactNode;
  }) =>
    visible ? (
      <div>
        {headerRight}
        {children}
      </div>
    ) : null,
}));
jest.mock('@/components/theme/IconButton', () => ({
  IconButton: ({
    accessibilityLabel,
    accessibilityHint,
    onPress,
  }: {
    accessibilityLabel: string;
    accessibilityHint?: string;
    onPress?: () => void;
  }) => <button aria-label={accessibilityLabel} data-hint={accessibilityHint} onClick={onPress} />,
}));
jest.mock('@/components/modals/PastWorkoutsHistoryModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label }: { label: string }) => <button>{label}</button>,
}));
jest.mock('@/components/workout/WorkoutRecommendationList', () => ({
  WorkoutRecommendationList: ({
    recommendations,
  }: {
    recommendations: { templateExerciseId: string; exercise: { name: string } }[];
  }) => (
    <div>
      {recommendations.map((row) => (
        <p key={row.templateExerciseId}>{`recommended:${row.exercise.name}`}</p>
      ))}
    </div>
  ),
}));
jest.mock('@/components/WorkoutHistoryExerciseItem', () => ({
  ExerciseItem: ({
    exercise,
  }: {
    exercise: { name: string; sets: { reps: number; weight: number }[] };
  }) => (
    <p>{`planned:${exercise.name}:${exercise.sets.map((s) => `${s.weight}x${s.reps}`).join(',')}`}</p>
  ),
}));

const projectTemplate = WorkoutProgressionService.projectTemplate as jest.Mock;

const template = { id: 'tpl-a', name: 'Workout A', description: 'Push day' };
const exercises = [
  { id: 'ex-bench', name: 'Bench Press', equipmentType: 'barbell', loadMultiplier: 1 },
  { id: 'ex-row', name: 'Barbell Row', equipmentType: 'barbell', loadMultiplier: 1 },
];
const templateSets = [
  { id: 's1', exerciseId: 'ex-bench', setOrder: 1, targetWeight: 60, targetReps: 8 },
  { id: 's2', exerciseId: 'ex-bench', setOrder: 2, targetWeight: 60, targetReps: 8 },
  { id: 's3', exerciseId: 'ex-row', setOrder: 3, targetWeight: 50, targetReps: 10 },
];

function renderPreview() {
  render(
    <WorkoutSessionHistoryModal
      visible
      onClose={jest.fn()}
      isPreview
      workoutTemplate={template as never}
      templateSets={templateSets as never}
      templateExercises={[{ exerciseId: 'ex-bench' }, { exerciseId: 'ex-row' }]}
      exercises={exercises as never}
    />
  );
}

describe('WorkoutSessionHistoryModal preview', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the planned exercises and sets when there is no projection (comeback ramp)', async () => {
    projectTemplate.mockResolvedValue([]);
    renderPreview();

    expect(await screen.findByText('planned:Bench Press:60x8,60x8')).toBeTruthy();
    expect(screen.getByText('planned:Barbell Row:50x10')).toBeTruthy();
  });

  it('shows the planned exercises when the projection fails', async () => {
    projectTemplate.mockRejectedValue(new Error('boom'));
    renderPreview();

    expect(await screen.findByText('planned:Bench Press:60x8,60x8')).toBeTruthy();
  });

  it('shows the recommendations instead of the plan when there are some', async () => {
    projectTemplate.mockResolvedValue([
      { templateExerciseId: 'te-1', exercise: { name: 'Bench Press' } },
    ]);
    renderPreview();

    expect(await screen.findByText('recommended:Bench Press')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText(/^planned:/)).toBeNull());
  });
});

describe('WorkoutSessionHistoryModal summary', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    projectTemplate.mockResolvedValue([]);
  });

  it('formats the number of performed sets', async () => {
    render(
      <WorkoutSessionHistoryModal
        visible
        onClose={jest.fn()}
        workoutLog={{ workoutName: 'Workout A' } as never}
        sets={
          [
            { id: 's1', exerciseId: 'ex-bench', setOrder: 1, completionStatus: 'performed' },
            { id: 's2', exerciseId: 'ex-bench', setOrder: 2, completionStatus: 'performed' },
          ] as never
        }
        exercises={exercises as never}
      />
    );

    expect(await screen.findByText('int:2 workoutHistory.setsDone')).toBeTruthy();
  });

  it('says what the share button does', async () => {
    render(
      <WorkoutSessionHistoryModal
        visible
        onClose={jest.fn()}
        workoutLog={{ workoutName: 'Workout A' } as never}
        sets={[]}
        exercises={[]}
      />
    );

    const share = await screen.findByLabelText('workoutHistory.share');

    expect(share.getAttribute('data-hint')).toBe('workoutHistory.shareDescription');
  });

  it('trims the template description', async () => {
    render(
      <WorkoutSessionHistoryModal
        visible
        onClose={jest.fn()}
        isPreview
        workoutTemplate={{ ...template, description: '  Push day  ' } as never}
        templateSets={[]}
        exercises={[]}
      />
    );

    expect((await screen.findByText('Push day')).textContent).toBe('Push day');
  });

  it('shows 1395 kg and shares it for 90x10 and 82.5x6 instead of stored estimated volume', async () => {
    projectTemplate.mockResolvedValue([]);
    mockShareText.mockReset().mockResolvedValue(undefined);
    render(
      <WorkoutSessionHistoryModal
        visible
        onClose={jest.fn()}
        workoutLog={{ workoutName: 'Workout A', totalVolume: 211.8 } as never}
        sets={
          [
            {
              id: 's1',
              exerciseId: 'ex-bench',
              setOrder: 1,
              weight: 90,
              reps: 10,
              completionStatus: 'performed',
              setType: 'normal',
            },
            {
              id: 's2',
              exerciseId: 'ex-bench',
              setOrder: 2,
              weight: 82.5,
              reps: 6,
              completionStatus: 'performed',
              setType: 'normal',
            },
            {
              id: 's3',
              exerciseId: 'ex-bench',
              setOrder: 3,
              weight: 40,
              reps: 10,
              completionStatus: 'performed',
              setType: 'warmup',
            },
          ] as never
        }
        exercises={
          [
            {
              id: 'ex-bench',
              name: 'Bench Press',
              equipmentType: 'barbell',
              trackingType: 'weight_reps',
              loadMultiplier: 1,
            },
          ] as never
        }
      />
    );

    expect(await screen.findByText('1,395 workoutSession.kg workoutHistory.volume')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('workoutHistory.share'));
    await waitFor(() => expect(mockShareText).toHaveBeenCalled());
    const message = String(mockShareText.mock.calls[0][0]);
    expect(message).toContain('workoutDetail.volume: 1,395');
    expect(message).not.toContain('211');
  });
});

describe('WorkoutSessionHistoryModal volume from tracking types', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    projectTemplate.mockResolvedValue([]);
  });

  const renderModal = (
    exercises: Record<string, unknown>[],
    sets: Record<string, unknown>[],
    extra: Record<string, unknown> = {}
  ) =>
    render(
      <WorkoutSessionHistoryModal
        visible
        onClose={jest.fn()}
        workoutLog={{ workoutName: 'Workout A', totalVolume: 211.8 } as never}
        sets={sets as never}
        exercises={exercises as never}
        {...(extra as never)}
      />
    );

  it('uses body weight and signed added and assisted weights', async () => {
    renderModal(
      [
        {
          id: 'ex-pullup',
          name: 'Pull-up',
          equipmentType: 'bodyweight',
          trackingType: 'bodyweight_weighted',
        },
        {
          id: 'ex-dip',
          name: 'Assisted Dip',
          equipmentType: 'bodyweight',
          trackingType: 'bodyweight_assisted',
        },
      ],
      [
        {
          id: 's1',
          exerciseId: 'ex-pullup',
          setOrder: 1,
          weight: 10,
          reps: 8,
          completionStatus: 'performed',
          setType: 'normal',
        },
        {
          id: 's2',
          exerciseId: 'ex-dip',
          setOrder: 2,
          weight: 20,
          reps: 10,
          completionStatus: 'performed',
          setType: 'normal',
        },
        {
          id: 's3',
          exerciseId: 'ex-dip',
          setOrder: 3,
          weight: 0,
          reps: 10,
          completionStatus: 'performed',
          setType: 'warmup',
        },
      ]
    );

    expect(
      await screen.findByText(
        `${(90 * 8 + 60 * 10).toLocaleString('en-US')} workoutSession.kg workoutHistory.volume`
      )
    ).toBeTruthy();
  });

  it('counts legacy sets as weight times reps and gives time and distance no volume', async () => {
    const legacy = renderModal(
      [
        { id: 'ex-legacy', name: 'Legacy Press', equipmentType: 'barbell', trackingType: null },
        {
          id: 'ex-plank',
          name: 'Plank',
          equipmentType: 'bodyweight',
          trackingType: 'duration',
        },
      ],
      [
        {
          id: 's1',
          exerciseId: 'ex-legacy',
          setOrder: 1,
          weight: 100,
          reps: 10,
          completionStatus: 'performed',
          setType: 'normal',
        },
        {
          id: 's2',
          exerciseId: 'ex-plank',
          setOrder: 2,
          weight: 40,
          reps: 10,
          durationS: 60,
          completionStatus: 'performed',
          setType: 'normal',
        },
      ]
    );

    expect(await screen.findByText('1,000 workoutSession.kg workoutHistory.volume')).toBeTruthy();
    legacy.unmount();
  });

  it('counts drop and failure sets and ignores warm-ups in the history total', async () => {
    renderModal(
      [{ id: 'ex-bench', name: 'Bench Press', equipmentType: 'barbell' }],
      [
        {
          id: 'w',
          exerciseId: 'ex-bench',
          setOrder: 1,
          weight: 40,
          reps: 10,
          completionStatus: 'performed',
          setType: 'warmup',
        },
        {
          id: 'd',
          exerciseId: 'ex-bench',
          setOrder: 2,
          weight: 60,
          reps: 8,
          completionStatus: 'performed',
          setType: 'drop_set',
        },
        {
          id: 'f',
          exerciseId: 'ex-bench',
          setOrder: 3,
          weight: 80,
          reps: 5,
          completionStatus: 'performed',
          setType: 'failure',
        },
      ]
    );

    expect(
      await screen.findByText(`${60 * 8 + 80 * 5} workoutSession.kg workoutHistory.volume`)
    ).toBeTruthy();
  });
});

describe('WorkoutSessionHistoryModal preview volume', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('previews 90x10 and 82.5x6 as 1395 kg and keeps plan semantics', async () => {
    projectTemplate.mockResolvedValue([]);
    render(
      <WorkoutSessionHistoryModal
        visible
        onClose={jest.fn()}
        isPreview
        workoutTemplate={template as never}
        templateSets={
          [
            {
              id: 'p1',
              exerciseId: 'ex-bench',
              setOrder: 1,
              targetWeight: 90,
              targetReps: 10,
              setType: 'normal',
            },
            {
              id: 'p2',
              exerciseId: 'ex-bench',
              setOrder: 2,
              targetWeight: 82.5,
              targetReps: 6,
              setType: 'normal',
            },
            {
              id: 'p3',
              exerciseId: 'ex-bench',
              setOrder: 3,
              targetWeight: 40,
              targetReps: 10,
              setType: 'warmup',
            },
          ] as never
        }
        templateExercises={[{ exerciseId: 'ex-bench' }]}
        exercises={
          [
            {
              id: 'ex-bench',
              name: 'Bench Press',
              equipmentType: 'barbell',
              trackingType: 'weight_reps',
              loadMultiplier: 1,
            },
          ] as never
        }
      />
    );

    expect(await screen.findByText('1,395 workoutSession.kg workoutHistory.volume')).toBeTruthy();
  });

  it('previews bodyweight added weight with the account body weight', async () => {
    projectTemplate.mockResolvedValue([]);
    render(
      <WorkoutSessionHistoryModal
        visible
        onClose={jest.fn()}
        isPreview
        workoutTemplate={template as never}
        templateSets={
          [
            {
              id: 'p1',
              exerciseId: 'ex-pullup',
              setOrder: 1,
              targetWeight: 10,
              targetReps: 8,
              setType: 'normal',
            },
          ] as never
        }
        templateExercises={[{ exerciseId: 'ex-pullup' }]}
        exercises={
          [
            {
              id: 'ex-pullup',
              name: 'Pull-up',
              equipmentType: 'bodyweight',
              trackingType: 'bodyweight_weighted',
              loadMultiplier: 1,
            },
          ] as never
        }
      />
    );

    await waitFor(() =>
      expect(screen.getByText(`${90 * 8} workoutSession.kg workoutHistory.volume`)).toBeTruthy()
    );
  });
});
