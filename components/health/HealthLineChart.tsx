import { View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { DECORATIVE_SVG_PROPS } from '@/components/decorativeSvgProps';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useTheme } from '@/hooks/useTheme';
import {
  healthChartLabelIndices,
  type HealthChartPoint,
  healthChartScale,
} from '@/utils/healthReadings';

const CHART_HEIGHT = 132;
const FALLBACK_WIDTH = 284;
const PLOT_TOP = 12;
const PLOT_BOTTOM = 106;
const PLOT_LEFT = 34;
const PLOT_RIGHT_GAP = 12;
const X_LABEL_Y = 130;

type HealthLineChartProps = {
  points: readonly HealthChartPoint[];
  formatValue: (value: number) => string;
  formatXLabel: (measuredAt: number, timezone?: string) => string;
  accessibilityLabel: string;
  testID?: string;
};

export function HealthLineChart({
  points,
  formatValue,
  formatXLabel,
  accessibilityLabel,
  testID,
}: HealthLineChartProps) {
  const theme = useTheme();
  const { width: measuredWidth, onLayout } = useMeasuredWidth();
  const width = measuredWidth ?? FALLBACK_WIDTH;
  const scale = healthChartScale(points.map((point) => point.value));
  if (!scale || points.length === 0) {
    return null;
  }

  const plotLeft = PLOT_LEFT;
  const plotRight = Math.max(plotLeft + 1, width - PLOT_RIGHT_GAP);
  const span = Math.max(1, scale.max - scale.min);
  const xOf = (index: number) =>
    points.length === 1
      ? (plotLeft + plotRight) / 2
      : plotLeft + ((plotRight - plotLeft) * index) / (points.length - 1);
  const yOf = (value: number) =>
    PLOT_BOTTOM - ((value - scale.min) / span) * (PLOT_BOTTOM - PLOT_TOP);
  const coordinates = points.map((point, index) => ({
    measuredAt: point.measuredAt,
    timezone: point.timezone,
    x: xOf(index),
    y: yOf(point.value),
  }));
  const polyline = coordinates.map((point) => `${point.x},${point.y}`).join(' ');
  const last = coordinates[coordinates.length - 1];
  const xIndices = healthChartLabelIndices(points);

  return (
    <View
      onLayout={onLayout}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      <Svg
        {...DECORATIVE_SVG_PROPS}
        width="100%"
        height={CHART_HEIGHT}
        viewBox={`0 0 ${width} ${CHART_HEIGHT}`}
      >
        {scale.ticks.map((tick) => (
          <Line
            key={`grid-${tick}`}
            x1={plotLeft}
            x2={plotRight}
            y1={yOf(tick)}
            y2={yOf(tick)}
            stroke={theme.colors.border.light}
            strokeWidth={1}
          />
        ))}
        {scale.ticks.map((tick) => (
          <SvgText
            key={`tick-${tick}`}
            x={0}
            y={yOf(tick) + 4}
            fill={theme.colors.text.secondary}
            fontSize={11}
          >
            {formatValue(tick)}
          </SvgText>
        ))}
        {points.length > 1 ? (
          <Polyline
            points={polyline}
            fill="none"
            stroke={theme.colors.text.primary}
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null}
        <Circle cx={last.x} cy={last.y} r={4.5} fill={theme.colors.text.primary} />
        {xIndices.map((index) => {
          const coordinate = coordinates[index];
          const anchor = points.length > 1 && index === points.length - 1 ? 'end' : 'middle';
          return (
            <SvgText
              key={`x-${index}`}
              x={coordinate.x}
              y={X_LABEL_Y}
              fill={theme.colors.text.secondary}
              fontSize={11}
              textAnchor={anchor}
            >
              {formatXLabel(coordinate.measuredAt, coordinate.timezone)}
            </SvgText>
          );
        })}
      </Svg>
    </View>
  );
}
