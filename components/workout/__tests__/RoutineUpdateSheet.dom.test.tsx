/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { RoutineUpdateSheet } from '@/components/workout/RoutineUpdateSheet';
import type { RoutineDiffChange } from '@/utils/routineDiff';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${JSON.stringify(options)}` : key,
  }),
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    visible,
    title,
    subtitle,
    children,
    footer,
  }: {
    visible: boolean;
    title: string;
    subtitle?: string;
    children?: ReactNode;
    footer?: ReactNode;
  }) =>
    visible ? (
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('@/components/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    iconSize: { md: 18 },
    colors: { text: { secondary: '#9ca3af' } },
  }),
}));
jest.mock('lucide-react-native', () => {
  const icon =
    (name: string) =>
    ({ 'aria-hidden': ariaHidden }: { 'aria-hidden'?: boolean }) =>
      require('react').createElement('svg', { 'data-icon': name, 'aria-hidden': ariaHidden });

  return { Plus: icon('Plus'), Minus: icon('Minus'), ArrowLeftRight: icon('ArrowLeftRight') };
});
jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    testID,
    disabled,
  }: {
    label: string;
    onPress?: () => void;
    testID?: string;
    disabled?: boolean;
  }) => (
    <button data-testid={testID} disabled={disabled} onClick={() => onPress?.()}>
      {label}
    </button>
  ),
}));

const changes: RoutineDiffChange[] = [
  {
    kind: 'setsAdded',
    exerciseId: 'bench',
    templateExerciseId: 'te-1',
    logExerciseId: 'le-1',
    count: 2,
  },
  { kind: 'exerciseAdded', exerciseId: 'plank', logExerciseId: 'le-2' },
  {
    kind: 'setTypeChanged',
    exerciseId: 'bench',
    templateExerciseId: 'te-1',
    logExerciseId: 'le-1',
    templateSetId: 'ts-1',
    logSetId: 'ls-1',
    setNumber: 3,
    from: 'normal',
    to: 'drop_set',
  },
  { kind: 'orderChanged' },
];

describe('RoutineUpdateSheet', () => {
  it('lists each difference and runs the chosen action', () => {
    const onUpdate = jest.fn();
    const onLeave = jest.fn();
    render(
      <RoutineUpdateSheet
        visible
        templateName="Day 1"
        changes={changes}
        exerciseNames={{ bench: 'Bench press', plank: 'Plank' }}
        onUpdate={onUpdate}
        onLeave={onLeave}
      />
    );

    expect(screen.getByText(/routineEditor\.routineUpdate\.title/)).toBeTruthy();
    expect(screen.getByText(/routineEditor\.routineUpdate\.title/).textContent).toContain('Day 1');
    expect(screen.getByText(/routineEditor\.routineUpdate\.subtitle/)).toBeTruthy();
    expect(screen.getByText(/setsAdded/).textContent).toContain('Bench press');
    expect(screen.getByText(/exerciseAdded/).textContent).toContain('Plank');
    expect(screen.getByText(/setTypeChanged/).textContent).toContain('drop_set');
    expect(screen.getByText(/orderChanged/)).toBeTruthy();

    fireEvent.click(screen.getByTestId('routine-update-confirm'));
    fireEvent.click(screen.getByTestId('routine-update-leave'));

    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  it('gives each change an icon hidden from screen readers and keeps the sentence', () => {
    const allChanges: RoutineDiffChange[] = [
      ...changes,
      {
        kind: 'setsRemoved',
        exerciseId: 'bench',
        templateExerciseId: 'te-1',
        logExerciseId: 'le-1',
        count: 1,
      },
      { kind: 'exerciseRemoved', exerciseId: 'plank', templateExerciseId: 'te-2' },
    ];
    const { container } = render(
      <RoutineUpdateSheet
        visible
        templateName="Day 1"
        changes={allChanges}
        exerciseNames={{ bench: 'Bench press', plank: 'Plank' }}
        onUpdate={jest.fn()}
        onLeave={jest.fn()}
      />
    );

    const icons = [...container.querySelectorAll('svg[data-icon]')];
    expect(icons.map((icon) => icon.getAttribute('data-icon'))).toEqual([
      'Plus',
      'Plus',
      'ArrowLeftRight',
      'ArrowLeftRight',
      'Minus',
      'Minus',
    ]);
    for (const icon of icons) {
      expect(icon.getAttribute('aria-hidden')).toBe('true');
    }

    const rows = [...screen.getByTestId('routine-update-changes').children];
    expect(rows).toHaveLength(allChanges.length);
    for (const row of rows) {
      expect(row.querySelector('svg[data-icon]')).not.toBeNull();
    }
    expect(screen.getByText(/setsAdded/).textContent).toContain('Bench press');
    expect(screen.getByText(/setsRemoved/).textContent).toContain('Bench press');
    expect(screen.getByText(/exerciseAdded/).textContent).toContain('Plank');
    expect(screen.getByText(/exerciseRemoved/).textContent).toContain('Plank');
  });

  it('disables both actions while the update is running', () => {
    const onUpdate = jest.fn();
    const onLeave = jest.fn();
    render(
      <RoutineUpdateSheet
        visible
        templateName="Day 1"
        changes={changes}
        exerciseNames={{}}
        isUpdating
        onUpdate={onUpdate}
        onLeave={onLeave}
      />
    );

    expect(screen.getByTestId('routine-update-confirm').hasAttribute('disabled')).toBe(true);
    expect(screen.getByTestId('routine-update-leave').hasAttribute('disabled')).toBe(true);
    expect(screen.getByTestId('routine-update-confirm').textContent).toContain('updating');
  });

  it('renders nothing when hidden', () => {
    render(
      <RoutineUpdateSheet
        visible={false}
        templateName="Day 1"
        changes={changes}
        exerciseNames={{}}
        onUpdate={jest.fn()}
        onLeave={jest.fn()}
      />
    );

    expect(screen.queryByTestId('routine-update-confirm')).toBeNull();
  });
});
