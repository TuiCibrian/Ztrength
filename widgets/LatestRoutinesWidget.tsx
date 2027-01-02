import { HStack, Image, Link, RoundedRectangle, Spacer, Text, VStack } from '@expo/ui/swift-ui';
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
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import {
  INITIAL_LATEST_ROUTINES_SNAPSHOT,
  type LatestRoutinesWidgetSnapshot,
} from './workoutWidgetsSnapshot';

// The function body is serialized and evaluated by the widget extension, so it can only use its
// imports and its own locals: no helpers or constants from this module.
function LatestRoutinesWidget(props: LatestRoutinesWidgetSnapshot, environment: WidgetEnvironment) {
  'widget';
  const { palette } = props;
  const isSmall = environment.widgetFamily === 'systemSmall';
  const statusMessage = () => {
    if (props.state === 'private') {
      return props.privateLabel;
    }

    if (props.state === 'stale') {
      return props.refreshMessage;
    }

    return props.emptyLabel;
  };

  const message = statusMessage();

  const cardModifiers = [
    frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' }),
    padding({ all: isSmall ? 10 : 12 }),
    background(palette.card, shapes.roundedRectangle({ cornerRadius: isSmall ? 16 : 18 })),
  ];
  const readyCardModifiers = [
    frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }),
    padding({ all: isSmall ? 10 : 12 }),
    background(palette.card, shapes.roundedRectangle({ cornerRadius: isSmall ? 16 : 18 })),
  ];

  const content =
    props.state === 'ready' ? (
      <VStack alignment="leading" spacing={0} modifiers={readyCardModifiers}>
        <Text
          modifiers={[
            font({ size: isSmall ? 11 : 13, weight: 'semibold' }),
            foregroundStyle(palette.text),
            lineLimit(1),
            minimumScaleFactor(0.7),
          ]}
        >
          {props.title}
        </Text>
        <Spacer minLength={2} />
        {props.routines.map((routine, index) => (
          <VStack key={routine.templateId} alignment="leading" spacing={0}>
            {index > 0 ? (
              <RoundedRectangle
                cornerRadius={0.5}
                modifiers={[
                  foregroundStyle(palette.track),
                  frame({ maxWidth: Infinity, minHeight: 1, maxHeight: 1 }),
                ]}
              />
            ) : null}
            <HStack
              spacing={10}
              modifiers={[frame({ maxWidth: Infinity, minHeight: isSmall ? 30 : 38 })]}
            >
              <Image
                systemName="dumbbell.fill"
                size={isSmall ? 15 : 18}
                color={palette.secondary}
                modifiers={[accessibilityLabel(routine.name)]}
              />
              <Text
                modifiers={[
                  font({ size: isSmall ? 13 : 15, weight: 'medium' }),
                  foregroundStyle(palette.text),
                  lineLimit(1),
                  minimumScaleFactor(0.75),
                ]}
              >
                {routine.name}
              </Text>
              <Spacer />
              <Image
                systemName="chevron.right"
                size={isSmall ? 11 : 13}
                color={palette.secondary}
              />
            </HStack>
          </VStack>
        ))}
      </VStack>
    ) : (
      <VStack alignment="leading" spacing={0} modifiers={cardModifiers}>
        <Text
          modifiers={[
            font({ size: isSmall ? 11 : 12, weight: 'semibold' }),
            foregroundStyle(palette.secondary),
            lineLimit(1),
            minimumScaleFactor(0.7),
          ]}
        >
          {props.title}
        </Text>
        <Spacer minLength={4} />
        <Text
          modifiers={[
            font({ size: isSmall ? 13 : 15, weight: 'semibold' }),
            foregroundStyle(palette.text),
            lineLimit(2),
            minimumScaleFactor(0.8),
          ]}
        >
          {message}
        </Text>
      </VStack>
    );

  return (
    <Link
      destination={props.url}
      modifiers={[containerBackground(palette.background, 'widget'), widgetURL(props.url)]}
    >
      <HStack
        modifiers={[
          frame({ maxWidth: Infinity, maxHeight: Infinity }),
          padding({ all: isSmall ? 6 : 8 }),
        ]}
      >
        {content}
      </HStack>
    </Link>
  );
}

export default createWidget(
  'LatestRoutines',
  LatestRoutinesWidget,
  INITIAL_LATEST_ROUTINES_SNAPSHOT
);
