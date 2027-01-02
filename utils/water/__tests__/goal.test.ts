import {
  automaticWaterGoalMl,
  clampManualWaterGoalMl,
  resolveWaterGoal,
  resolveWaterGoalMl,
  workoutWaterBonusMl,
} from '@/utils/water/goal';

describe('water goal', () => {
  it('rounds the weight-based goal to the rule step', () => {
    expect(automaticWaterGoalMl(82.4)).toBe(2500);
    expect(automaticWaterGoalMl(70)).toBe(2100);
    expect(automaticWaterGoalMl(0)).toBeNull();
    expect(automaticWaterGoalMl(null)).toBeNull();
  });

  it('rounds the workout bonus up and down to fifty millilitres', () => {
    expect(workoutWaterBonusMl(60 * 60 * 1000)).toBe(500);
    expect(workoutWaterBonusMl(30 * 60 * 1000)).toBe(250);
    expect(workoutWaterBonusMl(45 * 60 * 1000)).toBe(400);
    expect(workoutWaterBonusMl(2 * 60 * 60 * 1000)).toBe(1000);
    expect(workoutWaterBonusMl(0)).toBe(0);
    expect(workoutWaterBonusMl(Number.NaN)).toBe(0);
  });

  it('falls back to the manual goal without a weight and clamps it inside the limits', () => {
    expect(resolveWaterGoalMl({ weightKg: null, manualGoalMl: 2000 })).toBe(2000);
    expect(resolveWaterGoalMl({ automatic: false, manualGoalMl: 2000, weightKg: 70 })).toBe(2000);
    expect(clampManualWaterGoalMl(100)).toBe(500);
    expect(clampManualWaterGoalMl(999999)).toBe(10000);
    expect(resolveWaterGoalMl({ weightKg: null })).toBeNull();
  });

  it('adds the workout bonus to the base goal and lets the caller switch it off', () => {
    expect(
      resolveWaterGoal({
        weightKg: 82.4,
        workoutDurationMs: 60 * 60 * 1000,
        includeWorkoutBonus: true,
      })
    ).toEqual({
      baseMl: 2500,
      workoutBonusMl: 500,
      totalMl: 3000,
      source: 'automatic',
    });
    expect(
      resolveWaterGoalMl({
        weightKg: 82.4,
        workoutDurationMs: 60 * 60 * 1000,
        includeWorkoutBonus: false,
      })
    ).toBe(2500);
  });
});
