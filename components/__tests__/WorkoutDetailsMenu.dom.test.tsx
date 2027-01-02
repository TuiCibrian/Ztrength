import { fireEvent, render, screen } from '@testing-library/react';

import { WorkoutDetailsMenu } from '@/components/WorkoutDetailsMenu';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('lucide-react-native', () => ({
  Archive: () => null,
  ArchiveRestore: () => null,
  Copy: () => null,
  Eye: () => null,
  FolderInput: () => null,
  FolderPlus: () => null,
  Pencil: () => null,
  Play: () => null,
  Share2: () => null,
  Trash2: () => null,
}));
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({
    visible,
    items,
  }: {
    visible: boolean;
    items: { title: string; testID?: string; onPress: () => void }[];
  }) =>
    visible ? (
      <div>
        {items.map((item, index) => (
          <button key={`${item.title}-${index}`} data-testid={item.testID} onClick={item.onPress}>
            {item.title}
          </button>
        ))}
      </div>
    ) : null,
}));

describe('WorkoutDetailsMenu', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('offers Move to folder when folders exist and calls its handler', () => {
    const onMoveToFolder = jest.fn();
    render(
      <WorkoutDetailsMenu
        visible
        onClose={jest.fn()}
        workoutName="Push A"
        onMoveToFolder={onMoveToFolder}
      />
    );

    fireEvent.click(screen.getByTestId('workout-details-move-to-folder'));
    expect(onMoveToFolder).toHaveBeenCalledTimes(1);
  });

  it('offers Start as its first row and calls its handler', () => {
    const onStart = jest.fn();
    render(
      <WorkoutDetailsMenu visible onClose={jest.fn()} workoutName="Push A" onStart={onStart} />
    );

    const buttons = screen.getAllByRole('button');
    expect(buttons[0].textContent).toBe('startWorkout.start');
    fireEvent.click(buttons[0]);
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('hides Move to folder when there are no folders', () => {
    render(<WorkoutDetailsMenu visible onClose={jest.fn()} workoutName="Push A" />);

    expect(screen.queryByTestId('workout-details-move-to-folder')).toBeNull();
    expect(screen.queryByText('workouts.folders.moveToFolder')).toBeNull();
  });

  it('shows Unarchive instead of Archive for an archived workout', () => {
    const { rerender } = render(
      <WorkoutDetailsMenu visible onClose={jest.fn()} workoutName="Push A" onArchive={jest.fn()} />
    );
    expect(screen.getByText('workoutDetails.archive')).toBeTruthy();
    expect(screen.queryByText('workoutDetails.unarchive')).toBeNull();

    rerender(
      <WorkoutDetailsMenu
        visible
        onClose={jest.fn()}
        workoutName="Push A"
        onUnarchive={jest.fn()}
      />
    );
    expect(screen.getByText('workoutDetails.unarchive')).toBeTruthy();
    expect(screen.queryByText('workoutDetails.archive')).toBeNull();
  });
});
