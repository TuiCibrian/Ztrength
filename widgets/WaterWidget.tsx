import {
  HStack,
  Image,
  Link,
  ProgressView,
  RoundedRectangle,
  Spacer,
  Text,
  VStack,
  ZStack,
} from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  padding,
  shapes,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { INITIAL_WATER_SNAPSHOT, type WaterWidgetSnapshot } from './waterWidgetSnapshot';

// The function body is serialized and evaluated by the widget extension, so it can only use its
// imports and its own locals: no helpers or constants from this module.
function WaterWidget(props: WaterWidgetSnapshot, environment: WidgetEnvironment) {
  'widget';
  const { palette } = props;
  const isSmall = environment.widgetFamily === 'systemSmall';
  const plusSize = isSmall ? 36 : 44;
  const dropSize = isSmall ? 20 : 28;
  const drunkMl = Number.isFinite(props.drunkMl) ? Math.max(0, props.drunkMl) : 0;
  const goalMl = Number.isFinite(props.goalMl) ? Math.max(0, props.goalMl) : 0;
  const progress = goalMl > 0 ? Math.min(1, Math.max(0, drunkMl / goalMl)) : 0;

  const formatVolume = (value: number) => {
    const amount = Number.isFinite(value) ? Math.max(0, value) : 0;
    const formatDecimal = (input: number, digits: number) => {
      const factor = Math.pow(10, digits);
      const rounded = Math.round(input * factor) / factor;
      let text = rounded.toFixed(digits);
      if (digits > 0) {
        let end = text.length;
        while (end > 0 && text.charAt(end - 1) === '0') {
          end -= 1;
        }

        if (end > 0 && text.charAt(end - 1) === '.') {
          end -= 1;
        }

        text = text.slice(0, end);
      }

      return text.replace('.', props.decimalSeparator);
    };

    if (props.units === 'imperial') {
      return `${formatDecimal(amount / 29.5735295625, 1)} fl oz`;
    }

    if (amount >= 1000) {
      return `${formatDecimal(amount / 1000, 2)} l`;
    }

    return `${formatDecimal(amount, 0)} ml`;
  };

  const drunkText = (size: number) => (
    <Text
      modifiers={[
        font({ size, weight: 'bold', design: 'rounded' }),
        foregroundStyle(palette.text),
        lineLimit(1),
        minimumScaleFactor(0.6),
      ]}
    >
      {formatVolume(drunkMl)}
    </Text>
  );

  const goalText = (size: number) => (
    <Text
      modifiers={[
        font({ size, weight: 'medium' }),
        foregroundStyle(palette.secondary),
        lineLimit(1),
        minimumScaleFactor(0.6),
      ]}
    >
      {props.goalLabel}
    </Text>
  );

  const plus = (
    <ZStack alignment="center" modifiers={[frame({ width: plusSize, height: plusSize })]}>
      <RoundedRectangle
        cornerRadius={plusSize / 2}
        modifiers={[foregroundStyle(palette.text), frame({ width: plusSize, height: plusSize })]}
      />
      <Image
        systemName="plus"
        size={isSmall ? 16 : 22}
        color={palette.background}
        modifiers={[accessibilityLabel(props.addLabel)]}
      />
    </ZStack>
  );

  const cardModifiers = [
    frame({ maxWidth: Infinity, maxHeight: Infinity }),
    padding({ all: isSmall ? 10 : 12 }),
    background(palette.card, shapes.roundedRectangle({ cornerRadius: isSmall ? 16 : 18 })),
  ];

  const stale = (
    <VStack
      alignment="leading"
      spacing={4}
      modifiers={[
        frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' }),
        padding({ all: 12 }),
      ]}
    >
      <HStack spacing={8}>
        <Image
          systemName="drop.fill"
          size={18}
          color={palette.water}
          modifiers={[accessibilityLabel(props.dropLabel)]}
        />
        <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(palette.accent)]}>
          {props.dropLabel}
        </Text>
      </HStack>
      <Spacer />
      <Text
        modifiers={[
          font({ size: 15, weight: 'semibold', design: 'rounded' }),
          foregroundStyle(palette.text),
        ]}
      >
        {props.refreshMessage}
      </Text>
    </VStack>
  );

  const smallContent = (
    <HStack modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity }), padding({ all: 8 })]}>
      <VStack
        alignment="leading"
        spacing={8}
        modifiers={[
          frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' }),
          ...cardModifiers,
        ]}
      >
        <HStack spacing={8}>
          <Image
            systemName="drop.fill"
            size={dropSize}
            color={palette.water}
            modifiers={[accessibilityLabel(props.dropLabel)]}
          />
          <VStack alignment="leading" spacing={1}>
            {drunkText(18)}
            {goalText(11)}
          </VStack>
          <Spacer />
        </HStack>
        <HStack spacing={8} modifiers={[frame({ maxWidth: Infinity })]}>
          <ProgressView
            value={progress}
            modifiers={[tint(palette.water), frame({ maxWidth: Infinity })]}
          />
          {plus}
        </HStack>
      </VStack>
    </HStack>
  );

  const mediumContent = (
    <HStack modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity }), padding({ all: 8 })]}>
      <HStack spacing={12} modifiers={cardModifiers}>
        <Image
          systemName="drop.fill"
          size={dropSize}
          color={palette.water}
          modifiers={[accessibilityLabel(props.dropLabel)]}
        />
        <VStack
          alignment="leading"
          spacing={4}
          modifiers={[frame({ maxWidth: Infinity, alignment: 'leading' })]}
        >
          <HStack spacing={5} alignment="lastTextBaseline">
            {drunkText(22)}
            {goalText(13)}
          </HStack>
          <ProgressView value={progress} modifiers={[tint(palette.water)]} />
        </VStack>
        {plus}
      </HStack>
    </HStack>
  );

  let content = mediumContent;
  if (props.state === 'stale') {
    content = stale;
  } else if (isSmall) {
    content = smallContent;
  }

  return (
    <Link
      destination={props.url}
      modifiers={[containerBackground(palette.background, 'widget'), widgetURL(props.url)]}
    >
      {content}
    </Link>
  );
}

export default createWidget('Water', WaterWidget, INITIAL_WATER_SNAPSHOT);
