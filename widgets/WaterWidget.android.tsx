import {
  Box,
  Button,
  Column,
  Image,
  LinearProgressIndicator,
  Row,
  Spacer,
  Text,
} from '@expo/ui/jetpack-compose';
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

import { INITIAL_WATER_SNAPSHOT, type WaterWidgetSnapshot } from './waterWidgetSnapshot';

// The widget runtime has no layout weights, so the middle column width is derived from the
// reported launcher width. The root Button is the first interaction target (opens Water) and the
// nested Button is the second (adds a glass natively).
function WaterWidget(
  props: WaterWidgetSnapshot,
  environment?: WidgetEnvironment & { widgetWidthDp?: number }
) {
  'widget';
  const { palette } = props;
  const availableWidth = environment?.widgetWidthDp;
  const hasWidth =
    typeof availableWidth === 'number' && Number.isFinite(availableWidth) && availableWidth > 0;
  const widgetWidth =
    hasWidth && typeof availableWidth === 'number' ? Math.floor(availableWidth) : 300;
  const outerPadding = 6;
  const innerPadding = 10;
  const dropSize = 26;
  const plusSize = 42;
  const gap = 8;
  const middleWidth = Math.max(
    72,
    widgetWidth - (2 * outerPadding + 2 * innerPadding + dropSize + 2 * gap + plusSize)
  );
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

  const staleBody = (
    <Column
      verticalArrangement="center"
      horizontalAlignment="start"
      modifiers={[fillMaxSize(), paddingAll(14)]}
    >
      <Row verticalAlignment="center">
        <Image
          source={{ uri: 'water_widget_drop' }}
          contentDescription={props.dropLabel}
          tint={palette.water}
          modifiers={[size(22, 22)]}
        />
        <Spacer modifiers={[width(8)]} />
        <Text style={{ fontSize: 13, fontWeight: 'bold' }} color={palette.text} maxLines={2}>
          {props.refreshMessage}
        </Text>
      </Row>
    </Column>
  );

  const readyBody = (
    <Box contentAlignment="center" modifiers={[fillMaxSize(), paddingAll(outerPadding)]}>
      <Box
        contentAlignment="center"
        modifiers={[
          fillMaxSize(),
          background(palette.card),
          cornerRadius(18),
          paddingAll(innerPadding),
        ]}
      >
        <Row verticalAlignment="center" horizontalArrangement="start" modifiers={[fillMaxSize()]}>
          <Image
            source={{ uri: 'water_widget_drop' }}
            contentDescription={props.dropLabel}
            tint={palette.water}
            modifiers={[size(dropSize, dropSize)]}
          />
          <Spacer modifiers={[width(gap)]} />
          <Column
            verticalArrangement="center"
            horizontalAlignment="start"
            modifiers={[width(middleWidth)]}
          >
            <Row verticalAlignment="bottom" horizontalArrangement="start">
              <Text style={{ fontSize: 20, fontWeight: 'bold' }} color={palette.text} maxLines={1}>
                {formatVolume(drunkMl)}
              </Text>
              <Spacer modifiers={[width(5)]} />
              <Text style={{ fontSize: 13 }} color={palette.secondary} maxLines={1}>
                {props.goalLabel}
              </Text>
            </Row>
            <Spacer modifiers={[height(5)]} />
            <LinearProgressIndicator
              progress={progress}
              color={palette.water}
              trackColor={palette.track}
              modifiers={[width(middleWidth), height(7)]}
            />
          </Column>
          <Spacer modifiers={[width(gap)]} />
          <Button
            colors={{ containerColor: palette.card, contentColor: palette.card }}
            modifiers={[size(plusSize, plusSize)]}
          >
            <Box
              contentAlignment="center"
              modifiers={[
                size(plusSize, plusSize),
                background(palette.text),
                cornerRadius(plusSize / 2),
              ]}
            >
              <Image
                source={{ uri: 'water_widget_plus' }}
                contentDescription={props.addLabel}
                tint={palette.background}
                modifiers={[size(22, 22)]}
              />
            </Box>
          </Button>
        </Row>
      </Box>
    </Box>
  );

  return (
    <Button
      colors={{ containerColor: palette.background, contentColor: palette.text }}
      modifiers={[fillMaxSize()]}
    >
      {props.state === 'stale' ? staleBody : readyBody}
    </Button>
  );
}

export default createWidget('Water', WaterWidget, INITIAL_WATER_SNAPSHOT);
