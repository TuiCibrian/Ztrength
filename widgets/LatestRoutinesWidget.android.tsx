import { Box, Button, Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxSize,
  height,
  paddingAll,
  size,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import {
  INITIAL_LATEST_ROUTINES_SNAPSHOT,
  type LatestRoutinesWidgetSnapshot,
} from './workoutWidgetsSnapshot';

// The layout is serialized and evaluated by the widget runtime, so it only uses its imports.
function LatestRoutinesWidget(
  props: LatestRoutinesWidgetSnapshot,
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
  const inner = 10;
  const contentWidth = Math.max(160, widgetWidth - 2 * outer - 2 * inner);
  const iconSize = 18;
  const chevronSize = 15;
  const iconGap = 10;
  const chevronGap = 8;
  const rowHeight = 36;
  const nameWidth = Math.max(48, contentWidth - iconSize - iconGap - chevronSize - chevronGap);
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

  const readyBody = (
    <Column verticalArrangement="top" horizontalAlignment="start" modifiers={[fillMaxSize()]}>
      <Text
        style={{ fontSize: 13, fontWeight: 'bold' }}
        color={palette.text}
        maxLines={1}
        modifiers={[width(contentWidth)]}
      >
        {props.title}
      </Text>
      <Spacer modifiers={[height(2)]} />
      {props.routines.map((routine, index) => (
        <Column key={routine.templateId} horizontalAlignment="start">
          {index > 0 ? (
            <Box modifiers={[width(contentWidth), height(1), background(palette.track)]} />
          ) : null}
          <Button
            colors={{ containerColor: palette.card, contentColor: palette.text }}
            modifiers={[width(contentWidth), height(rowHeight)]}
          >
            <Row verticalAlignment="center" horizontalArrangement="start">
              <Image
                source={{ uri: 'workout_widget_dumbbell' }}
                contentDescription={routine.name}
                tint={palette.secondary}
                modifiers={[size(iconSize, iconSize)]}
              />
              <Spacer modifiers={[width(iconGap)]} />
              <Text
                style={{ fontSize: 14, fontWeight: 'normal' }}
                color={palette.text}
                maxLines={1}
                modifiers={[width(nameWidth)]}
              >
                {routine.name}
              </Text>
              <Spacer modifiers={[width(chevronGap)]} />
              <Image
                source={{ uri: 'workout_widget_chevron' }}
                tint={palette.secondary}
                modifiers={[size(chevronSize, chevronSize)]}
              />
            </Row>
          </Button>
        </Column>
      ))}
    </Column>
  );

  const messageBody = (
    <Column verticalArrangement="center" horizontalAlignment="start" modifiers={[fillMaxSize()]}>
      <Text style={{ fontSize: 13, fontWeight: 'bold' }} color={palette.text} maxLines={1}>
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
          {props.state === 'ready' ? readyBody : messageBody}
        </Box>
      </Box>
    </Button>
  );
}

export default createWidget(
  'LatestRoutines',
  LatestRoutinesWidget,
  INITIAL_LATEST_ROUTINES_SNAPSHOT
);
