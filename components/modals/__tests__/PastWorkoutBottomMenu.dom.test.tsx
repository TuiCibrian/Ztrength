/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';

import { PastWorkoutBottomMenu } from '@/components/modals/PastWorkoutBottomMenu';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: {
      text: { primary: '#111111' },
      status: { error: '#ff0000' },
    },
  }),
}));
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({
    visible,
    items,
  }: {
    visible: boolean;
    items: { title: string; description?: string; onPress?: () => void }[];
  }) =>
    visible ? (
      <div>
        {items.map((item) => (
          <button key={item.title} onClick={() => item.onPress?.()}>
            {item.title}
          </button>
        ))}
      </div>
    ) : null,
}));

describe('PastWorkoutBottomMenu', () => {
  it('offers Save as routine for a free workout and closes the menu before opening it', () => {
    const onClose = jest.fn();
    const onSaveAsRoutine = jest.fn();
    render(
      <PastWorkoutBottomMenu
        visible
        onClose={onClose}
        workoutName="Free training"
        onSaveAsRoutine={onSaveAsRoutine}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'routineEditor.saveAsRoutine' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSaveAsRoutine).toHaveBeenCalledTimes(1);
    expect(onClose.mock.invocationCallOrder[0]).toBeLessThan(
      onSaveAsRoutine.mock.invocationCallOrder[0]
    );
  });

  it('hides Save as routine when the workout came from a routine', () => {
    render(
      <PastWorkoutBottomMenu visible onClose={jest.fn()} workoutName="Day 1" onShare={jest.fn()} />
    );

    expect(screen.queryByRole('button', { name: 'routineEditor.saveAsRoutine' })).toBeNull();
  });
});
