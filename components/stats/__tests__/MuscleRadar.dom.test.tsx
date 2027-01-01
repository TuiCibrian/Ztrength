import { render, screen } from '@testing-library/react';
import React from 'react';

import { MuscleRadar, type MuscleRadarDatum } from '@/components/stats/MuscleRadar';
import { THEMES } from '@/theme';

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    getThemePreference: jest.fn(async () => null),
    get: jest.fn(async () => null),
  },
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatDecimal: (value: number) => String(value) }),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options
        ? [key, ...Object.entries(options).map(([name, value]) => `${name}=${value}`)].join('|')
        : key,
  }),
}));
jest.mock('react-native-svg', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const element =
    (tag: string) =>
    ({ children, ...props }: Record<string, unknown>) =>
      createElement(tag, props, children as never);

  return {
    Line: element('line'),
    Polygon: element('polygon'),
    Svg: element('svg'),
    Text: element('text'),
  };
});

const data: MuscleRadarDatum[] = [
  { key: 'chest', label: 'Chest', value: 5, previous: 2 },
  { key: 'back', label: 'Back', value: 3, previous: 1 },
  { key: 'shoulders', label: 'Shoulders', value: 2, previous: 1 },
  { key: 'legs', label: 'Legs', value: 4, previous: 5 },
  { key: 'arms', label: 'Arms', value: 1, previous: 1 },
  { key: 'abs', label: 'Abs', value: 0, previous: 0 },
];

describe('MuscleRadar', () => {
  it('draws the current period filled and the previous period dashed', () => {
    const { container } = render(<MuscleRadar data={data} />);
    const polygons = [...container.querySelectorAll('polygon')];

    expect(polygons).toHaveLength(6);
    const previous = polygons.find((polygon) => polygon.getAttribute('stroke-dasharray') === '4 3');
    const current = polygons.find((polygon) => polygon.getAttribute('fill-opacity') === '0.18');
    expect(previous).toBeTruthy();
    expect(current).toBeTruthy();
    expect(previous?.getAttribute('fill')).toBe('none');
    expect(current?.getAttribute('stroke')).toBe(THEMES['kinetic-depth'].colors.accent.primary);
  });

  it('gives screen readers a text alternative with every muscle and value', () => {
    const { container } = render(<MuscleRadar data={data} />);
    const radar = screen.getByTestId('muscle-radar');
    const label = radar.getAttribute('aria-label') ?? '';

    expect(radar.getAttribute('role')).toBe('img');
    expect(label).toContain('stats.radar.a11y');
    for (const item of data) {
      expect(label).toContain(`muscle=${item.label}`);
    }
    expect(label).toContain('value=5');
    expect(label).toContain('previous=2');
    expect(container.querySelectorAll('text')).toHaveLength(6);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('omits the dashed shape and the previous wording without a previous period', () => {
    const currentOnly = data.map(({ key, label, value }) => ({ key, label, value }));
    const { container } = render(<MuscleRadar data={currentOnly} />);
    const polygons = [...container.querySelectorAll('polygon')];

    expect(polygons).toHaveLength(5);
    expect(polygons.some((polygon) => polygon.getAttribute('stroke-dasharray') === '4 3')).toBe(
      false
    );
    const label = screen.getByTestId('muscle-radar').getAttribute('aria-label') ?? '';
    expect(label).toContain('stats.radar.a11yEntry|');
    expect(label).not.toContain('a11yEntryPrevious');
  });

  it('draws only the grid when every value is zero', () => {
    const zeros = data.map(({ key, label }) => ({ key, label, value: 0, previous: 0 }));
    const { container } = render(<MuscleRadar data={zeros} />);
    const polygons = [...container.querySelectorAll('polygon')];

    expect(polygons).toHaveLength(4);
    expect(polygons.every((polygon) => polygon.getAttribute('fill') === 'none')).toBe(true);
    expect(screen.getByTestId('muscle-radar')).toBeTruthy();
  });
});
