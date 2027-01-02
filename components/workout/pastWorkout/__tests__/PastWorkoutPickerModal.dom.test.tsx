/**
 * @jest-environment jsdom
 */
import { render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { PastWorkoutPickerModal } from '@/components/workout/pastWorkout/PastWorkoutPickerModal';
import { PastWorkoutService } from '@/database/services/PastWorkoutService';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ visible, children }: { visible: boolean; children?: ReactNode }) =>
    visible ? <div>{children}</div> : null,
}));
jest.mock('@/components/theme/EmptyStateCard', () => ({
  EmptyStateCard: () => <div />,
}));
jest.mock('@/components/theme/ErrorStateCard', () => ({
  ErrorStateCard: () => <div />,
}));
jest.mock('@/components/theme/ListGroup', () => ({
  ListGroup: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/ListRow', () => ({
  ListRow: ({
    variant,
    title,
    onPress,
    testID,
  }: {
    variant?: string;
    title: string;
    onPress?: () => void;
    testID?: string;
  }) => (
    <button type="button" data-testid={testID} data-variant={variant} onClick={onPress}>
      {title}
    </button>
  ),
}));
jest.mock('@/database/services/PastWorkoutService', () => ({
  PastWorkoutService: {
    listRoutineCandidates: jest.fn(),
    listRepeatCandidates: jest.fn(),
  },
}));

const listRoutineCandidates = jest.mocked(PastWorkoutService.listRoutineCandidates);
const listRepeatCandidates = jest.mocked(PastWorkoutService.listRepeatCandidates);

describe('PastWorkoutPickerModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    listRoutineCandidates.mockResolvedValue([
      { id: 't1', name: 'Push A', exerciseCount: 3 },
      { id: 't2', name: 'Pull A', exerciseCount: 2 },
    ]);
    listRepeatCandidates.mockResolvedValue([
      {
        id: 'w1',
        name: 'Old push',
        startedAt: new Date(2026, 10, 3, 18).getTime(),
        completedAt: new Date(2026, 10, 3, 19).getTime(),
        exerciseCount: 3,
      },
    ]);
  });

  it('draws routine picker rows as grouped rows inside one card', async () => {
    render(
      <PastWorkoutPickerModal
        visible
        mode="routine"
        onClose={jest.fn()}
        onSelectTemplate={jest.fn()}
        onSelectWorkout={jest.fn()}
      />
    );

    await waitFor(() => expect(screen.getByTestId('past-workout-template-t1')).toBeTruthy());
    expect(screen.getByTestId('past-workout-template-t1').getAttribute('data-variant')).toBe(
      'grouped'
    );
    expect(screen.getByTestId('past-workout-template-t2').getAttribute('data-variant')).toBe(
      'grouped'
    );
  });

  it('draws history picker rows as grouped rows inside one card', async () => {
    render(
      <PastWorkoutPickerModal
        visible
        mode="workout"
        onClose={jest.fn()}
        onSelectTemplate={jest.fn()}
        onSelectWorkout={jest.fn()}
      />
    );

    await waitFor(() => expect(screen.getByTestId('past-workout-repeat-w1')).toBeTruthy());
    expect(screen.getByTestId('past-workout-repeat-w1').getAttribute('data-variant')).toBe(
      'grouped'
    );
  });
});
