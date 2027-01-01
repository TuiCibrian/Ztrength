import { render, screen } from '@testing-library/react';

import BodyHighlighter from '@/components/BodyHighlighter.web';
import type { MuscleSlug } from '@/utils/muscleGroupMapping';

let mockBodies: Array<Record<string, unknown>> = [];

jest.mock('@mjcdev/react-body-highlighter', () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => {
    mockBodies.push(props);
    return require('react').createElement('div', {
      'data-testid': `body-${String(props.side)}`,
    });
  },
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
    t: (key: string) => key,
  }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));

describe('BodyHighlighter per-muscle colours', () => {
  beforeEach(() => {
    mockBodies = [];
  });

  it('gives each muscle its own colour and the matching colour index', () => {
    const slugColors = new Map<MuscleSlug, string>([
      ['chest', '#ff0000'],
      ['triceps', '#00ff00'],
    ]);

    render(<BodyHighlighter slugColors={slugColors} />);

    expect(mockBodies).toHaveLength(2);
    for (const body of mockBodies) {
      expect(body.colors).toEqual(['#ff0000', '#00ff00']);
      expect(body.data).toEqual([
        { slug: 'chest', intensity: 1, color: '#ff0000' },
        { slug: 'triceps', intensity: 2, color: '#00ff00' },
      ]);
    }
  });

  it('keeps the accent shades for existing users who pass muscle groups', () => {
    render(<BodyHighlighter muscleGroups={['chest']} />);

    expect(mockBodies).toHaveLength(2);
    expect(mockBodies[0].data).toEqual([{ slug: 'chest', intensity: 1 }]);
    expect(mockBodies[0].colors).toHaveLength(3);
  });

  it('shows the empty message when there is nothing to colour', () => {
    render(<BodyHighlighter />);

    expect(screen.getByText('workoutDetail.noMuscleData')).toBeTruthy();
    expect(mockBodies).toHaveLength(0);
  });
});
