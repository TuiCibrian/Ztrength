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
  INITIAL_WEEKLY_WORKOUTS_SNAPSHOT,
  type WeeklyWorkoutsWidgetSnapshot,
} from './workoutWidgetsSnapshot';

// The layout is serialized and evaluated by the widget runtime, so it only uses its imports.
function WeeklyWorkoutsWidget(
  props: WeeklyWorkoutsWidgetSnapshot,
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
  const contentWidth = Math.max(160, widgetWidth - 2 * outer - 2 * inner);
  const gap = contentWidth < 230 ? 4 : 5;
  const maxBarHeight = 92;
  const weekCount = Math.max(1, props.weeks.length);
  const barWidth = Math.max(4, Math.floor((contentWidth - gap * (weekCount - 1)) / weekCount));
  const titleSize = contentWidth < 225 ? 11 : 13;
  const streakSize = contentWidth < 225 ? 11 : 12;
  const streakWidth = Math.min(104, Math.floor(contentWidth * 0.42));
  const titleWidth = Math.max(40, contentWidth - streakWidth - 6);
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

  const bar = (week: { fraction: number }, index: number, prefix: string) => {
    const fraction = Number.isFinite(week.fraction) ? Math.min(1, Math.max(0, week.fraction)) : 0;
    const barHeight = fraction > 0 ? Math.max(4, Math.round(fraction * maxBarHeight)) : 2;
    return (
      <Box
        key={`${prefix}-bar-${index}`}
        modifiers={[
          width(barWidth),
          height(barHeight),
          background(fraction > 0 ? palette.text : palette.track),
          cornerRadius(4),
        ]}
      />
    );
  };

  const barGroup = (weeks: { fraction: number }[], prefix: string) => (
    <Row verticalAlignment="bottom" horizontalArrangement="start">
      {weeks.flatMap((week, index) => {
        const box = bar(week, index, prefix);
        return index === 0
          ? [box]
          : [<Spacer key={`${prefix}-gap-${index}`} modifiers={[width(gap)]} />, box];
      })}
    </Row>
  );

  const readyBody = (
    <Box contentAlignment="bottomStart" modifiers={[fillMaxSize()]}>
      <Box contentAlignment="topStart" modifiers={[fillMaxSize()]}>
        <Row verticalAlignment="center" horizontalArrangement="start">
          <Text
            style={{ fontSize: titleSize, fontWeight: 'bold' }}
            color={palette.text}
            maxLines={1}
            modifiers={[width(titleWidth)]}
          >
            {props.title}
          </Text>
          <Spacer modifiers={[width(6)]} />
          <Text
            style={{ fontSize: streakSize, fontWeight: 'bold', textAlign: 'end' }}
            color={palette.secondary}
            maxLines={1}
            modifiers={[width(streakWidth)]}
          >
            {props.streakLabel}
          </Text>
        </Row>
      </Box>
      <Column verticalArrangement="bottom" horizontalAlignment="start">
        <Row
          verticalAlignment="bottom"
          horizontalArrangement="start"
          modifiers={[height(maxBarHeight)]}
        >
          {barGroup(props.weeks.slice(0, 4), 'a')}
          <Spacer modifiers={[width(gap)]} />
          {barGroup(props.weeks.slice(4, 8), 'b')}
        </Row>
        <Box modifiers={[width(contentWidth), height(1), background(palette.track)]} />
      </Column>
    </Box>
  );

  const messageBody = (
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
          {props.state === 'ready' ? readyBody : messageBody}
        </Box>
      </Box>
    </Button>
  );
}

export default createWidget(
  'WeeklyWorkouts',
  WeeklyWorkoutsWidget,
  INITIAL_WEEKLY_WORKOUTS_SNAPSHOT
);
