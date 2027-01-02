import {
  Activity,
  Bike,
  BoxingGlove,
  CircleDot,
  Flower2,
  Footprints,
  Goal,
  GolfBall,
  Hand,
  IceSkate,
  Kayak,
  type LucideIcon,
  Mountain,
  MountainSnow,
  Music,
  PersonStanding,
  Shuttlecock,
  Snowflake,
  StretchHorizontal,
  Swords,
  TableTennis,
  TennisBall,
  Volleyball,
  Waves,
  Zap,
} from 'lucide-react-native';

import {
  ACTIVITY_DRAWINGS,
  type ActivityEffort,
  isActivityDrawing,
  isActivityEffort,
} from '@/utils/activityEnergy';

const ACTIVITY_ICONS: Record<string, LucideIcon> = {
  walk: Footprints,
  run: Zap,
  cycling: Bike,
  swimming: Waves,
  football: Goal,
  padel: CircleDot,
  tennis: TennisBall,
  hiking: Mountain,
  basketball: CircleDot,
  volleyball: Volleyball,
  badminton: Shuttlecock,
  table_tennis: TableTennis,
  rowing: Kayak,
  elliptical: PersonStanding,
  dancing: Music,
  yoga: Flower2,
  pilates: StretchHorizontal,
  climbing: MountainSnow,
  martial_arts: Swords,
  boxing: BoxingGlove,
  skiing: Snowflake,
  snowboarding: MountainSnow,
  skating: IceSkate,
  golf: GolfBall,
  handball: Hand,
};

export const ACTIVITY_DRAWING_OPTIONS = ACTIVITY_DRAWINGS.filter((drawing) =>
  Object.hasOwn(ACTIVITY_ICONS, drawing)
);

export function activityIcon(drawing: string | null | undefined): LucideIcon {
  return (drawing && ACTIVITY_ICONS[drawing]) || Activity;
}

export function activityNameKey(drawing: string): string {
  return `workout.activity.sports.${drawing}`;
}

export function isCardioWorkout(log: { type?: string | null; activity?: string | null }): boolean {
  return log.type === 'cardio' || Boolean(log.activity);
}

export function normalizeActivitySearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLocaleLowerCase();
}

export function matchesActivitySearch(label: string, query: string): boolean {
  const normalizedQuery = normalizeActivitySearch(query);
  return normalizedQuery.length === 0 || normalizeActivitySearch(label).includes(normalizedQuery);
}

export type ActivityUsageLog = {
  activity: string | null | undefined;
  workoutName: string | null | undefined;
  durationS: number;
  distanceM: number | null | undefined;
  effort?: ActivityEffort | null;
  completedAt: number;
};

export type ActivityUsageEntry = {
  key: string;
  activity: string;
  name: string;
  effort: ActivityEffort;
  count: number;
  lastDurationS: number;
  lastDistanceM: number | null;
};

type UsageAccumulator = {
  key: string;
  activity: string;
  name: string;
  effort: ActivityEffort;
  count: number;
  lastDurationS: number;
  lastDistanceM: number | null;
  lastAt: number;
};

export function rankActivityUsage(
  logs: readonly ActivityUsageLog[],
  limit = 4
): ActivityUsageEntry[] {
  const byKey = new Map<string, UsageAccumulator>();
  for (const log of logs) {
    if (!isActivityDrawing(log.activity)) {
      continue;
    }

    const name = (log.workoutName ?? '').trim() || log.activity;
    const key = `${log.activity}\u0000${name}`;
    const entry = byKey.get(key) ?? {
      key,
      activity: log.activity,
      name,
      effort: 'normal' as ActivityEffort,
      count: 0,
      lastDurationS: 0,
      lastDistanceM: null,
      lastAt: -Infinity,
    };
    entry.count += 1;
    if (log.completedAt >= entry.lastAt) {
      entry.lastAt = log.completedAt;
      entry.lastDurationS = Math.max(0, Math.round(log.durationS));
      entry.lastDistanceM =
        typeof log.distanceM === 'number' && log.distanceM > 0 ? log.distanceM : null;
      entry.effort = isActivityEffort(log.effort) ? log.effort : 'normal';
      if ((log.workoutName ?? '').trim()) {
        entry.name = name;
      }
    }

    byKey.set(key, entry);
  }

  return [...byKey.values()]
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.lastAt - a.lastAt ||
        a.name.localeCompare(b.name) ||
        a.activity.localeCompare(b.activity)
    )
    .slice(0, Math.max(0, limit))
    .map(({ lastAt: _lastAt, ...entry }) => entry);
}
