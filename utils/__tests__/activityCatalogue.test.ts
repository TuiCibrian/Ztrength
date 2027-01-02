import { ACTIVITY_DRAWINGS } from '@/utils/activityEnergy';
import {
  ACTIVITY_DRAWING_OPTIONS,
  activityIcon,
  activityNameKey,
  isCardioWorkout,
  matchesActivitySearch,
  rankActivityUsage,
} from '@/utils/activityCatalogue';

describe('activity catalogue', () => {
  it('has an icon for every sport in the rules table', () => {
    expect(ACTIVITY_DRAWINGS).toHaveLength(25);
    expect(ACTIVITY_DRAWING_OPTIONS).toHaveLength(25);
    for (const drawing of ACTIVITY_DRAWINGS) {
      expect(activityIcon(drawing)).toBeTruthy();
      expect(activityNameKey(drawing)).toBe(`workout.activity.sports.${drawing}`);
    }
    expect(activityIcon('unknown')).toBeTruthy();
  });

  it('searches without accents or case', () => {
    expect(matchesActivitySearch('Natación', 'natacion')).toBe(true);
    expect(matchesActivitySearch('Pádel', 'PADEL')).toBe(true);
    expect(matchesActivitySearch('Fútbol', 'tenis')).toBe(false);
    expect(matchesActivitySearch('Fútbol', '  ')).toBe(true);
  });

  it('ranks the activities done most often and keeps the last duration or distance', () => {
    const ranked = rankActivityUsage(
      [
        {
          activity: 'padel',
          workoutName: 'Pádel',
          durationS: 5400,
          distanceM: null,
          effort: 'normal',
          completedAt: 100,
        },
        {
          activity: 'run',
          workoutName: 'Correr',
          durationS: 1800,
          distanceM: 5200,
          effort: 'hard',
          completedAt: 200,
        },
        {
          activity: 'padel',
          workoutName: 'Pádel',
          durationS: 3600,
          distanceM: 0,
          effort: 'hard',
          completedAt: 300,
        },
        {
          activity: 'unknown',
          workoutName: 'Other',
          durationS: 600,
          distanceM: null,
          completedAt: 400,
        },
      ],
      4
    );

    expect(ranked).toEqual([
      {
        key: 'padel\u0000Pádel',
        activity: 'padel',
        name: 'Pádel',
        effort: 'hard',
        count: 2,
        lastDurationS: 3600,
        lastDistanceM: null,
      },
      {
        key: 'run\u0000Correr',
        activity: 'run',
        name: 'Correr',
        effort: 'hard',
        count: 1,
        lastDurationS: 1800,
        lastDistanceM: 5200,
      },
    ]);
  });

  it('identifies cardio logs by type or stored activity', () => {
    expect(isCardioWorkout({ type: 'cardio', activity: 'padel' })).toBe(true);
    expect(isCardioWorkout({ type: null, activity: 'padel' })).toBe(true);
    expect(isCardioWorkout({ type: 'strength', activity: null })).toBe(false);
  });
});
