import Svg, { Path } from 'react-native-svg';

import type { ContainerDrawing } from '@/utils/water/rules';

const ICON_PATHS: Record<ContainerDrawing, string[]> = {
  glass: ['M5 3h14l-2 18H7z', 'M6 10h12'],
  bottle: ['M10 2h4v4l2 3v12H8V9l2-3z', 'M8 13h8'],
  flask: [
    'M8.5 2h7v4h-7z',
    'M7 6h10v13a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3z',
    'M7 11h10',
    'M17 12h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2',
  ],
};

type WaterContainerIconProps = {
  drawing: ContainerDrawing;
  size: number;
  color: string;
  strokeWidth?: number;
};

export function WaterContainerIcon({
  drawing,
  size,
  color,
  strokeWidth = 2,
}: WaterContainerIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {ICON_PATHS[drawing].map((path) => (
        <Path
          key={path}
          d={path}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}

type WaterGlassProps = {
  fill: number;
  filledColor: string;
  emptyColor: string;
  width?: number;
  height?: number;
};

export function WaterGlass({
  fill,
  filledColor,
  emptyColor,
  width = 30,
  height = 37,
}: WaterGlassProps) {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(fill) ? fill : 0));
  const isFilled = clamped > 0;
  return (
    <Svg width={width} height={height} viewBox="0 0 30 37" fill="none">
      {isFilled ? (
        <Path d="M5.2 11h19.6L23 33H7z" fill={filledColor} fillOpacity={clamped} />
      ) : null}
      <Path
        d="M3.5 3h23L24 34H6z"
        stroke={isFilled ? filledColor : emptyColor}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </Svg>
  );
}
