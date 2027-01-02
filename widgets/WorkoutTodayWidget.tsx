import { HStack, Link, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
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
  INITIAL_WORKOUT_TODAY_SNAPSHOT,
  type WorkoutTodayWidgetSnapshot,
} from './workoutWidgetsSnapshot';

// The function body is serialized and evaluated by the widget extension, so it can only use its
// imports and its own locals: no helpers or constants from this module.
function WorkoutTodayWidget(props: WorkoutTodayWidgetSnapshot, environment: WidgetEnvironment) {
  'widget';
  const { palette } = props;
  const isSmall = environment.widgetFamily === 'systemSmall';
  const titleSize = isSmall ? 11 : 12;
  const nameSize = isSmall ? 16 : 19;
  const startSize = isSmall ? 12 : 14;
  const statusMessage = () => {
    if (props.state === 'private') {
      return props.privateLabel;
    }

    if (props.state === 'expired') {
      return props.dayChangedMessage;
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

  const content =
    props.state === 'ready' ? (
      <VStack alignment="leading" spacing={0} modifiers={cardModifiers}>
        <Text
          modifiers={[
            font({ size: titleSize, weight: 'semibold' }),
            foregroundStyle(palette.secondary),
            lineLimit(1),
            minimumScaleFactor(0.7),
          ]}
        >
          {props.title}
        </Text>
        <Spacer minLength={4} />
        <HStack spacing={8} modifiers={[frame({ maxWidth: Infinity })]}>
          <Text
            modifiers={[
              font({ size: nameSize, weight: 'bold' }),
              foregroundStyle(palette.text),
              lineLimit(1),
              minimumScaleFactor(0.6),
            ]}
          >
            {props.workoutName}
          </Text>
          <Spacer />
          <Text
            modifiers={[
              font({ size: startSize, weight: 'bold' }),
              foregroundStyle(palette.background),
              lineLimit(1),
              padding({ horizontal: isSmall ? 10 : 13, vertical: isSmall ? 6 : 8 }),
              background(palette.text, shapes.roundedRectangle({ cornerRadius: 9 })),
            ]}
          >
            {props.startLabel}
          </Text>
        </HStack>
      </VStack>
    ) : (
      <VStack alignment="leading" spacing={0} modifiers={cardModifiers}>
        <Text
          modifiers={[
            font({ size: titleSize, weight: 'semibold' }),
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

export default createWidget('WorkoutToday', WorkoutTodayWidget, INITIAL_WORKOUT_TODAY_SNAPSHOT);
