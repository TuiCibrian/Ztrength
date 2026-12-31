import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { AddExercisesModal } from '@/components/modals/AddExercisesModal';
import { handleError } from '@/utils/handleError';

const mockUseExercises = jest.fn();
const mockFetchRecent = jest.fn();

const exercise = (id: string, muscleGroup = 'chest') => ({
  id,
  name: id,
  muscleGroup,
  equipmentType: 'barbell',
});
const bench = exercise('bench');
const squat = exercise('squat', 'legs');
const curl = exercise('curl', 'biceps');

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) =>
      values ? `${key}|${Object.values(values).join('|')}` : key,
  }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useExercises', () => ({
  useExercises: (options: unknown) => mockUseExercises(options),
}));
jest.mock('@/hooks/useExerciseRestrictions', () => ({
  useExerciseRestrictions: () => ({ active: [] }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/modals/exercisePicker/recentExercises', () => ({
  fetchRecentExercises: (limit: number) => mockFetchRecent(limit),
}));
jest.mock('@/components/modals/exercisePicker/ExercisePickerCreate', () => ({
  ExercisePickerCreate: () => null,
}));
jest.mock('@/components/workout/session/ExerciseHeader', () => ({
  ExerciseThumbnail: () => null,
}));
jest.mock('@/components/workout/CreateExerciseButton', () => ({
  CreateExerciseButton: () => null,
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({ visible, children }: { visible: boolean; children: ReactNode }) =>
    visible ? <div>{children}</div> : null,
}));
jest.mock('@/components/theme/ListGroup', () => ({
  ListGroup: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/ListRow', () => ({
  ListRow: ({ title, onPress }: { title: string; onPress: () => void }) => (
    <button type="button" onClick={onPress}>
      {title}
    </button>
  ),
}));
jest.mock('@/components/theme/TextInput', () => ({
  TextInput: ({ value, onChangeText }: { value: string; onChangeText: (v: string) => void }) => (
    <input aria-label="search" value={value} onChange={(e) => onChangeText(e.target.value)} />
  ),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
    testID,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    testID?: string;
  }) => (
    <button type="button" disabled={disabled} onClick={onPress} data-testid={testID}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/TextButton', () => ({ TextButton: () => null }));
jest.mock('@/components/theme/IconButton', () => ({
  IconButton: ({
    accessibilityLabel,
    onPress,
  }: {
    accessibilityLabel: string;
    onPress: () => void;
  }) => (
    <button type="button" onClick={onPress}>
      {accessibilityLabel}
    </button>
  ),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    fixedContent,
    children,
    footer,
  }: {
    fixedContent: ReactNode;
    children: ReactNode;
    footer?: ReactNode;
  }) => (
    <div>
      {fixedContent}
      {children}
      {footer}
    </div>
  ),
}));

const row = (id: string) => screen.getByTestId(`add-exercises-row-${id}`);
const submitButton = () => screen.queryByTestId('add-exercises-submit');

async function renderModal(props: Partial<Parameters<typeof AddExercisesModal>[0]> = {}) {
  const onAdd = jest.fn().mockResolvedValue(undefined);
  const onClose = jest.fn();
  const utils = render(<AddExercisesModal visible onAdd={onAdd} onClose={onClose} {...props} />);
  await screen.findByTestId('add-exercises-row-bench');

  return { onAdd, onClose, ...utils };
}

describe('AddExercisesModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetchRecent.mockResolvedValue([squat]);
    mockUseExercises.mockReturnValue({
      exercises: [bench, squat, curl],
      isLoading: false,
      isLoadingMore: false,
      hasMore: false,
      loadMore: jest.fn(),
    });
  });

  it('shows recent exercises first without repeating them in the full list', async () => {
    await renderModal();

    expect(screen.getByText('addExercises.recent')).toBeTruthy();
    expect(screen.getAllByTestId('add-exercises-row-squat')).toHaveLength(1);
    expect(row('squat').compareDocumentPosition(row('bench'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
  });

  it('adds the selected exercises in tap order, keeping them through a search', async () => {
    const { onAdd, onClose } = await renderModal();

    expect(submitButton()).toBeNull();
    fireEvent.click(row('curl'));
    fireEvent.change(screen.getByLabelText('search'), { target: { value: 'ben' } });
    fireEvent.click(row('bench'));
    fireEvent.click(row('squat'));
    fireEvent.click(row('squat'));

    expect(screen.queryByText('addExercises.recent')).toBeNull();
    expect(row('bench').getAttribute('aria-checked')).toBe('true');
    expect(row('squat').getAttribute('aria-checked')).toBe('false');
    expect(submitButton()?.textContent).toBe('addExercises.add|2');

    await act(async () => {
      fireEvent.click(submitButton()!);
      fireEvent.click(submitButton()!);
    });

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd).toHaveBeenCalledWith(['curl', 'bench']);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not let an already added exercise be selected', async () => {
    await renderModal({ addedExerciseIds: ['bench'] });

    fireEvent.click(row('bench'));

    expect(submitButton()).toBeNull();
    expect(row('bench').textContent).toContain('addExercises.alreadyAdded');
  });

  it('stays open with the selection when adding fails', async () => {
    const onAdd = jest.fn().mockRejectedValue(new Error('nope'));
    const { onClose } = await renderModal({ onAdd });

    fireEvent.click(row('bench'));
    await act(async () => {
      fireEvent.click(submitButton()!);
    });

    expect(handleError).toHaveBeenCalledWith(expect.any(Error), 'AddExercisesModal.submit', {
      snackbarMessage: 'addExercises.error',
    });
    expect(onClose).not.toHaveBeenCalled();
    expect(row('bench').getAttribute('aria-checked')).toBe('true');
  });

  it('filters by both muscle vocabularies and clears both filters', async () => {
    await renderModal();

    fireEvent.click(screen.getByTestId('add-exercises-filter-muscle'));
    fireEvent.click(screen.getByText('workout.muscleGroups.arms'));
    fireEvent.click(screen.getByTestId('add-exercises-filter-equipment'));
    fireEvent.click(screen.getByText('exercises.equipmentTypes.cable'));

    const filtered = mockUseExercises.mock.lastCall[0];
    expect([...filtered.muscleGroups].sort()).toEqual(['arms', 'biceps', 'forearms', 'triceps']);
    expect(filtered.equipmentTypes).toEqual(['cable']);
    expect(screen.queryByText('addExercises.recent')).toBeNull();

    fireEvent.click(screen.getByText('addExercises.clearFilters'));

    await waitFor(() =>
      expect(mockUseExercises.mock.lastCall[0]).toEqual(
        expect.objectContaining({ muscleGroups: undefined, equipmentTypes: undefined })
      )
    );
  });

  it('forgets the selection when closed', async () => {
    const { rerender, onAdd, onClose } = await renderModal();

    fireEvent.click(row('bench'));
    rerender(<AddExercisesModal visible={false} onAdd={onAdd} onClose={onClose} />);
    rerender(<AddExercisesModal visible onAdd={onAdd} onClose={onClose} />);
    await screen.findByTestId('add-exercises-row-bench');

    expect(submitButton()).toBeNull();
  });
});
