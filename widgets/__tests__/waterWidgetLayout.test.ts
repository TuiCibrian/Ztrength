import { readFileSync } from 'fs';
import { join } from 'path';

import { formatWaterInUnits } from '@/utils/water/volume';

import {
  buildWaterWidgetSnapshot,
  INITIAL_WATER_SNAPSHOT,
  WATER_WIDGET_URL,
} from '../waterWidgetSnapshot';
import { INITIAL_WIDGET_PALETTE } from '../widgetSnapshot';

type Node = { name: string; props: Record<string, unknown>; children: Node[] };

jest.mock('@expo/ui/jetpack-compose', () => {
  const view =
    (name: string) =>
    ({ children, ...props }: { children?: unknown } & Record<string, unknown>): Node => ({
      name,
      props: { ...props, rawChildren: children },
      children: ([] as unknown[])
        .concat(children ?? [])
        .flat(Infinity)
        .filter((child) => typeof child === 'object' && child !== null) as Node[],
    });

  return Object.fromEntries(
    ['Box', 'Button', 'Column', 'Image', 'LinearProgressIndicator', 'Row', 'Spacer', 'Text'].map(
      (name) => [name, view(name)]
    )
  );
});
jest.mock('@expo/ui/swift-ui', () => ({
  HStack: 'HStack',
  Image: 'Image',
  Link: 'Link',
  ProgressView: 'ProgressView',
  RoundedRectangle: 'RoundedRectangle',
  Spacer: 'Spacer',
  Text: 'Text',
  VStack: 'VStack',
  ZStack: 'ZStack',
}));
jest.mock('@expo/ui/swift-ui/modifiers', () => ({
  accessibilityLabel: 'accessibilityLabel',
  background: 'background',
  containerBackground: 'containerBackground',
  font: 'font',
  foregroundStyle: 'foregroundStyle',
  frame: 'frame',
  lineLimit: 'lineLimit',
  minimumScaleFactor: 'minimumScaleFactor',
  padding: 'padding',
  shapes: 'shapes',
  tint: 'tint',
  widgetURL: 'widgetURL',
}));
jest.mock('expo-widgets', () => ({
  createWidget: (_name: string, layout: unknown) => layout,
}));

function loadIosLayout(): (props: object, environment: { widgetFamily: string }) => Node {
  const source = require('../WaterWidget').default as string;
  const views = [
    'HStack',
    'Image',
    'Link',
    'ProgressView',
    'RoundedRectangle',
    'Spacer',
    'Text',
    'VStack',
    'ZStack',
  ];
  const view =
    (name: string) =>
    ({ children, ...props }: { children?: unknown } & Record<string, unknown>): Node => ({
      name,
      props: { ...props, rawChildren: children },
      children: ([] as unknown[])
        .concat(children ?? [])
        .flat(Infinity)
        .filter((child) => typeof child === 'object' && child !== null) as Node[],
    });
  const modifier =
    (name: string) =>
    (...args: unknown[]) => ({ $type: name, args });
  const scope: Record<string, unknown> = {
    ...Object.fromEntries(views.map((name) => [name, view(name)])),
    accessibilityLabel: modifier('accessibilityLabel'),
    background: modifier('background'),
    containerBackground: modifier('containerBackground'),
    font: modifier('font'),
    foregroundStyle: modifier('foregroundStyle'),
    frame: modifier('frame'),
    lineLimit: modifier('lineLimit'),
    minimumScaleFactor: modifier('minimumScaleFactor'),
    padding: modifier('padding'),
    shapes: { roundedRectangle: (params: object) => ({ shape: 'roundedRectangle', ...params }) },
    tint: modifier('tint'),
    widgetURL: modifier('widgetURL'),
  };
  const jsx = (type: (props: object) => Node, props: object) => type(props);

  return new Function('_jsx', '_jsxs', ...Object.keys(scope), `return (${source});`)(
    jsx,
    jsx,
    ...Object.values(scope)
  );
}

function loadLayout(): (props: object, environment?: { widgetWidthDp: number }) => Node {
  const source = require('../WaterWidget.android').default as string;
  const views = jest.requireMock('@expo/ui/jetpack-compose') as Record<string, unknown>;
  const modifiers = jest.requireActual('@expo/ui/jetpack-compose/modifiers') as Record<
    string,
    unknown
  >;
  const scope = { ...views, ...modifiers };
  const jsx = (type: (props: object) => Node, props: object) => type(props);

  return new Function('_jsx', '_jsxs', ...Object.keys(scope), `return (${source});`)(
    jsx,
    jsx,
    ...Object.values(scope)
  );
}

const layout = loadLayout();
const palette = INITIAL_WIDGET_PALETTE;
const translate = (key: string, options?: Record<string, unknown>) =>
  options ? `${key} ${String(options.goal)}` : key;

const build = (overrides: Partial<Parameters<typeof buildWaterWidgetSnapshot>[0]> = {}) =>
  buildWaterWidgetSnapshot({
    date: new Date(2026, 9, 17, 12),
    drunkMl: 1750,
    goalMl: 3000,
    glassMl: 250,
    units: 'metric',
    palette,
    locale: 'en-US',
    translate,
    ...overrides,
  });

function walk(node: Node, visit: (node: Node) => void) {
  visit(node);
  node.children.forEach((child) => walk(child, visit));
}

function textOf(node: Node): string {
  const raw = node.props.rawChildren as unknown;
  if (typeof raw === 'string' || typeof raw === 'number') {
    return String(raw);
  }
  if (Array.isArray(raw)) {
    return raw
      .map((child) =>
        typeof child === 'string' || typeof child === 'number'
          ? String(child)
          : child && typeof child === 'object'
            ? textOf(child as Node)
            : ''
      )
      .join('');
  }
  return node.children.map((child) => textOf(child)).join('');
}

function drunkLabel(root: Node): string {
  let found = '';
  walk(root, (node) => {
    if (
      node.name === 'Text' &&
      (node.props.style as { fontSize?: number } | undefined)?.fontSize === 20
    ) {
      found = textOf(node);
    }
  });
  return found;
}

it('keeps the root Button and a nested plus Button for the native tap targets', () => {
  const root = layout(build(), { widgetWidthDp: 300 });
  expect(root.name).toBe('Button');

  const buttons: Node[] = [];
  walk(root, (node) => {
    if (node.name === 'Button') {
      buttons.push(node);
    }
  });
  expect(buttons).toHaveLength(2);
  expect(buttons[0]).toBe(root);
  expect(buttons[1].props.colors).toEqual({
    containerColor: palette.card,
    contentColor: palette.card,
  });
});

it.each([
  ['en-US', 'metric', 1750, 3000],
  ['de-DE', 'metric', 1250, 3000],
  ['es-ES', 'metric', 0, 2500],
  ['fr-FR', 'metric', 1000, 2500],
  ['nl-NL', 'metric', 999, 2500],
  ['pt-BR', 'metric', 10000, 2500],
  ['en-US', 'imperial', 1750, 3000],
  ['de-DE', 'imperial', 29.5735295625, 29.5735295625],
  ['ru-RU', 'imperial', 1000, 2000],
] as const)('formats %s %s %s ml with the app volume rules', (locale, units, drunkMl, goalMl) => {
  const snapshot = build({ locale, units, drunkMl, goalMl });
  const root = layout(snapshot, { widgetWidthDp: 320 });

  expect(drunkLabel(root)).toBe(formatWaterInUnits(locale, drunkMl, units));
  expect(snapshot.goalLabel).toContain(formatWaterInUnits(locale, goalMl, units));
});

it('draws the water bar from the palette and clamps progress', () => {
  const indicators = (props: object): Node[] => {
    const found: Node[] = [];
    walk(layout(props, { widgetWidthDp: 300 }), (node) => {
      if (node.name === 'LinearProgressIndicator') {
        found.push(node);
      }
    });
    return found;
  };

  expect(indicators(build())[0].props).toMatchObject({
    progress: 1750 / 3000,
    color: palette.water,
    trackColor: palette.track,
  });
  expect(indicators(build({ drunkMl: 4000 }))[0].props.progress).toBe(1);
  expect(indicators(build({ goalMl: 0 }))[0].props.progress).toBe(0);
});

it('uses the water drop, plus and accessible labels from the snapshot and palette', () => {
  const snapshot = build();
  const root = layout(snapshot, { widgetWidthDp: 300 });
  const images: Node[] = [];
  walk(root, (node) => {
    if (node.name === 'Image') {
      images.push(node);
    }
  });

  expect(images).toHaveLength(2);
  expect(images[0].props).toMatchObject({
    source: { uri: 'water_widget_drop' },
    contentDescription: snapshot.dropLabel,
    tint: palette.water,
  });
  expect(images[1].props).toMatchObject({
    source: { uri: 'water_widget_plus' },
    contentDescription: snapshot.addLabel,
    tint: palette.background,
  });
});

it('fits the minimum launcher width and reads no colour literal', () => {
  type Modifier = { $type: string; width?: number; height?: number; all?: number };
  const modifiersOf = (node: Node) => (node.props.modifiers ?? []) as Modifier[];
  const measure = (node: Node, axis: 'width' | 'height'): number => {
    const mods = modifiersOf(node);
    const fixed = mods.find((mod) => mod.$type === 'size' || mod.$type === axis)?.[axis];
    if (fixed !== undefined) {
      return fixed;
    }
    const lengths = node.children.map((child) => measure(child, axis));
    const sums = axis === 'width' ? node.name === 'Row' : node.name === 'Column';
    const text = node.props.style as { fontSize?: number } | undefined;
    const lineHeight =
      node.name === 'Text' && axis === 'height' ? Math.ceil((text?.fontSize ?? 11) * 1.25) : 0;
    const body = sums ? lengths.reduce((sum, length) => sum + length, 0) : Math.max(0, ...lengths);
    const padding = mods.reduce((sum, mod) => {
      if (mod.$type === 'paddingAll') return sum + 2 * (mod.all ?? 0);
      return sum;
    }, 0);
    return body + lineHeight + padding;
  };

  const root = layout(build(), { widgetWidthDp: 250 });
  expect(measure(root.children[0], 'width')).toBeLessThanOrEqual(250);
  expect(measure(root.children[0], 'height')).toBeLessThanOrEqual(100);

  const source = require('../WaterWidget.android').default as string;
  expect(source).not.toContain('#');
});

it('shows only the refresh prompt when stale', () => {
  const root = layout(INITIAL_WATER_SNAPSHOT, { widgetWidthDp: 250 });
  const buttons: Node[] = [];
  const texts: string[] = [];
  walk(root, (node) => {
    if (node.name === 'Button') {
      buttons.push(node);
    }
    if (node.name === 'Text') {
      texts.push(textOf(node));
    }
  });

  expect(buttons).toHaveLength(1);
  expect(texts).toContain(INITIAL_WATER_SNAPSHOT.refreshMessage);
});

it('wraps the iOS layout, plus included, in a Link that opens the app', () => {
  const source = readFileSync(join(__dirname, '../WaterWidget.tsx'), 'utf8');

  expect(source).toContain('<Link');
  expect(source).toContain('destination={props.url}');
  expect(source).toContain('widgetURL(props.url)');
  expect(source).toContain('systemName="plus"');
  expect(source).not.toContain('onPress');
  expect(source).not.toMatch(/#[0-9a-f]{3,8}/i);
});

it.each(['systemSmall', 'systemMedium'])(
  'renders the iOS %s widget as one Link that opens the app from the plus too',
  (widgetFamily) => {
    const snapshot = build();
    const iosLayout = loadIosLayout();
    const root = iosLayout(snapshot, { widgetFamily });

    expect(root.name).toBe('Link');
    expect(root.props.destination).toBe(WATER_WIDGET_URL);
    const modifiers = root.props.modifiers as { $type: string; args: unknown[] }[];
    expect(modifiers).toContainEqual({
      $type: 'containerBackground',
      args: [palette.background, 'widget'],
    });
    expect(modifiers).toContainEqual({ $type: 'widgetURL', args: [WATER_WIDGET_URL] });

    const plusImages: Node[] = [];
    const texts: string[] = [];
    walk(root, (node) => {
      if (node.name === 'Image' && node.props.systemName === 'plus') {
        plusImages.push(node);
      }
      if (node.name === 'Text') {
        texts.push(textOf(node));
      }
    });
    expect(plusImages).toHaveLength(1);
    expect(plusImages[0].props.modifiers).toContainEqual({
      $type: 'accessibilityLabel',
      args: [snapshot.addLabel],
    });
    expect(texts).toContain('1.75 l');
    expect(texts).toContain(snapshot.goalLabel);
  }
);

it('shows the iOS refresh prompt when stale without a plus control', () => {
  const iosLayout = loadIosLayout();
  const root = iosLayout(INITIAL_WATER_SNAPSHOT, { widgetFamily: 'systemMedium' });
  const texts: string[] = [];
  let plus = false;
  walk(root, (node) => {
    if (node.name === 'Text') {
      texts.push(textOf(node));
    }
    if (node.name === 'Image' && node.props.systemName === 'plus') {
      plus = true;
    }
  });

  expect(root.name).toBe('Link');
  expect(texts).toContain(INITIAL_WATER_SNAPSHOT.refreshMessage);
  expect(plus).toBe(false);
});
