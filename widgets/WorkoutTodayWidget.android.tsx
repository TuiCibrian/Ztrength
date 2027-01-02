import { Box, Button, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxSize,
  height,
  paddingAll,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import {
  INITIAL_WORKOUT_TODAY_SNAPSHOT,
  type WorkoutTodayWidgetSnapshot,
} from './workoutWidgetsSnapshot';

// The layout is serialized and evaluated by the widget runtime, so it only uses its imports.
function WorkoutTodayWidget(
  props: WorkoutTodayWidgetSnapshot,
  environment?: WidgetEnvironment & { widgetWidthDp?: number }
) {
  'widget';
  const { palette } = props;
  const availableWidth = environment?.widgetWidthDp;
  const hasWidth =
    typeof availableWidth === 'number' && Number.isFinite(availableWidth) && availableWidth > 0;
  const widgetWidth =
    hasWidth && typeof availableWidth === 'number' ? Math.floor(availableWidth) : 300;
  const outer = 4;
  const inner = 12;
  const contentWidth = Math.max(120, widgetWidth - 2 * outer - 2 * inner);
  const startWidth = 96;
  const gap = 8;
  const nameWidth = Math.max(48, contentWidth - startWidth - gap);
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

  const body =
    props.state === 'ready' ? (
      <Column verticalArrangement="center" horizontalAlignment="start" modifiers={[fillMaxSize()]}>
        <Text style={{ fontSize: 12, fontWeight: 'bold' }} color={palette.secondary} maxLines={1}>
          {props.title}
        </Text>
        <Spacer modifiers={[height(4)]} />
        <Row verticalAlignment="center" horizontalArrangement="start">
          <Text
            style={{ fontSize: 19, fontWeight: 'bold' }}
            color={palette.text}
            maxLines={1}
            modifiers={[width(nameWidth)]}
          >
            {props.workoutName}
          </Text>
          <Spacer modifiers={[width(gap)]} />
          <Button
            colors={{ containerColor: palette.text, contentColor: palette.background }}
            modifiers={[width(startWidth), height(34), cornerRadius(9)]}
          >
            <Box contentAlignment="center" modifiers={[fillMaxSize()]}>
              <Text
                style={{ fontSize: 14, fontWeight: 'bold' }}
                color={palette.background}
                maxLines={1}
              >
                {props.startLabel}
              </Text>
            </Box>
          </Button>
        </Row>
      </Column>
    ) : (
      <Column verticalArrangement="center" horizontalAlignment="start" modifiers={[fillMaxSize()]}>
        <Text style={{ fontSize: 12, fontWeight: 'bold' }} color={palette.secondary} maxLines={1}>
          {props.title}
        </Text>
        <Spacer modifiers={[height(4)]} />
        <Text style={{ fontSize: 15, fontWeight: 'bold' }} color={palette.text} maxLines={2}>
          {message}
        </Text>
      </Column>
    );

  return (
    <Button
      colors={{ containerColor: palette.background, contentColor: palette.text }}
      modifiers={[fillMaxSize()]}
    >
      <Box contentAlignment="center" modifiers={[fillMaxSize(), paddingAll(outer)]}>
        <Box
          contentAlignment="center"
          modifiers={[fillMaxSize(), background(palette.card), cornerRadius(20), paddingAll(inner)]}
        >
          {body}
        </Box>
      </Box>
    </Button>
  );
}

export default createWidget('WorkoutToday', WorkoutTodayWidget, INITIAL_WORKOUT_TODAY_SNAPSHOT);
