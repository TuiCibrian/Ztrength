import { resolveTheme } from '@/theme';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { formatWaterInUnits } from '@/utils/water/volume';

import {
  buildWaterWidgetSnapshot,
  defaultGlassMl,
  expiredWaterWidgetSnapshot,
  INITIAL_WATER_SNAPSHOT,
  rolloverWaterWidgetSnapshot,
  WATER_WIDGET_URL,
  waterDecimalSeparator,
} from '../waterWidgetSnapshot';
import { widgetPalette } from '../widgetSnapshot';

const theme = resolveTheme('kinetic-depth');
const palette = widgetPalette(theme.colors, theme.skin);
const date = new Date(2026, 9, 17, 12);
const translate = (key: string, options?: Record<string, unknown>) =>
  options ? `${key} ${String(options.goal)}` : key;

const build = (overrides: Partial<Parameters<typeof buildWaterWidgetSnapshot>[0]> = {}) =>
  buildWaterWidgetSnapshot({
    date,
    drunkMl: 1750,
    goalMl: 3000,
    glassMl: 250,
    units: 'metric',
    palette,
    locale: 'es-ES',
    translate,
    ...overrides,
  });

const containsNull = (value: unknown): boolean =>
  value === null ||
  (typeof value === 'object' && Object.values(value as object).some((item) => containsNull(item)));

describe('water widget snapshot', () => {
  it('publishes the formatted goal, day and palette without nulls', () => {
    const snapshot = build();

    expect(snapshot).toMatchObject({
      state: 'ready',
      drunkMl: 1750,
      goalMl: 3000,
      glassMl: 250,
      units: 'metric',
      dayKey: formatLocalCalendarDayIso(date),
      url: WATER_WIDGET_URL,
      goalLabel: `nutrition.water.ofGoal ${formatWaterInUnits('es-ES', 3000, 'metric')}`,
      addLabel: 'nutrition.water.addGlass',
      dropLabel: 'nutrition.water.title',
      refreshMessage: 'widgets.refresh',
    });
    expect(snapshot.palette.water).toBe(theme.colors.status.water);
    expect(snapshot.palette.card).toBe(theme.colors.background.card);
    expect(containsNull(snapshot)).toBe(false);
    expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
  });

  it.each([
    ['en-US', '.'],
    ['de-DE', ','],
    ['es-ES', ','],
    ['fr-FR', ','],
  ])('carries the decimal separator of %s', (locale, separator) => {
    expect(waterDecimalSeparator(locale)).toBe(separator);
    expect(build({ locale }).decimalSeparator).toBe(separator);
  });

  it('formats fluid ounces in imperial units', () => {
    const snapshot = build({ locale: 'en-US', units: 'imperial', goalMl: 3000 });

    expect(snapshot.goalLabel).toBe(
      `nutrition.water.ofGoal ${formatWaterInUnits('en-US', 3000, 'imperial')}`
    );
    expect(snapshot.units).toBe('imperial');
  });

  it('asks for a goal when there is no target instead of showing a zero goal', () => {
    const snapshot = build({ goalMl: 0 });

    expect(snapshot.goalMl).toBe(0);
    expect(snapshot.goalLabel).toBe('nutrition.water.setGoal');
    expect(snapshot.drunkMl).toBe(1750);
  });

  it('sanitizes invalid amounts and falls back to the rules glass', () => {
    const snapshot = build({
      drunkMl: Number.NaN,
      goalMl: -100,
      glassMl: 0,
    });

    expect(snapshot.drunkMl).toBe(0);
    expect(snapshot.goalMl).toBe(0);
    expect(snapshot.glassMl).toBe(defaultGlassMl());
    expect(build({ drunkMl: -50 }).drunkMl).toBe(0);
  });

  it('starts as a refresh prompt that opens Water with no glass assigned yet', () => {
    expect(INITIAL_WATER_SNAPSHOT).toMatchObject({
      state: 'stale',
      url: WATER_WIDGET_URL,
      drunkMl: 0,
      goalMl: 0,
      glassMl: 0,
    });
    expect(containsNull(INITIAL_WATER_SNAPSHOT)).toBe(false);
  });
});

describe('rolloverWaterWidgetSnapshot', () => {
  it('starts the new day at zero with the same goal and glass', () => {
    const snapshot = build();
    const nextDay = new Date(2026, 9, 18, 0, 0, 30);
    const rolled = rolloverWaterWidgetSnapshot(snapshot, nextDay);

    expect(rolled).toMatchObject({
      state: 'ready',
      drunkMl: 0,
      goalMl: 3000,
      goalLabel: snapshot.goalLabel,
      glassMl: 250,
      dayKey: formatLocalCalendarDayIso(nextDay),
      url: WATER_WIDGET_URL,
    });
    expect(snapshot.drunkMl).toBe(1750);
    expect(rolloverWaterWidgetSnapshot(rolled, nextDay)).toBe(rolled);
    expect(rolloverWaterWidgetSnapshot(snapshot, date)).toBe(snapshot);
    expect(rolloverWaterWidgetSnapshot(INITIAL_WATER_SNAPSHOT, nextDay)).toBe(
      INITIAL_WATER_SNAPSHOT
    );
  });
});

describe('expiredWaterWidgetSnapshot', () => {
  it('hides yesterday figures after midnight without mutating the ready snapshot', () => {
    const snapshot = build();
    const expired = expiredWaterWidgetSnapshot(snapshot);

    expect(expired.state).toBe('stale');
    expect(expired.drunkMl).toBe(0);
    expect(expired.goalMl).toBe(0);
    expect(expired.dayKey).toBe('');
    expect(expired.refreshMessage).toBe('widgets.refresh');
    expect(snapshot.state).toBe('ready');
    expect(expired).not.toBe(snapshot);
  });

  it('leaves an already stale snapshot alone', () => {
    expect(expiredWaterWidgetSnapshot(INITIAL_WATER_SNAPSHOT)).toBe(INITIAL_WATER_SNAPSHOT);
  });
});
