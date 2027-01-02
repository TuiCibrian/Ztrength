import { enUS } from 'date-fns/locale';

import { SETTINGS } from '@/constants/settingDefinitions';
import { activityRules, areSportsCompatible, sportIdsForHealthType } from '@/utils/activityEnergy';
import { localDayClosedRangeMaxMs, localDayStartMs } from '@/utils/calendarDate';
import {
  buildHealthActivityOverview,
  EMPTY_HEALTH_ACTIVITY_OVERVIEW,
  type HealthActivityRecord,
  healthActivityLookbackRange,
  healthTypeForExerciseType,
  logIsSameActivity,
  recordsAreSameActivity,
  selectAutoAddableRecords,
  sportForHealthType,
  timesOverlapEnough,
} from '@/utils/healthActivities';
import {
  formatHealthActivityDuration,
  formatHealthActivityWhen,
} from '@/utils/healthActivityFormat';

const MINUTE = 60_000;

function record(
  overrides: Partial<HealthActivityRecord> & { sourceRecordId: string }
): HealthActivityRecord {
  const startedAt = overrides.startedAt ?? new Date(2026, 5, 15, 8, 0, 0).getTime();
  const endedAt = overrides.endedAt ?? startedAt + 31 * MINUTE;
  return {
    healthType: 'running',
    sport: 'run',
    timezone: '+02:00',
    distanceM: 5200,
    caloriesKcal: 410,
    ...overrides,
    startedAt,
    endedAt,
  };
}

describe('health activities settings', () => {
  it('defaults bringing activities off and asking before adding on', () => {
    expect(SETTINGS.readHealthActivities.defaultValue).toBe(false);
    expect(SETTINGS.healthActivitiesAskBeforeAdding.defaultValue).toBe(true);
    expect(SETTINGS.readHealthActivities.parse('true')).toBe(true);
    expect(SETTINGS.healthActivitiesAskBeforeAdding.parse('false')).toBe(false);
  });
});

describe('health activities mapping and windows', () => {
  it('maps Health Connect exercise types to the sports table', () => {
    expect(healthTypeForExerciseType(79)).toBe('walking');
    expect(healthTypeForExerciseType(56)).toBe('running');
    expect(healthTypeForExerciseType(57)).toBe('running_treadmill');
    expect(healthTypeForExerciseType(64)).toBe('soccer');
    expect(healthTypeForExerciseType(70)).toBeNull();
    expect(sportForHealthType('running')).toBe('run');
    expect(sportForHealthType('running_treadmill')).toBe('run');
    expect(sportForHealthType('soccer')).toBe('football');
    expect(sportForHealthType('unknown')).toBeNull();
    expect(sportIdsForHealthType('swimming_pool')).toContain('swimming');
  });

  it('reads the last fourteen local days including today', () => {
    const now = new Date(2026, 5, 15, 12, 0, 0);
    const range = healthActivityLookbackRange(now);

    expect(activityRules.health.lookbackDays).toBe(14);
    expect(range.startTime).toBe(localDayStartMs(new Date(2026, 5, 2)));
    expect(range.endTime).toBe(localDayClosedRangeMaxMs(now));
  });

  it('needs more than half of the shorter window to overlap', () => {
    const start = new Date(2026, 5, 15, 8, 0, 0).getTime();
    const end = start + 31 * MINUTE;

    expect(timesOverlapEnough(start, end, start + 10 * MINUTE, end + 10 * MINUTE)).toBe(true);
    expect(timesOverlapEnough(start, end, start + 16 * MINUTE, end + 16 * MINUTE)).toBe(false);
    expect(timesOverlapEnough(start, end, start + 15.5 * MINUTE, end + 15.5 * MINUTE)).toBe(false);
    expect(timesOverlapEnough(start, end, end, end + 10 * MINUTE)).toBe(false);
    expect(timesOverlapEnough(start, end, start, end, 0.5)).toBe(true);
  });

  it('matches a source activity with a compatible sport', () => {
    const first = record({ sourceRecordId: 'r1' });
    const second = record({
      sourceRecordId: 'r2',
      startedAt: first.startedAt + 10 * MINUTE,
      endedAt: first.endedAt + 10 * MINUTE,
    });

    expect(recordsAreSameActivity(first, second)).toBe(true);
    expect(areSportsCompatible('run', 'run')).toBe(true);
    expect(recordsAreSameActivity(first, record({ sourceRecordId: 'r3', sport: 'walk' }))).toBe(
      false
    );
    expect(
      logIsSameActivity(first, {
        id: 'l1',
        activity: 'walk',
        startedAt: first.startedAt,
        completedAt: first.endedAt,
      })
    ).toBe(false);
    expect(
      logIsSameActivity(first, {
        id: 'l2',
        activity: 'run',
        startedAt: first.startedAt + 10 * MINUTE,
        completedAt: first.endedAt + 10 * MINUTE,
      })
    ).toBe(true);
  });
});

describe('health activities overview', () => {
  const base = new Date(2026, 5, 15, 8, 0, 0).getTime();

  it('puts untouched records in pending and hides dismissed ones', () => {
    const untouched = record({ sourceRecordId: 'r1' });
    const dismissed = record({
      sourceRecordId: 'r2',
      startedAt: base + 2 * 60 * MINUTE,
      endedAt: base + 2 * 60 * MINUTE + 30 * MINUTE,
    });

    const overview = buildHealthActivityOverview(
      [untouched, dismissed],
      [],
      [{ sourceRecordId: 'r2', decision: 'dismissed' }]
    );

    expect(overview.pending).toEqual([untouched]);
    expect(overview.logged).toEqual([]);
  });

  it('shows a record overlapping something logged here as already logged, and the local one wins', () => {
    const run = record({ sourceRecordId: 'r1' });
    const localLog = {
      id: 'local-1',
      activity: 'run',
      startedAt: base + 10 * MINUTE,
      completedAt: base + 41 * MINUTE,
    };

    const overview = buildHealthActivityOverview([run], [localLog], []);

    expect(overview.pending).toEqual([]);
    expect(overview.logged).toEqual([{ record: run, sport: 'run', workoutId: 'local-1' }]);
    expect(localLog).toEqual({
      id: 'local-1',
      activity: 'run',
      startedAt: base + 10 * MINUTE,
      completedAt: base + 41 * MINUTE,
    });
  });

  it('includes a record added earlier with its live workout', () => {
    const run = record({ sourceRecordId: 'r1' });
    const log = {
      id: 'w1',
      activity: 'run',
      startedAt: run.startedAt,
      completedAt: run.endedAt,
    };

    const overview = buildHealthActivityOverview(
      [run],
      [log],
      [{ sourceRecordId: 'r1', decision: 'added', workoutId: 'w1' }]
    );

    expect(overview.pending).toEqual([]);
    expect(overview.logged).toEqual([{ record: run, sport: 'run', workoutId: 'w1' }]);
  });

  it('remembers an added record after its workout is deleted and never asks again', () => {
    const run = record({ sourceRecordId: 'r1' });

    const overview = buildHealthActivityOverview(
      [run],
      [
        {
          id: 'w1',
          activity: 'run',
          startedAt: run.startedAt,
          completedAt: run.endedAt,
          deletedAt: 1,
        },
      ],
      [{ sourceRecordId: 'r1', decision: 'added', workoutId: 'w1' }]
    );

    expect(overview).toEqual(EMPTY_HEALTH_ACTIVITY_OVERVIEW);
  });

  it('marks a possible duplicate between source records as something to ask about', () => {
    const first = record({ sourceRecordId: 'r1' });
    const second = record({
      sourceRecordId: 'r2',
      startedAt: first.startedAt + 5 * MINUTE,
      endedAt: first.endedAt + 5 * MINUTE,
    });
    const alone = record({
      sourceRecordId: 'r3',
      startedAt: base + 3 * 60 * MINUTE,
      endedAt: base + 3 * 60 * MINUTE + 45 * MINUTE,
      healthType: 'biking',
      sport: 'cycling',
    });

    const overview = buildHealthActivityOverview([first, second, alone], [], []);

    expect(overview.pending).toHaveLength(3);
    expect(selectAutoAddableRecords(overview)).toEqual([alone]);
  });

  it('does not auto-add a record that overlaps a different source already logged', () => {
    const logged = record({ sourceRecordId: 'r1' });
    const possible = record({
      sourceRecordId: 'r2',
      startedAt: logged.startedAt + 8 * MINUTE,
      endedAt: logged.endedAt + 8 * MINUTE,
    });
    const local = {
      id: 'local-1',
      activity: 'run',
      startedAt: logged.startedAt,
      completedAt: logged.startedAt + 10 * MINUTE,
    };

    const overview = buildHealthActivityOverview([logged, possible], [local], []);

    expect(overview.logged.map((item) => item.record.sourceRecordId)).toEqual(['r1']);
    expect(overview.pending.map((item) => item.sourceRecordId)).toEqual(['r2']);
    expect(selectAutoAddableRecords(overview)).toEqual([]);
  });
});

describe('health activity formatting', () => {
  const t = ((key: string, params?: Record<string, unknown>) =>
    params ? `${key}:${JSON.stringify(params)}` : key) as never;
  const formatInteger = (value: number) => String(value);

  it('names today, yesterday and older dates', () => {
    const now = new Date(2026, 5, 15, 19, 0, 0);
    const today = new Date(2026, 5, 15, 8, 10, 0).getTime();
    const yesterday = new Date(2026, 5, 14, 19, 0, 0).getTime();
    const older = new Date(2026, 5, 10, 19, 0, 0).getTime();

    expect(formatHealthActivityWhen(today, now, enUS, t)).toContain(
      'healthConnect.activities.whenToday'
    );
    expect(formatHealthActivityWhen(yesterday, now, enUS, t)).toContain(
      'healthConnect.activities.whenYesterday'
    );
    expect(formatHealthActivityWhen(older, now, enUS, t)).toContain(
      'healthConnect.activities.whenDate'
    );
  });

  it('formats minutes and hours with the app number formatter', () => {
    expect(formatHealthActivityDuration(31 * 60, t, formatInteger)).toBe(
      'cardio.durationMinutes:{"minutes":"31"}'
    );
    expect(formatHealthActivityDuration(65 * 60, t, formatInteger)).toBe(
      'cardio.durationHoursMinutes:{"hours":"1","minutes":"5"}'
    );
    expect(formatHealthActivityDuration(120 * 60, t, formatInteger)).toBe(
      'cardio.durationHours:{"hours":"2"}'
    );
  });
});
