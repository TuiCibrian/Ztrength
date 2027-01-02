import { HStack, Link, RoundedRectangle, Spacer, Text, VStack } from '@expo/ui/swift-ui';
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
  INITIAL_WEEKLY_WORKOUTS_SNAPSHOT,
  type WeeklyWorkoutsWidgetSnapshot,
} from './workoutWidgetsSnapshot';

// The function body is serialized and evaluated by the widget extension, so it can only use its
// imports and its own locals: no helpers or constants from this module.
function WeeklyWorkoutsWidget(props: WeeklyWorkoutsWidgetSnapshot, environment: WidgetEnvironment) {
  'widget';
  const { palette } = props;
  const isSmall = environment.widgetFamily === 'systemSmall';
  const maxBarHeight = isSmall ? 60 : 86;
  const statusMessage = () => {
    if (props.state === 'private') {
      return props.privateLabel;
    }

    if (props.state === 'expired') {
      return props.dayChangedMessage;
    }

    return props.refreshMessage;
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
      <VStack alignment="leading" spacing={isSmall ? 6 : 8} modifiers={readyCardModifiers}>
        <HStack modifiers={[frame({ maxWidth: Infinity })]}>
          <Text
            modifiers={[
              font({ size: isSmall ? 11 : 13, weight: 'semibold' }),
              foregroundStyle(palette.text),
              lineLimit(1),
              minimumScaleFactor(0.6),
            ]}
          >
            {props.title}
          </Text>
          <Spacer />
          <Text
            modifiers={[
              font({ size: isSmall ? 11 : 12, weight: 'semibold' }),
              foregroundStyle(palette.secondary),
              lineLimit(1),
              minimumScaleFactor(0.7),
            ]}
          >
            {props.streakLabel}
          </Text>
        </HStack>
        <VStack alignment="leading" spacing={0} modifiers={[frame({ maxWidth: Infinity })]}>
          <HStack
            alignment="bottom"
            spacing={isSmall ? 3 : 4}
            modifiers={[
              frame({
                maxWidth: Infinity,
                minHeight: maxBarHeight,
                maxHeight: maxBarHeight,
                alignment: 'bottom',
              }),
            ]}
          >
            {props.weeks.map((week, index) => {
              const fraction = Number.isFinite(week.fraction)
                ? Math.min(1, Math.max(0, week.fraction))
                : 0;
              const barHeight = fraction > 0 ? Math.max(4, Math.round(fraction * maxBarHeight)) : 2;
              return (
                <RoundedRectangle
                  key={`week-${index}`}
                  cornerRadius={3}
                  modifiers={[
                    foregroundStyle(fraction > 0 ? palette.text : palette.track),
                    frame({ maxWidth: Infinity, minHeight: barHeight, maxHeight: barHeight }),
                  ]}
                />
              );
            })}
          </HStack>
          <RoundedRectangle
            cornerRadius={0.5}
            modifiers={[
              foregroundStyle(palette.track),
              frame({ maxWidth: Infinity, minHeight: 1, maxHeight: 1 }),
            ]}
          />
        </VStack>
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
  'WeeklyWorkouts',
  WeeklyWorkoutsWidget,
  INITIAL_WEEKLY_WORKOUTS_SNAPSHOT
);
