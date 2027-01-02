import { readFileSync } from 'fs';
import { join } from 'path';

import { weekStreak } from '@/utils/trainingProfile';

import {
  buildWorkoutWidgetSnapshots,
  INITIAL_LATEST_ROUTINES_SNAPSHOT,
  INITIAL_WEEKLY_WORKOUTS_SNAPSHOT,
  INITIAL_WORKOUT_TODAY_SNAPSHOT,
  type LatestRoutinesWidgetSnapshot,
  type WeeklyWorkoutsWidgetSnapshot,
  type WorkoutTodayWidgetSnapshot,
  type WorkoutWidgetInputs,
} from '../workoutWidgetsSnapshot';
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
    ['Box', 'Button', 'Column', 'Image', 'Row', 'Spacer', 'Text'].map((name) => [name, view(name)])
  );
});
jest.mock('@expo/ui/swift-ui', () => ({
  HStack: 'HStack',
  Image: 'Image',
  Link: 'Link',
  RoundedRectangle: 'RoundedRectangle',
  Spacer: 'Spacer',
  Text: 'Text',
  VStack: 'VStack',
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
  widgetURL: 'widgetURL',
}));
jest.mock('expo-widgets', () => ({
  createWidget: (_name: string, layout: unknown) => layout,
}));

function loadAndroidLayout(
  file: string
): (props: object, environment?: { widgetWidthDp: number }) => Node {
  const source = require(file).default as string;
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

function loadIosLayout(
  file: string
): (props: object, environment: { widgetFamily: string }) => Node {
  const source = require(file).default as string;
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
    ...Object.fromEntries(
      ['HStack', 'Image', 'Link', 'RoundedRectangle', 'Spacer', 'Text', 'VStack'].map((name) => [
        name,
        view(name),
      ])
    ),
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
    widgetURL: modifier('widgetURL'),
  };
  const jsx = (type: (props: object) => Node, props: object) => type(props);

  return new Function('_jsx', '_jsxs', ...Object.keys(scope), `return (${source});`)(
    jsx,
    jsx,
    ...Object.values(scope)
  );
}

const android = {
  WorkoutToday: () => loadAndroidLayout('../WorkoutTodayWidget.android'),
  WeeklyWorkouts: () => loadAndroidLayout('../WeeklyWorkoutsWidget.android'),
  LatestRoutines: () => loadAndroidLayout('../LatestRoutinesWidget.android'),
};
const ios = {
  WorkoutToday: () => loadIosLayout('../WorkoutTodayWidget'),
  WeeklyWorkouts: () => loadIosLayout('../WeeklyWorkoutsWidget'),
  LatestRoutines: () => loadIosLayout('../LatestRoutinesWidget'),
};

const palette = INITIAL_WIDGET_PALETTE;
const date = new Date(2026, 9, 16, 12);
const translate = (key: string, options?: Record<string, unknown>) =>
  options ? `${key} ${String(options.count)}` : key;
const day = (month: number, dateNumber: number) => new Date(2026, month, dateNumber, 9).getTime();

const baseInputs = (overrides: Partial<WorkoutWidgetInputs> = {}): WorkoutWidgetInputs => ({
  lockScopes: [],
  today: { templateId: 't1', planId: 'p1', name: 'Push A' },
  forecast: [],
  week: {
    entries: [
      { id: '1', day: day(9, 12), durationMinutes: 30, volumeKg: 0 },
      { id: '2', day: day(9, 5), durationMinutes: 30, volumeKg: 0 },
    ],
    consistencyGoals: [{ targetSessionsPerWeek: 2, createdAt: 0 }],
  },
  routines: [
    { templateId: 't1', name: 'Pull A' },
    { templateId: 't2', name: 'Leg A' },
    { templateId: 't3', name: 'Core A' },
  ],
  ...overrides,
});

const snapshots = (overrides: Partial<WorkoutWidgetInputs> = {}) =>
  buildWorkoutWidgetSnapshots({
    date,
    inputs: baseInputs(overrides),
    palette,
    weekStartsOn: 1,
    translate,
  });

const ready = snapshots();
const empty = snapshots({ today: null, routines: [] });
const locked = snapshots({ lockScopes: ['app'] });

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

function texts(root: Node): string[] {
  const found: string[] = [];
  walk(root, (node) => {
    if (node.name === 'Text') {
      const value = textOf(node);
      if (value) {
        found.push(value);
      }
    }
  });
  return found;
}

function buttons(root: Node): Node[] {
  const found: Node[] = [];
  walk(root, (node) => {
    if (node.name === 'Button') {
      found.push(node);
    }
  });
  return found;
}

type Modifier = {
  $type: string;
  width?: number;
  height?: number;
  all?: number;
  color?: string;
  radius?: number;
};
const modifiersOf = (node: Node) => (node.props.modifiers ?? []) as Modifier[];
const modifierOf = (node: Node, type: string) =>
  modifiersOf(node).find((mod) => mod.$type === type);

function measure(node: Node, axis: 'width' | 'height'): number {
  const mods = modifiersOf(node);
  const fixed = mods.find((mod) => mod.$type === 'size' || mod.$type === axis) as
    (Modifier & { width?: number; height?: number }) | undefined;
  if (fixed) {
    return axis === 'width' ? (fixed.width ?? 0) : (fixed.height ?? 0);
  }

  const lengths = node.children.map((child) => measure(child, axis));
  const sums = axis === 'width' ? node.name === 'Row' : node.name === 'Column';
  const text = node.props.style as { fontSize?: number } | undefined;
  const lineHeight =
    node.name === 'Text' && axis === 'height' ? Math.ceil((text?.fontSize ?? 11) * 1.25) : 0;
  const body = sums ? lengths.reduce((sum, length) => sum + length, 0) : Math.max(0, ...lengths);
  const padding = mods.reduce((sum, mod) => {
    if (mod.$type === 'paddingAll') {
      return sum + 2 * (mod.all ?? 0);
    }
    return sum;
  }, 0);
  return body + lineHeight + padding;
}

describe('WorkoutToday layout', () => {
  it.each([
    ['WorkoutToday', ready.today],
    ['WeeklyWorkouts', ready.week],
    ['LatestRoutines', ready.routines],
  ] as const)('%s keeps the root Button and no colour literals', (key, snapshot) => {
    const source = readFileSync(join(__dirname, `../${key}Widget.android.tsx`), 'utf8');
    expect(source).not.toContain('#');
    const load = android[key]() as (props: object, environment?: { widgetWidthDp: number }) => Node;
    const root = load(snapshot, { widgetWidthDp: 250 });
    expect(root.name).toBe('Button');
  });

  it('shows the routine with a Start button on Android and keeps the root tap target', () => {
    const root = android.WorkoutToday()(ready.today, { widgetWidthDp: 300 });
    const found = buttons(root);

    expect(found).toHaveLength(2);
    expect(found[0]).toBe(root);
    expect(found[1].props.colors).toEqual({
      containerColor: palette.text,
      contentColor: palette.background,
    });
    expect(texts(root)).toEqual(
      expect.arrayContaining([ready.today.title, 'Push A', ready.today.startLabel])
    );
    expect(measure(root.children[0], 'width')).toBeLessThanOrEqual(300);
    expect(measure(root.children[0], 'height')).toBeLessThanOrEqual(100);
  });

  it('fits the minimum 250dp width and the 4x1 height', () => {
    const root = android.WorkoutToday()(ready.today, { widgetWidthDp: 250 });
    expect(measure(root.children[0], 'width')).toBeLessThanOrEqual(250);
    expect(measure(root.children[0], 'width')).toBeGreaterThanOrEqual(240);
    expect(measure(root.children[0], 'height')).toBeLessThanOrEqual(100);
  });

  it.each([
    ['empty', empty.today, ['widgets.workouts.today.title', 'widgets.workouts.today.empty']],
    ['private', locked.today, ['Ztrength', 'widgets.tapToOpen']],
    ['stale', INITIAL_WORKOUT_TODAY_SNAPSHOT, ['Open Ztrength to refresh']],
    [
      'expired',
      {
        ...ready.today,
        state: 'expired' as const,
        workoutName: '',
        templateId: '',
        planId: '',
        dayKey: '',
      },
      ['widgets.workouts.today.title', 'widgets.dayChanged'],
    ],
  ])('shows its %s text without a Start control or names', (_label, snapshot, expected) => {
    const root = android.WorkoutToday()(snapshot, { widgetWidthDp: 250 });
    expect(buttons(root)).toHaveLength(1);
    expect(texts(root)).toEqual(expect.arrayContaining(expected as string[]));
    expect(texts(root).join(' ')).not.toContain('Push A');
  });
});

describe('WeeklyWorkouts layout', () => {
  it('draws eight bars from the shared week fractions and the streak in the header', () => {
    const root = android.WeeklyWorkouts()(ready.week, { widgetWidthDp: 300 });
    const elements = { bars: [] as Node[] };
    walk(root, (node) => {
      const corner = modifierOf(node, 'cornerRadius');
      const height = modifierOf(node, 'height')?.height;
      if (node.name === 'Box' && corner?.radius === 4 && typeof height === 'number') {
        elements.bars.push(node);
      }
    });

    expect(elements.bars).toHaveLength(8);
    expect(texts(root)).toEqual(expect.arrayContaining([ready.week.title, ready.week.streakLabel]));
    const colors = elements.bars.map((bar) => {
      const background = modifierOf(bar, 'background') as { color?: string } | undefined;
      return background?.color;
    });
    expect(colors).toContain(palette.text);
    expect(colors).toContain(palette.track);
    const heights = elements.bars.map((bar) => modifierOf(bar, 'height')?.height);
    expect(heights.every((height) => typeof height === 'number' && height <= 92)).toBe(true);
    expect(Math.max(...(heights as number[]))).toBe(46);
    expect(buttons(root)).toHaveLength(1);
    expect(measure(root.children[0], 'width')).toBeLessThanOrEqual(300);
    const readyBody = root.children[0].children[0].children[0];
    expect(readyBody.props.contentAlignment).toBe('bottomStart');
    const [header, bars] = readyBody.children;
    expect(header.props.contentAlignment).toBe('topStart');
    const roomInside150dp = 150 - 2 * 4 - 2 * 12;
    expect(measure(header, 'height') + measure(bars, 'height')).toBeLessThanOrEqual(
      roomInside150dp
    );
  });

  it('fits the minimum 250dp width and the 4x2 height', () => {
    const root = android.WeeklyWorkouts()(ready.week, { widgetWidthDp: 250 });
    expect(measure(root.children[0], 'width')).toBeLessThanOrEqual(250);
    expect(measure(root.children[0], 'width')).toBeGreaterThanOrEqual(240);
    expect(measure(root.children[0], 'height')).toBeLessThanOrEqual(150);
    expect(measure(root.children[0], 'height')).toBeGreaterThanOrEqual(120);
  });

  it('shows the day-changed and private texts without figures', () => {
    const expiredSnapshot: WeeklyWorkoutsWidgetSnapshot = {
      ...ready.week,
      state: 'expired',
      streakLabel: '',
      weeks: [],
      dayKey: '',
    };
    const expiredRoot = android.WeeklyWorkouts()(expiredSnapshot, { widgetWidthDp: 250 });
    expect(texts(expiredRoot)).toEqual(
      expect.arrayContaining([ready.week.title, ready.week.dayChangedMessage])
    );
    expect(texts(expiredRoot).join(' ')).not.toContain(ready.week.streakLabel);
    expect(expiredRoot.children[0].children[0].children[0].props.verticalArrangement).toBe(
      'center'
    );

    const lockedRoot = android.WeeklyWorkouts()(locked.week, { widgetWidthDp: 250 });
    expect(texts(lockedRoot)).toEqual(expect.arrayContaining(['Ztrength', 'widgets.tapToOpen']));
    expect(texts(lockedRoot).join(' ')).not.toContain(ready.week.streakLabel);
    expect(lockedRoot.children[0].children[0].children[0].props.verticalArrangement).toBe('center');

    const staleRoot = android.WeeklyWorkouts()(INITIAL_WEEKLY_WORKOUTS_SNAPSHOT, {
      widgetWidthDp: 250,
    });
    expect(texts(staleRoot)).toContain('Open Ztrength to refresh');
  });
});

describe('LatestRoutines layout', () => {
  it('draws each routine as a row with its own button and accessible icons', () => {
    const root = android.LatestRoutines()(ready.routines, { widgetWidthDp: 300 });
    const found = buttons(root);
    const images: Node[] = [];
    walk(root, (node) => {
      if (node.name === 'Image') {
        images.push(node);
      }
    });

    expect(found).toHaveLength(4);
    expect(found[0]).toBe(root);
    expect(texts(root)).toEqual(
      expect.arrayContaining([ready.routines.title, 'Pull A', 'Leg A', 'Core A'])
    );
    expect(images).toHaveLength(6);
    expect(images.map((image) => image.props.source)).toEqual([
      { uri: 'workout_widget_dumbbell' },
      { uri: 'workout_widget_chevron' },
      { uri: 'workout_widget_dumbbell' },
      { uri: 'workout_widget_chevron' },
      { uri: 'workout_widget_dumbbell' },
      { uri: 'workout_widget_chevron' },
    ]);
    expect(images.every((image) => image.props.tint === palette.secondary)).toBe(true);
    expect(measure(root.children[0], 'width')).toBeLessThanOrEqual(300);
    const readyColumn = root.children[0].children[0].children[0];
    expect(readyColumn.props.verticalArrangement).toBe('top');
  });

  it('fits the minimum 250dp width and the 4x2 height', () => {
    const root = android.LatestRoutines()(ready.routines, { widgetWidthDp: 250 });
    expect(measure(root.children[0], 'width')).toBeLessThanOrEqual(250);
    expect(measure(root.children[0], 'width')).toBeGreaterThanOrEqual(240);
    expect(measure(root.children[0], 'height')).toBeLessThanOrEqual(170);
    expect(measure(root.children[0], 'height')).toBeGreaterThanOrEqual(150);
  });

  it('shows its empty, private and stale texts without rows', () => {
    const emptyRoot = android.LatestRoutines()(empty.routines, { widgetWidthDp: 250 });
    expect(buttons(emptyRoot)).toHaveLength(1);
    expect(texts(emptyRoot)).toEqual(
      expect.arrayContaining([empty.routines.title, 'widgets.workouts.routines.empty'])
    );
    expect(emptyRoot.children[0].children[0].children[0].props.verticalArrangement).toBe('center');

    const lockedRoot = android.LatestRoutines()(locked.routines, { widgetWidthDp: 250 });
    expect(buttons(lockedRoot)).toHaveLength(1);
    expect(texts(lockedRoot)).toEqual(expect.arrayContaining(['Ztrength', 'widgets.tapToOpen']));
    expect(texts(lockedRoot).join(' ')).not.toContain('Pull A');
    expect(lockedRoot.children[0].children[0].children[0].props.verticalArrangement).toBe('center');

    const staleRoot = android.LatestRoutines()(INITIAL_LATEST_ROUTINES_SNAPSHOT, {
      widgetWidthDp: 250,
    });
    expect(buttons(staleRoot)).toHaveLength(1);
    expect(texts(staleRoot)).toContain('Open Ztrength to refresh');
  });
});

describe('iOS workout widget layouts', () => {
  it.each(['systemSmall', 'systemMedium'])(
    'wraps the today widget in a Link to the start URL on %s',
    (widgetFamily) => {
      const root = ios.WorkoutToday()(ready.today, { widgetFamily });
      expect(root.name).toBe('Link');
      expect(root.props.destination).toBe(ready.today.url);
      const modifiers = root.props.modifiers as { $type: string; args: unknown[] }[];
      expect(modifiers).toContainEqual({
        $type: 'containerBackground',
        args: [palette.background, 'widget'],
      });
      expect(texts(root)).toEqual(
        expect.arrayContaining([ready.today.title, 'Push A', ready.today.startLabel])
      );
    }
  );

  it('opens the workouts screen from the today widget when empty', () => {
    const root = ios.WorkoutToday()(empty.today, { widgetFamily: 'systemMedium' });
    expect(root.props.destination).toBe('com.ztrength.app://?action=open-workouts');
    expect(texts(root)).toEqual(
      expect.arrayContaining([empty.today.title, 'widgets.workouts.today.empty'])
    );
  });

  it('renders eight week bars and the streak on iOS', () => {
    const root = ios.WeeklyWorkouts()(ready.week, { widgetFamily: 'systemMedium' });
    expect(root.props.destination).toBe(ready.week.url);
    const bars: Node[] = [];
    walk(root, (node) => {
      if (node.name === 'RoundedRectangle') {
        const frameMod = (node.props.modifiers as { $type: string; args: unknown[] }[]).find(
          (modifier) => modifier.$type === 'frame'
        );
        const frame = frameMod?.args[0] as
          | { height?: number; minHeight?: number; maxHeight?: number; maxWidth?: number }
          | undefined;
        if (frame?.maxWidth === Infinity && frame.height !== 1 && frame.maxHeight !== 1) {
          bars.push(node);
        }
      }
    });
    expect(bars).toHaveLength(8);
    expect(texts(root)).toEqual(expect.arrayContaining([ready.week.title, ready.week.streakLabel]));
  });

  it('shows the private text on iOS without routine names', () => {
    const todayRoot = ios.WorkoutToday()(locked.today, { widgetFamily: 'systemMedium' });
    expect(texts(todayRoot)).toEqual(expect.arrayContaining(['Ztrength', 'widgets.tapToOpen']));
    expect(texts(todayRoot).join(' ')).not.toContain('Push A');

    const routinesRoot = ios.LatestRoutines()(locked.routines, { widgetFamily: 'systemMedium' });
    expect(routinesRoot.props.destination).toBe('com.ztrength.app://?action=open-workouts');
    expect(texts(routinesRoot)).toEqual(expect.arrayContaining(['Ztrength', 'widgets.tapToOpen']));
    expect(texts(routinesRoot).join(' ')).not.toContain('Pull A');
  });

  it('renders the latest routines rows with dumbbell and chevron symbols on iOS', () => {
    const root = ios.LatestRoutines()(ready.routines, { widgetFamily: 'systemMedium' });
    const images: Node[] = [];
    walk(root, (node) => {
      if (node.name === 'Image') {
        images.push(node);
      }
    });
    expect(images.map((image) => image.props.systemName)).toEqual([
      'dumbbell.fill',
      'chevron.right',
      'dumbbell.fill',
      'chevron.right',
      'dumbbell.fill',
      'chevron.right',
    ]);
    expect(texts(root)).toEqual(
      expect.arrayContaining([ready.routines.title, 'Pull A', 'Leg A', 'Core A'])
    );
  });
});

describe('shared snapshot contracts used by layouts', () => {
  it('uses the same streak function for the widget figure as the calendar', () => {
    const snapshot = ready.week;
    const expected = weekStreak(baseInputs().week?.entries ?? [], date.getTime(), 1, {
      consistencyGoals: baseInputs().week?.consistencyGoals ?? [],
    });
    expect(snapshot.streakLabel).toBe(`profileHome.calendarStreakWeeks ${expected}`);
  });

  it('keeps the initial snapshots free of personal data', () => {
    for (const snapshot of [
      INITIAL_WORKOUT_TODAY_SNAPSHOT,
      INITIAL_WEEKLY_WORKOUTS_SNAPSHOT,
      INITIAL_LATEST_ROUTINES_SNAPSHOT,
    ]) {
      expect(snapshot.state).toBe('stale');
      expect(snapshot.palette.background).toBe(palette.background);
    }
  });

  it('uses the typed snapshot helpers in the synced component shapes', () => {
    const today: WorkoutTodayWidgetSnapshot = ready.today;
    const week: WeeklyWorkoutsWidgetSnapshot = ready.week;
    const routines: LatestRoutinesWidgetSnapshot = ready.routines;
    expect(today.state).toBe('ready');
    expect(week.weeks).toHaveLength(8);
    expect(routines.routines).toHaveLength(3);
  });
});
