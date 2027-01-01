/**
 * @jest-environment jsdom
 */

import { render } from '@testing-library/react';
import { createElement } from 'react';

import { LineChart } from '@/components/charts/LineChart';

type Phase = 'inside' | 'outside';

const mockChartState = {
  padding: null as { left: number; right: number; top: number; bottom: number } | null,
  lineProps: [] as Array<{ points: Array<{ x: number; y: number }> }>,
  scatterProps: [] as Array<{ points: Array<{ x: number; y: number }>; phase: Phase }>,
  hasRenderOutside: false,
  phase: 'inside' as Phase,
};

jest.mock('victory-native', () => {
  return {
    CartesianChart: (props: {
      data: Array<{ x: number; y: number }>;
      children: (args: unknown) => unknown;
      renderOutside?: (args: unknown) => unknown;
      padding: { left: number; right: number; top: number; bottom: number };
    }) => {
      mockChartState.padding = props.padding;
      mockChartState.hasRenderOutside = typeof props.renderOutside === 'function';
      const points = [...props.data]
        .sort((a, b) => a.x - b.x)
        .map((point) => ({ x: point.x, y: point.y }));
      const args = {
        points: { y: points, scatterY: [] },
        chartBounds: { left: 0, right: 100, top: 0, bottom: 100 },
      };
      mockChartState.phase = 'inside';
      const inside = props.children(args);
      mockChartState.phase = 'outside';
      const outside = props.renderOutside ? props.renderOutside(args) : null;
      return require('react').createElement('div', null, inside, outside);
    },
    Area: () => null,
    Line: (props: { points: Array<{ x: number; y: number }> }) => {
      mockChartState.lineProps.push(props);
      return null;
    },
    Scatter: (props: { points: Array<{ x: number; y: number }> }) => {
      mockChartState.scatterProps.push({ ...props, phase: mockChartState.phase });
      return null;
    },
  };
});
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: {
    View: (props: Record<string, unknown>) => require('react').createElement('div', props),
  },
  useAnimatedStyle: () => ({}),
  useSharedValue: (value: unknown) => ({ value }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatRoundedDecimal: String }),
}));
jest.mock('@/context/ChartTooltipContext', () => ({
  useChartTooltip: () => ({
    registerChart: jest.fn(),
    unregisterChart: jest.fn(),
    notifyChartActive: jest.fn(),
    tooltipPosition: 'left',
  }),
}));

const sameDayData = [
  { x: new Date(2026, 11, 1, 8).getTime(), y: 80 },
  { x: new Date(2026, 11, 1, 18).getTime(), y: 90 },
];

describe('native LineChart last point', () => {
  beforeEach(() => {
    mockChartState.padding = null;
    mockChartState.lineProps = [];
    mockChartState.scatterProps = [];
    mockChartState.hasRenderOutside = false;
    mockChartState.phase = 'inside';
  });

  it('leaves room for the last point radius and stroke like the web chart', () => {
    render(
      createElement(LineChart, {
        data: sameDayData,
        interactive: false,
        accessibilityLabel: 'Trend',
      })
    );

    expect(mockChartState.padding).toEqual({ left: 0, right: 12, top: 12, bottom: 0 });
  });

  it('draws the last point dot outside the clip at the end of the line', () => {
    render(
      createElement(LineChart, {
        data: sameDayData,
        interactive: false,
        accessibilityLabel: 'Trend',
      })
    );

    expect(mockChartState.hasRenderOutside).toBe(true);
    expect(mockChartState.lineProps).toHaveLength(1);
    const lineEnd = mockChartState.lineProps[0].points.at(-1);
    const lastDot = mockChartState.scatterProps.find((scatter) =>
      scatter.points.some((point) => point.x === lineEnd?.x && point.y === lineEnd?.y)
    );
    expect(lastDot).toBeDefined();
    expect(lastDot?.phase).toBe('outside');
  });
});
