import { coachDayLabel } from '@/utils/coachContext/dayLabel';
import type { ContextText } from '@/utils/coachContext/types';
import { compareTrackingSets, resolvedTrackingType } from '@/utils/exerciseTracking';
import { formatTrackingDisplaySummary } from '@/utils/trackingFormat';

export type LiftSet = {
  weight: number;
  reps: number;
  durationS?: number | null;
  distanceM?: number | null;
  rir: number | null;
};

export type LiftSession = { day: Date; sets: LiftSet[] };

export type LiftHistoryInput = {
  exerciseName: string;
  unit: 'kg' | 'lbs';
  trackingType?: string | null;
  loaded: boolean;
  sessions: LiftSession[];
  totalSessions: number;
  bestE1rm: number | null;
  shortCount: number;
};

function oneDecimal(value: number): string {
  return String(Math.round(value * 10) / 10);
}

function setText(set: LiftSet, input: LiftHistoryInput): string {
  const resolved = input.trackingType
    ? resolvedTrackingType(input.trackingType, {
        weight: set.weight,
        reps: set.reps,
        durationS: set.durationS,
        distanceM: set.distanceM,
      })
    : null;
  const summary = resolved
    ? formatTrackingDisplaySummary(
        input.trackingType,
        {
          weight: set.weight,
          reps: set.reps,
          durationS: set.durationS,
          distanceM: set.distanceM,
        },
        {
          unit: input.unit,
          units: input.unit === 'lbs' ? 'imperial' : 'metric',
          locale: 'en-US',
          repsLabel: 'reps',
        }
      )
    : null;
  const work =
    summary ??
    (input.loaded ? `${oneDecimal(set.weight)} ${input.unit} x ${set.reps}` : `${set.reps} reps`);

  return set.rir === null ? work : `${work} @RIR ${set.rir}`;
}

function topSet(sets: LiftSet[], trackingType?: string | null): LiftSet {
  if (trackingType) {
    return sets.reduce((best, set) =>
      compareTrackingSets({ trackingType }, set, best) > 0 ? set : best
    );
  }

  return sets.reduce((best, set) =>
    set.weight > best.weight || (set.weight === best.weight && set.reps > best.reps) ? set : best
  );
}

export function formatLiftHistory(input: LiftHistoryInput): ContextText | null {
  if (input.sessions.length === 0) {
    return null;
  }

  const heading = `Recent sessions of ${input.exerciseName} (from the app, newest first):`;
  const summary = [`- Completed sessions of this exercise: ${input.totalSessions}.`];
  if (input.loaded && input.bestE1rm !== null) {
    summary.push(
      `- Best estimated 1RM in the sessions above: ${oneDecimal(input.bestE1rm)} ${input.unit}.`
    );
  }

  const longLines = input.sessions.map(
    (session) =>
      `- ${coachDayLabel(session.day)}: ${session.sets.map((set) => setText(set, input)).join(', ')}.`
  );
  const shortLines = input.sessions
    .slice(0, input.shortCount)
    .map(
      (session) =>
        `- ${coachDayLabel(session.day)}: top set ${setText(topSet(session.sets, input.trackingType), input)}.`
    );

  return {
    short: [heading, ...summary, ...shortLines].join('\n'),
    long: [heading, ...summary, ...longLines].join('\n'),
  };
}
