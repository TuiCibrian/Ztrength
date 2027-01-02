import type { Units } from '@/constants/settings';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import type { Translate } from '@/utils/translate';
import { waterRules } from '@/utils/water/rules';
import { formatWaterInUnits } from '@/utils/water/volume';

import { INITIAL_WIDGET_PALETTE, type WidgetPalette } from './widgetSnapshot';

export type WaterWidgetState = 'ready' | 'stale';

export type WaterWidgetSnapshot = {
  state: WaterWidgetState;
  drunkMl: number;
  goalMl: number;
  glassMl: number;
  units: Units;
  decimalSeparator: string;
  goalLabel: string;
  dayKey: string;
  palette: WidgetPalette;
  refreshMessage: string;
  addLabel: string;
  dropLabel: string;
  url: string;
};

export const WATER_WIDGET_URL = 'com.ztrength.app://?action=open-water';

export function defaultGlassMl(): number {
  const glass = waterRules.builtInContainers.find(({ key }) => key === 'glass');
  return glass?.amountMl ?? waterRules.builtInContainers[0].amountMl;
}

function nonNegativeMl(value: number): number {
  return Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
}

function positiveMl(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? Math.round(value) : fallback;
}

export function waterDecimalSeparator(locale: string): string {
  const part = new Intl.NumberFormat(locale)
    .formatToParts(1.1)
    .find(({ type }) => type === 'decimal');
  return part?.value ?? '.';
}

export const INITIAL_WATER_SNAPSHOT: WaterWidgetSnapshot = {
  state: 'stale',
  drunkMl: 0,
  goalMl: 0,
  glassMl: 0,
  units: 'metric',
  decimalSeparator: '.',
  goalLabel: '',
  dayKey: '',
  palette: INITIAL_WIDGET_PALETTE,
  refreshMessage: 'Open Ztrength to refresh',
  addLabel: 'Add a glass',
  dropLabel: 'Water',
  url: WATER_WIDGET_URL,
};

export function buildWaterWidgetSnapshot({
  date,
  drunkMl,
  goalMl,
  glassMl,
  units,
  palette,
  locale,
  translate,
}: {
  date: Date;
  drunkMl: number;
  goalMl: number;
  glassMl: number;
  units: Units;
  palette: WidgetPalette;
  locale: string;
  translate: Translate;
}): WaterWidgetSnapshot {
  const drunk = nonNegativeMl(drunkMl);
  const goal = nonNegativeMl(goalMl);
  const glass = positiveMl(glassMl, defaultGlassMl());
  const goalLabel =
    goal > 0
      ? translate('nutrition.water.ofGoal', {
          goal: formatWaterInUnits(locale, goal, units),
        })
      : translate('nutrition.water.setGoal');

  return {
    state: 'ready',
    drunkMl: drunk,
    goalMl: goal,
    glassMl: glass,
    units,
    decimalSeparator: waterDecimalSeparator(locale),
    goalLabel,
    dayKey: formatLocalCalendarDayIso(date),
    palette,
    refreshMessage: translate('widgets.refresh'),
    addLabel: translate('nutrition.water.addGlass'),
    dropLabel: translate('nutrition.water.title'),
    url: WATER_WIDGET_URL,
  };
}

export function rolloverWaterWidgetSnapshot(
  snapshot: WaterWidgetSnapshot,
  date: Date
): WaterWidgetSnapshot {
  if (snapshot.state !== 'ready') {
    return snapshot;
  }

  const todayKey = formatLocalCalendarDayIso(date);
  if (snapshot.dayKey === todayKey) {
    return snapshot;
  }

  return { ...snapshot, drunkMl: 0, dayKey: todayKey };
}

export function expiredWaterWidgetSnapshot(snapshot: WaterWidgetSnapshot): WaterWidgetSnapshot {
  if (snapshot.state !== 'ready') {
    return snapshot;
  }

  return {
    ...snapshot,
    state: 'stale',
    drunkMl: 0,
    goalMl: 0,
    dayKey: '',
  };
}
