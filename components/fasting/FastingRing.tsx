import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useTheme } from '@/hooks/useTheme';

const SIZE = 210;
const CENTER = SIZE / 2;
const RADIUS = 92;
const STROKE_WIDTH = 13;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

type FastingRingProps = {
  progress: number;
  elapsedLabel: string;
  caption: string;
  reached: boolean;
};

export function FastingRing({ progress, elapsedLabel, caption, reached }: FastingRingProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const clamped = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const dashOffset = CIRCUMFERENCE * (1 - clamped);
  const trackColor = theme.colors.background.tint;
  const progressColor = theme.colors.accent.primary;

  return (
    <View
      style={{ width: SIZE, height: SIZE, alignSelf: 'center' }}
      accessibilityRole="progressbar"
      accessibilityLabel={t('food.fasting.title')}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      <Svg width={SIZE} height={SIZE} fill="none">
        <Circle cx={CENTER} cy={CENTER} r={RADIUS} stroke={trackColor} strokeWidth={STROKE_WIDTH} />
        <Circle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          stroke={progressColor}
          strokeWidth={STROKE_WIDTH}
          strokeLinecap="round"
          strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${CENTER} ${CENTER})`}
        />
      </Svg>
      <View className="absolute inset-0 items-center justify-center px-4">
        <Text
          className="tabular-nums text-text-primary"
          style={{ fontSize: 38, lineHeight: 42, fontWeight: '700' }}
          testID="fasting-elapsed"
        >
          {elapsedLabel}
        </Text>
        <Text
          className={`text-center text-xs ${reached ? 'font-semibold text-accent-primary' : 'text-text-secondary'}`}
          testID="fasting-target-caption"
        >
          {caption}
        </Text>
      </View>
    </View>
  );
}
