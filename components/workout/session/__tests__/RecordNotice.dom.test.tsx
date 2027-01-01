import { render, screen } from '@testing-library/react';

import { RecordNotice } from '@/components/workout/session/RecordNotice';
import type { SetRecord } from '@/utils/exerciseRecords';

let mockReduceMotion = false;
const mockAnimatedView = jest.fn();
const mockCreate = require('react').createElement as (
  type: string,
  props: Record<string, unknown>,
  children: unknown
) => unknown;

jest.mock('react-native-reanimated', () => {
  return {
    __esModule: true,
    default: {
      View: (props: Record<string, unknown>) => {
        mockAnimatedView(props);

        return mockCreate(
          'div',
          {
            'data-testid': props.testID,
            'data-entering': props.entering ? 'yes' : 'no',
            role: props.accessibilityRole,
            'aria-live': props.accessibilityLiveRegion,
          },
          props.children
        );
      },
    },
    FadeIn: { duration: () => 'fade-in' },
    FadeOut: { duration: () => 'fade-out' },
    useReducedMotion: () => mockReduceMotion,
  };
});

jest.mock('lucide-react-native', () => ({ Trophy: () => null }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    skin: { relief: null, plateOffset: { md: 0 } },
    iconSize: { lg: 20 },
    zIndex: { overlay: 30 },
    colors: { accent: { primary: '#0a0' } },
  }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number) => String(value),
  }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      if (key === 'workoutSession.record.title') {
        return `Record: ${String(options?.value)}`;
      }

      if (key === 'workoutSession.record.weight') {
        return `Heaviest in ${String(options?.exercise)}. Before, ${String(options?.previous)}.`;
      }

      if (key === 'workoutSession.record.least_help') {
        return `Less help in ${String(options?.exercise)}. Before, ${String(options?.previous)}.`;
      }

      if (key === 'workoutSession.kg') {
        return 'kg';
      }

      if (key === 'workoutSession.repsShort') {
        return 'reps';
      }

      return key;
    },
  }),
}));

const weightRecord: SetRecord = {
  setId: 's1',
  kind: 'weight',
  kinds: ['weight'],
  typedValue: 10,
  previousValue: 5,
  newSet: { weight: 10, reps: 8 },
  previousSet: { weight: 5, reps: 8 },
  previousDate: 1,
  trackingType: 'bodyweight_weighted',
};

const helpRecord: SetRecord = {
  ...weightRecord,
  kind: 'least_help',
  typedValue: 20,
  previousValue: 30,
  newSet: { weight: 20, reps: 8 },
  previousSet: { weight: 30, reps: 8 },
  trackingType: 'bodyweight_assisted',
};

describe('RecordNotice', () => {
  beforeEach(() => {
    mockReduceMotion = false;
    mockAnimatedView.mockClear();
  });

  it('shows the typed added weight and lets touches through to the list', () => {
    render(<RecordNotice record={weightRecord} exerciseName="Pull-up" units="metric" />);

    const notice = screen.getByTestId('record-notice');
    expect(notice.getAttribute('role')).toBe('alert');
    expect(notice.getAttribute('aria-live')).toBe('polite');
    expect(screen.getByText('Record: +10 kg')).toBeTruthy();
    expect(screen.getByText('Heaviest in Pull-up. Before, +5 kg.')).toBeTruthy();
    expect(mockAnimatedView).toHaveBeenCalledWith(
      expect.objectContaining({ pointerEvents: 'none', entering: 'fade-in' })
    );
  });

  it('shows the typed help with a minus sign', () => {
    render(<RecordNotice record={helpRecord} exerciseName="Assisted dip" units="metric" />);

    expect(screen.getByText('Record: -20 kg')).toBeTruthy();
    expect(screen.getByText('Less help in Assisted dip. Before, -30 kg.')).toBeTruthy();
  });

  it('still shows the notice without motion when reduced motion is on', () => {
    mockReduceMotion = true;
    render(<RecordNotice record={weightRecord} exerciseName="Pull-up" units="metric" />);

    expect(screen.getByTestId('record-notice').textContent).toContain('Record: +10 kg');
    expect(mockAnimatedView).not.toHaveBeenCalled();
  });
});
