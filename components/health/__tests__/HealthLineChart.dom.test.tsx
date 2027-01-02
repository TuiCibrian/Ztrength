import { render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { HealthLineChart } from '@/components/health/HealthLineChart';

const mockSvgProps = jest.fn();

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useMeasuredWidth', () => ({
  useMeasuredWidth: () => ({ width: 284, fontScale: 1, onLayout: jest.fn() }),
}));
jest.mock('@/components/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({
      children,
      textAnchor,
      ...props
    }: { children?: ReactNode; textAnchor?: string } & Record<string, unknown>) => {
      if (tag === 'svg') {
        mockSvgProps(props);
      }

      return require('react').createElement(
        tag,
        { ...props, ...(textAnchor !== undefined ? { 'data-anchor': textAnchor } : {}) },
        children
      );
    };

  return {
    __esModule: true,
    default: host('svg'),
    Circle: host('circle'),
    Line: host('line'),
    Polyline: host('polyline'),
    Text: host('text'),
  };
});

const point = (day: number, hour: number, value: number) => ({
  measuredAt: new Date(2026, 11, day, hour).getTime(),
  value,
});

describe('HealthLineChart', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('hides the svg from assistive tech with the shared decorative props', () => {
    render(
      <HealthLineChart
        points={[point(31, 8, 120)]}
        formatValue={String}
        formatXLabel={(measuredAt) => String(new Date(measuredAt).getDate())}
        accessibilityLabel="Blood pressure chart"
      />
    );

    const props = mockSvgProps.mock.calls[0][0] as Record<string, unknown>;
    expect(props['aria-hidden']).toBe(true);
    expect('accessible' in props).toBe(false);
  });

  it('labels each day once when there are several readings on one day', () => {
    const { container } = render(
      <HealthLineChart
        points={[point(28, 8, 120), point(28, 20, 118), point(29, 8, 122), point(30, 8, 121)]}
        formatValue={String}
        formatXLabel={(measuredAt) => String(new Date(measuredAt).getDate())}
        accessibilityLabel="Blood pressure chart"
      />
    );

    const labels = Array.from(container.querySelectorAll('text[data-anchor]')).map(
      (node) => node.textContent
    );
    expect(labels).toEqual(['28', '29', '30']);
  });

  it('shows one label for a series of readings from the same day', () => {
    const { container } = render(
      <HealthLineChart
        points={[point(28, 7, 120), point(28, 9, 121), point(28, 12, 119), point(28, 18, 118)]}
        formatValue={String}
        formatXLabel={(measuredAt) => String(new Date(measuredAt).getDate())}
        accessibilityLabel="Blood pressure chart"
      />
    );

    const labels = Array.from(container.querySelectorAll('text[data-anchor]')).map(
      (node) => node.textContent
    );
    expect(labels).toEqual(['28']);
  });
});
