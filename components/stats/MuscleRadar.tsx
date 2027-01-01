import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Line, Polygon, Svg, Text as SvgText } from 'react-native-svg';

import { DECORATIVE_SVG_PROPS } from '@/components/decorativeSvgProps';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';

export type MuscleRadarDatum = {
  key: string;
  label: string;
  value: number;
  previous?: number;
};

type MuscleRadarProps = {
  data: readonly MuscleRadarDatum[];
  size?: number;
  testID?: string;
};

const GRID_LEVELS = [0.25, 0.5, 0.75, 1];

function vertex(cx: number, cy: number, radius: number, index: number, count: number) {
  const angle = ((-90 + (index * 360) / count) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(angle),
    y: cy + radius * Math.sin(angle),
  };
}

function polygonPoints(cx: number, cy: number, radius: number, count: number): string {
  return Array.from({ length: count }, (_, index) => vertex(cx, cy, radius, index, count))
    .map((point) => `${point.x},${point.y}`)
    .join(' ');
}

function labelAnchor(index: number, count: number): 'start' | 'middle' | 'end' {
  const angle = -90 + (index * 360) / count;
  if (angle > -60 && angle < 60) {
    return 'start';
  }

  if (angle > 120 || angle < -120) {
    return 'end';
  }

  return 'middle';
}

export function muscleRadarAccessibilityLabel(
  data: readonly MuscleRadarDatum[],
  t: TFunction,
  formatDecimal: (value: number, fractionDigits: number) => string
): string {
  const entries = data.map((item) => {
    const value = formatDecimal(item.value, 1);
    if (item.previous === undefined) {
      return t('stats.radar.a11yEntry', { muscle: item.label, value });
    }

    return t('stats.radar.a11yEntryPrevious', {
      muscle: item.label,
      value,
      previous: formatDecimal(item.previous, 1),
    });
  });

  return `${t('stats.radar.a11y')}: ${entries.join('; ')}`;
}

export function MuscleRadar({ data, size = 280, testID = 'muscle-radar' }: MuscleRadarProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatDecimal } = useFormatAppNumber();
  const count = data.length;
  const accessibilityLabel = muscleRadarAccessibilityLabel(data, t, formatDecimal);
  if (count === 0) {
    return null;
  }

  const cx = size / 2;
  const cy = size / 2;
  const maxRadius = size * 0.27;
  const labelRadius = maxRadius + size * 0.055;
  const labelFontSize = Math.max(theme.typography.fontSize.xxs, Math.round(size * 0.045));
  const maxValue = Math.max(0, ...data.map((item) => Math.max(item.value, item.previous ?? 0)));
  const hasPrevious = data.some((item) => item.previous !== undefined);
  const accent = theme.colors.accent.primary;
  const gridColor = theme.colors.border.default;
  const previousColor = theme.colors.text.tertiary;
  const labelColor = theme.colors.text.secondary;

  const currentPoints =
    maxValue > 0
      ? data
          .map((item, index) => {
            const radius = (Math.max(0, item.value) / maxValue) * maxRadius;
            return vertex(cx, cy, radius, index, count);
          })
          .map((point) => `${point.x},${point.y}`)
          .join(' ')
      : null;

  const previousPoints =
    maxValue > 0 && hasPrevious
      ? data
          .map((item, index) => {
            const radius = (Math.max(0, item.previous ?? 0) / maxValue) * maxRadius;
            return vertex(cx, cy, radius, index, count);
          })
          .map((point) => `${point.x},${point.y}`)
          .join(' ')
      : null;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={{ width: size, height: size, alignSelf: 'center' }}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${size} ${size}`} {...DECORATIVE_SVG_PROPS}>
        {GRID_LEVELS.map((level) => (
          <Polygon
            key={level}
            points={polygonPoints(cx, cy, maxRadius * level, count)}
            fill="none"
            stroke={gridColor}
            strokeWidth={1}
          />
        ))}
        {Array.from({ length: count }, (_, index) => {
          const point = vertex(cx, cy, maxRadius, index, count);
          return (
            <Line
              key={`axis-${index}`}
              x1={cx}
              y1={cy}
              x2={point.x}
              y2={point.y}
              stroke={gridColor}
              strokeWidth={1}
            />
          );
        })}
        {previousPoints ? (
          <Polygon
            points={previousPoints}
            fill="none"
            stroke={previousColor}
            strokeWidth={1.5}
            strokeDasharray="4 3"
            strokeLinejoin="round"
          />
        ) : null}
        {currentPoints ? (
          <Polygon
            points={currentPoints}
            fill={accent}
            fillOpacity={0.18}
            stroke={accent}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        ) : null}
        {data.map((item, index) => {
          const point = vertex(cx, cy, labelRadius, index, count);
          return (
            <SvgText
              key={item.key}
              x={point.x}
              y={point.y}
              fill={labelColor}
              fontSize={labelFontSize}
              fontWeight="600"
              textAnchor={labelAnchor(index, count)}
              alignmentBaseline="middle"
            >
              {item.label}
            </SvgText>
          );
        })}
      </Svg>
    </View>
  );
}
