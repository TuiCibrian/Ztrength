import { readFileSync } from 'node:fs';
import path from 'node:path';

import { MUSCLE_GROUP_MUSCLES } from '@/database/models/muscleGroupMuscles';

describe('muscleGroupMuscles', () => {
  it('maps both vocabularies to the muscles they train', () => {
    expect(MUSCLE_GROUP_MUSCLES.chest).toEqual(['chest']);
    expect(MUSCLE_GROUP_MUSCLES.back).toEqual(['back']);
    expect(MUSCLE_GROUP_MUSCLES.shoulders).toEqual(['shoulders']);
    expect(MUSCLE_GROUP_MUSCLES.abs).toEqual(['abs']);
    expect(MUSCLE_GROUP_MUSCLES.abdomen).toEqual(['abs']);
    expect(MUSCLE_GROUP_MUSCLES.core).toEqual(['abs']);
    expect(MUSCLE_GROUP_MUSCLES.biceps).toEqual(['biceps']);
    expect(MUSCLE_GROUP_MUSCLES.triceps).toEqual(['triceps']);
    expect(MUSCLE_GROUP_MUSCLES.forearms).toEqual(['forearms']);
    expect(MUSCLE_GROUP_MUSCLES.quads).toEqual(['quadriceps']);
    expect(MUSCLE_GROUP_MUSCLES.hamstrings).toEqual(['hamstrings']);
    expect(MUSCLE_GROUP_MUSCLES.glutes).toEqual(['glutes']);
    expect(MUSCLE_GROUP_MUSCLES.calves).toEqual(['calves']);
    expect(MUSCLE_GROUP_MUSCLES.arms).toEqual(['biceps', 'triceps']);
    expect(MUSCLE_GROUP_MUSCLES.legs).toEqual(['quadriceps', 'hamstrings', 'glutes']);
    expect(MUSCLE_GROUP_MUSCLES.cardio).toEqual([]);
    expect(MUSCLE_GROUP_MUSCLES.full_body).toEqual([]);
    expect(MUSCLE_GROUP_MUSCLES.other).toEqual([]);
  });

  it('covers every name in the MuscleGroup union', () => {
    const source = readFileSync(path.join(__dirname, '..', 'Exercise.ts'), 'utf8');
    const union = source.slice(
      source.indexOf('export type MuscleGroup ='),
      source.indexOf(';', source.indexOf('export type MuscleGroup ='))
    );
    const names = [...union.matchAll(/'([a-z_]+)'/g)].map((match) => match[1]);

    expect(names.length).toBeGreaterThan(0);
    expect(Object.keys(MUSCLE_GROUP_MUSCLES).sort()).toEqual([...names].sort());
  });
});
