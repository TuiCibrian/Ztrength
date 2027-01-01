import {
  addSet,
  hasInvalidRow,
  parseRepsText,
  parseWeightText,
  removeSet,
  rowsFromUniform,
  setNumbers,
  setSetType,
  settleField,
  summarizeRows,
  typeDistance,
  typeDuration,
  typeReps,
  typeWeight,
} from '@/utils/routineSets';

const rows = [
  { reps: 12, weightKg: 20, setType: 'warmup' },
  { reps: 8, weightKg: 60, setType: 'normal' },
];

const same = (value: number) => value;

describe('utils/routineSets', () => {
  it('builds rows from uniform metadata', () => {
    expect(rowsFromUniform({ sets: 2, reps: 10, weight: 40 })).toEqual([
      { reps: 10, weightKg: 40, setType: 'normal' },
      { reps: 10, weightKg: 40, setType: 'normal' },
    ]);
    expect(rowsFromUniform({ sets: 0, reps: 10, weight: 0 })).toHaveLength(1);
  });

  it('summarizes from the first normal row', () => {
    expect(summarizeRows(rows)).toEqual({ sets: 2, reps: 8, weight: 60, setType: 'warmup' });
  });

  it('copies the last set and never removes the only one', () => {
    expect(addSet(rows)[2]).toEqual({ reps: 8, weightKg: 60, setType: 'normal' });
    expect(removeSet(rows, 0)).toEqual([rows[1]]);
    expect(removeSet([rows[0]], 0)).toEqual([rows[0]]);
  });

  it('adds a normal set after a drop or failure set', () => {
    expect(addSet([{ reps: 8, weightKg: 60, setType: 'drop_set' }])[1]).toEqual({
      reps: 8,
      weightKg: 60,
      setType: 'normal',
    });
    expect(addSet([{ reps: 8, weightKg: 60, setType: 'failure' }])[1].setType).toBe('normal');
    expect(addSet([{ reps: 8, weightKg: 60, setType: 'warmup' }])[1].setType).toBe('warmup');
  });

  it('does not number warm-ups, drop sets or failure sets', () => {
    expect(setNumbers(rows)).toEqual([null, 1]);
    expect(setNumbers(setSetType(rows, 0, 'drop_set'))).toEqual([null, 1]);
    expect(setNumbers(setSetType(rows, 0, 'failure'))).toEqual([null, 1]);
    expect(setNumbers([...rows, { reps: 6, weightKg: 80, setType: 'failure' }])).toEqual([
      null,
      1,
      null,
    ]);
  });

  it('parses strictly with a decimal comma or point', () => {
    expect(parseWeightText('62,5')).toBe(62.5);
    expect(parseWeightText('62.')).toBe(62);
    expect(parseWeightText('')).toBeNull();
    expect(parseWeightText('6a')).toBeNull();
    expect(parseRepsText('0')).toBeNull();
    expect(parseRepsText('2,5')).toBeNull();
  });

  it('keeps the typed text, and the last good number, while a field is wrong', () => {
    const emptied = typeReps(rows, 1, '');

    expect(emptied[1]).toMatchObject({ reps: 8, repsText: '' });
    expect(hasInvalidRow(emptied, false)).toBe(true);
    expect(settleField(emptied, 1, 'reps', false)[1].repsText).toBe('');
  });

  it('drops the text of a good field once it is left', () => {
    const typed = typeWeight(rows, 1, '62,5', same, false);

    expect(typed[1]).toMatchObject({ weightKg: 62.5, weightText: '62,5' });
    expect(settleField(typed, 1, 'weight', false)[1]).toEqual({
      reps: 8,
      weightKg: 62.5,
      setType: 'normal',
    });
  });

  it('treats an empty weight as none only for bodyweight', () => {
    expect(hasInvalidRow(typeWeight(rows, 1, '', same, false), false)).toBe(true);
    const bodyweight = typeWeight(rows, 1, '', same, true);

    expect(hasInvalidRow(bodyweight, true)).toBe(false);
    expect(bodyweight[1].weightKg).toBe(0);
  });

  it('types time and distance, validates them and settles their text', () => {
    const timed = typeDuration(rows, 1, '1:30');
    expect(timed[1]).toMatchObject({ durationS: 90, durationText: '1:30' });
    expect(hasInvalidRow(timed, false)).toBe(false);
    expect(settleField(timed, 1, 'duration', false)[1]).not.toHaveProperty('durationText');

    const badTime = typeDuration(rows, 1, '1:99');
    expect(hasInvalidRow(badTime, false)).toBe(true);

    const distance = typeDistance(rows, 1, '30', (v) => v);
    expect(distance[1]).toMatchObject({ distanceM: 30, distanceText: '30' });
    expect(settleField(distance, 1, 'distance', false)[1]).not.toHaveProperty('distanceText');
    expect(
      hasInvalidRow(
        typeDistance(rows, 1, '', (v) => v),
        false
      )
    ).toBe(true);
  });

  it('copies the tracked values when adding a set', () => {
    const next = addSet([
      { reps: 0, weightKg: 0, setType: 'normal', durationS: 45, distanceM: 20 },
    ]);
    expect(next[1]).toMatchObject({ durationS: 45, distanceM: 20, setType: 'normal' });
  });

  it('copies only the typed fields of the exercise when adding a typed set', () => {
    const next = addSet(
      [{ reps: 14, weightKg: 0, setType: 'normal', durationS: 45, distanceM: 20 }],
      'duration'
    );
    expect(next[1]).toEqual({
      reps: 0,
      weightKg: 0,
      setType: 'normal',
      durationS: 45,
    });
  });
});
