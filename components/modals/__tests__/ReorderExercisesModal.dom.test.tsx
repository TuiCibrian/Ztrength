import { act, fireEvent, render, screen } from '@testing-library/react';

import {
  type ReorderExerciseItem,
  ReorderExercisesModal,
} from '@/components/modals/ReorderExercisesModal';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: { name?: string }) => (values?.name ? `${key}:${values.name}` : key),
  }),
}));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('lucide-react-native', () => ({ Menu: () => null, Minus: () => null }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/utils/feedbackHaptics');
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('react-native-gesture-handler', () => {
  const { View } = require('react-native');
  const gesture = () => {
    const chain: Record<string, unknown> = {};
    for (const method of [
      'minDistance',
      'activateAfterLongPress',
      'blocksExternalGesture',
      'onBegin',
      'onStart',
      'onUpdate',
      'onFinalize',
    ]) {
      chain[method] = () => chain;
    }

    return chain;
  };

  return {
    Gesture: { Pan: gesture, Native: gesture },
    GestureDetector: ({ children }: { children: React.ReactNode }) => children,
    GestureHandlerRootView: View,
  };
});
jest.mock('react-native-reanimated', () => {
  const { ScrollView, View } = require('react-native');
  const React = require('react');

  return {
    __esModule: true,
    default: { View, ScrollView },
    measure: () => null,
    scrollTo: () => {},
    useAnimatedRef: () => React.useRef(null),
    useAnimatedScrollHandler: () => undefined,
    useAnimatedStyle: () => ({}),
    useDerivedValue: () => ({ value: 0 }),
    useFrameCallback: () => {},
    useSharedValue: (value: unknown) => React.useState(() => ({ value }))[0],
    withTiming: (value: number) => value,
  };
});
jest.mock('@/components/workout/session/ExerciseHeader', () => ({
  ExerciseThumbnail: () => null,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({
    message,
    confirmLabel,
    onConfirm,
    onClose,
  }: {
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
    onClose: () => void;
  }) => (
    <div role="dialog">
      <p>{message}</p>
      <button
        onClick={() => {
          onConfirm();
          onClose();
        }}
      >
        {confirmLabel}
      </button>
    </div>
  ),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));

const items: ReorderExerciseItem[] = [
  { id: 'a', name: 'Bench', performedSets: 0 },
  { id: 'b', name: 'Row', performedSets: 2, groupId: 'g' },
  { id: 'c', name: 'Curl', performedSets: 0, groupId: 'g' },
];

function renderModal(saved = true) {
  const onDone = jest.fn(async () => saved);
  const onClose = jest.fn();
  render(<ReorderExercisesModal visible items={items} onDone={onDone} onClose={onClose} />);

  return { onDone, onClose };
}

const done = () => act(async () => void fireEvent.click(screen.getByText('reorderExercises.done')));

const press = (testID: string, key: string) =>
  fireEvent.keyDown(screen.getByTestId(testID), { key });

describe('ReorderExercisesModal', () => {
  it('removes an untouched exercise at once', async () => {
    const { onDone, onClose } = renderModal();
    fireEvent.click(screen.getByTestId('reorder-remove-a'));
    expect(screen.queryByRole('dialog')).toBeNull();
    await done();

    expect(onDone).toHaveBeenCalledWith({ orderedIds: ['b', 'c'], removedIds: ['a'] });
    expect(onClose).toHaveBeenCalled();
  });

  it('asks before removing an exercise with completed sets', async () => {
    const { onDone } = renderModal();
    fireEvent.click(screen.getByTestId('reorder-remove-b'));
    expect(screen.getByTestId('reorder-row-b')).toBeTruthy();
    expect(screen.getByRole('dialog').textContent).toContain(
      'reorderExercises.removeSetsMessage:Row'
    );
    fireEvent.click(screen.getByText('reorderExercises.confirmRemove'));
    await done();

    expect(onDone).toHaveBeenCalledWith({ orderedIds: ['a', 'c'], removedIds: ['b'] });
  });

  it('moves a whole superset with the arrow keys', async () => {
    const { onDone } = renderModal();
    press('reorder-handle-c', 'ArrowUp');
    await done();

    expect(onDone).toHaveBeenCalledWith({ orderedIds: ['b', 'c', 'a'], removedIds: [] });
  });

  it('stays open when saving fails', async () => {
    const { onClose } = renderModal(false);
    await done();

    expect(onClose).not.toHaveBeenCalled();
  });
});
