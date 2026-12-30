import { View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { useTheme } from '@/hooks/useTheme';
import { barbellDrop, BENCH_SEGMENTS } from '@/utils/restGame/barbellLift';

const PLATE_HEIGHT_SHARE = 0.44;
const PLATE_WIDTH = 10;
const SMALL_PLATE_SHARE = 0.7;
const BAR_THICKNESS = 5;

type RestGameBarbellProps = {
  clock: SharedValue<number>;
  height: number;
};

export function RestGameBarbell({ clock, height }: RestGameBarbellProps) {
  const theme = useTheme();
  const plateHeight = height * PLATE_HEIGHT_SHARE;
  const travel = height - plateHeight;
  const plate = (share: number) => (
    <View
      style={{
        width: PLATE_WIDTH,
        height: plateHeight * share,
        borderRadius: 3,
        backgroundColor: theme.colors.text.primary,
      }}
    />
  );

  const liftStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: barbellDrop(clock.value, BENCH_SEGMENTS) * travel }],
  }));

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="rest-game-barbell"
      style={{ width: height, height }}
    >
      <Animated.View
        style={[{ flexDirection: 'row', alignItems: 'center', height: plateHeight }, liftStyle]}
      >
        {plate(SMALL_PLATE_SHARE)}
        <View style={{ width: 2 }} />
        {plate(1)}
        <View
          style={{
            flex: 1,
            height: BAR_THICKNESS,
            backgroundColor: theme.colors.text.secondary,
          }}
        />
        {plate(1)}
        <View style={{ width: 2 }} />
        {plate(SMALL_PLATE_SHARE)}
      </Animated.View>
    </View>
  );
}
