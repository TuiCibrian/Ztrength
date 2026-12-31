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

  it('does not number warm-ups', () => {
    expect(setNumbers(rows)).toEqual([null, 1]);
    expect(setNumbers(setSetType(rows, 0, 'drop_set'))).toEqual([1, 2]);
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
});
