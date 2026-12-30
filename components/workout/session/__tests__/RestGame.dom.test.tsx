import { act, render, renderHook, screen } from '@testing-library/react';

import { recordRestGameStreak } from '@/services/restGameHighscore';
import { trainingRules } from '@/utils/rules/training';

import { RestGame, useRestGameAvailable } from '../RestGame';

let mockHandedness: 'left' | 'right' | 'both' | undefined;
let mockHighscore: number | null = null;
let mockFrame: (() => void) | null = null;
let mockTap: (() => void) | null = null;
let mockSettings: Record<string, boolean> = {};
let mockReduceMotion = false;

jest.mock('@/hooks/useRestGameHighscore', () => ({
  useRestGameHighscore: () => mockHighscore,
}));
jest.mock('@/services/restGameHighscore', () => ({
  recordRestGameStreak: jest.fn(),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useIsCramped', () => ({ useIsCramped: () => false }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => mockSettings }));
jest.mock('@/hooks/useUser', () => ({
  useUser: () => ({ user: mockHandedness ? { handedness: mockHandedness } : null }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: { accent: { primary: '#000' }, text: { primary: '#000', secondary: '#000' } },
  }),
}));
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args),
}));
jest.mock('react-native-reanimated', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: { View: ({ children }: { children: React.ReactNode }) => <div>{children}</div> },
    useSharedValue: (value: unknown) => {
      const [shared] = React.useState(() => ({
        value,
        set(next: unknown) {
          this.value = next;
        },
      }));

      return shared;
    },
    useAnimatedStyle: () => ({}),
    useReducedMotion: () => mockReduceMotion,
    useFrameCallback: (callback: () => void) => {
      mockFrame = callback;
    },
  };
});
jest.mock('react-native-gesture-handler', () => ({
  Gesture: {
    Tap: () => ({
      onBegin: (handler: () => void) => {
        mockTap = handler;

        return {};
      },
    }),
  },
  GestureDetector: ({ children }: { children: React.ReactNode }) => children,
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockHighscore = null;
  mockFrame = null;
  mockTap = null;
  mockSettings = { restTimerHaptics: false, restGame: true };
  mockReduceMotion = false;
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('offers a labelled game and timing hint', () => {
  render(<RestGame />);
  expect(screen.getByRole('button', { name: 'trainingFlow.restGame.hint' })).toBeTruthy();
  expect(screen.getByText('trainingFlow.restGame.hint')).toBeTruthy();
});

test.each([
  ['left', 'row-reverse'],
  ['right', 'row'],
  ['both', 'row'],
  [undefined, 'row'],
] as const)('positions the timing target for %s handedness', (handedness, direction) => {
  mockHandedness = handedness;
  render(<RestGame />);
  const row = screen.getByTestId('rest-game-barbell').parentElement;
  expect(row?.style.flexDirection).toBe(direction);
});

test('shows the high score once it is known', () => {
  mockHighscore = 7;
  render(<RestGame />);
  expect(screen.getByText('trainingFlow.restGame.highscore')).toBeTruthy();
});

test('leaves the high score out until it has been read', () => {
  render(<RestGame />);
  expect(screen.queryByText('trainingFlow.restGame.highscore')).toBeNull();
});

test('records a perfect tap as the streak of the game', () => {
  jest.spyOn(Math, 'random').mockReturnValue(0);
  let now = 1_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  render(<RestGame />);
  act(() => mockFrame?.());

  now += trainingRules.restGame.qteMinMs;
  act(() => mockTap?.());

  expect(recordRestGameStreak).toHaveBeenCalledWith(1);
});

test('does not record a missed tap', () => {
  jest.spyOn(Math, 'random').mockReturnValue(0);
  let now = 1_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  render(<RestGame />);
  act(() => mockFrame?.());

  now += trainingRules.restGame.qteMinMs + 60_000;
  act(() => mockTap?.());

  expect(recordRestGameStreak).not.toHaveBeenCalled();
});

test.each([
  [true, {}, false, true],
  [true, { restGame: false }, false, false],
  [true, {}, true, false],
  [false, {}, false, false],
])(
  'game available when resting=%s settings=%j reduceMotion=%s',
  (resting, override, reduce, expected) => {
    mockSettings = { ...mockSettings, ...override };
    mockReduceMotion = reduce;
    const { result } = renderHook(() => useRestGameAvailable(resting));
    expect(result.current).toBe(expected);
  }
);
