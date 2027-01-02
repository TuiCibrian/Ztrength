import {
  ACTIVITY_DRAWINGS,
  activityRules,
  areSportsCompatible,
  customMetFor,
  estimateActivityKcal,
  isActivityDrawing,
  isActivityEffort,
  metForActivity,
  metForSport,
  netKcalFromMet,
  sportIdsForHealthType,
  sportInvolvesSteps,
  stepsDuringActivity,
  stepsPerMinuteForSport,
  stepsToKcal,
} from '@/utils/activityEnergy';

describe('activity energy', () => {
  it('reads MET values from the sports table by sport and effort', () => {
    expect(activityRules.restMet).toBe(1);
    expect(activityRules.kcalPerStep).toBe(0.04);
    expect(metForSport('walk', 'normal')).toBe(3.5);
    expect(metForSport('run', 'hard')).toBe(10.5);
    expect(metForSport('unknown', 'normal')).toBeNull();
    expect(metForActivity('walk', 'easy')).toBe(2.8);
    expect(metForActivity('unknown', 'easy')).toBe(customMetFor('easy'));
    expect(customMetFor('hard')).toBe(activityRules.customMet.hard);
  });

  it('lists about twenty-five sports with increasing MET values and drawings', () => {
    expect(Object.keys(activityRules.sports)).toHaveLength(25);
    expect(ACTIVITY_DRAWINGS).toHaveLength(25);
    for (const [sport, entry] of Object.entries(activityRules.sports)) {
      expect(entry.drawing).toBe(sport);
      expect(entry.met.easy).toBeLessThan(entry.met.normal);
      expect(entry.met.normal).toBeLessThan(entry.met.hard);
      expect(entry.met.easy).toBeGreaterThan(activityRules.restMet);
    }
    expect(isActivityDrawing('run')).toBe(true);
    expect(isActivityDrawing('surprise')).toBe(false);
    expect(isActivityEffort('normal')).toBe(true);
    expect(isActivityEffort('medium')).toBe(false);
  });

  it('subtracts resting energy from the MET estimate', () => {
    expect(netKcalFromMet(3.5, 70, 3600)).toBeCloseTo(183.75);
    expect(
      estimateActivityKcal({ sport: 'walk', effort: 'normal', weightKg: 70, durationS: 3600 })
    ).toBe(184);
    expect(
      estimateActivityKcal({ sport: 'walk', effort: 'normal', weightKg: 70, durationMs: 3_600_000 })
    ).toBe(184);
    expect(
      estimateActivityKcal({
        sport: 'walk',
        effort: 'normal',
        weightKg: 70,
        durationS: 3600,
        caloriesOverride: 420,
      })
    ).toBe(420);
    expect(
      estimateActivityKcal({ sport: 'walk', effort: 'normal', weightKg: 0, durationS: 3600 })
    ).toBe(0);
    expect(
      estimateActivityKcal({ sport: 'walk', effort: 'normal', weightKg: 70, durationS: 0 })
    ).toBe(0);
  });

  it('estimates steps of step-based sports and their calories', () => {
    expect(stepsPerMinuteForSport('walk')).toBe(95);
    expect(stepsPerMinuteForSport('cycling')).toBe(0);
    expect(sportInvolvesSteps('hiking')).toBe(true);
    expect(sportInvolvesSteps('swimming')).toBe(false);
    expect(stepsDuringActivity('walk', 600)).toBe(950);
    expect(stepsDuringActivity('cycling', 600)).toBe(0);
    expect(stepsToKcal(10_000)).toBe(400);
    expect(stepsToKcal(-5)).toBe(0);
  });

  it('matches health activity types to compatible sports', () => {
    expect(sportIdsForHealthType('running')).toContain('run');
    expect(sportIdsForHealthType('running_treadmill')).toContain('run');
    expect(areSportsCompatible('run', 'run')).toBe(true);
    expect(areSportsCompatible('tennis', 'tennis')).toBe(true);
    expect(areSportsCompatible('run', 'walk')).toBe(false);
    expect(areSportsCompatible('unknown', 'unknown')).toBe(true);
    expect(areSportsCompatible('unknown', 'walk')).toBe(false);
  });
});
