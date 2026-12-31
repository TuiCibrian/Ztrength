import {
  addNewExercises,
  appendExercises,
  arrangeExercises,
  type RoutineExercise,
  toggleSuperset,
  withRows,
} from '@/utils/routineExercises';

let mockUuid = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `group-${++mockUuid}` }));

const input = (id: string) => ({
  id,
  name: id,
  sets: 1,
  reps: 10,
  weight: 0,
  isBodyweight: false,
  setRows: [{ reps: 10, weightKg: 0, setType: 'normal' }],
});

const list = () => appendExercises([], [input('a'), input('b'), input('c')]);
const groups = (exercises: RoutineExercise[]) => exercises.map((item) => item.groupId);

describe('utils/routineExercises', () => {
  it('gives a repeated exercise its own key and skips it when adding from the picker', () => {
    const repeated = appendExercises([], [input('a'), input('a')]);

    expect(repeated.map((item) => item.key)).toEqual(['a', 'a#2']);
    expect(addNewExercises(repeated, [input('a'), input('b')])).toHaveLength(3);
  });

  it('keeps the derived numbers in step with the rows', () => {
    const next = withRows(list()[0], [
      { reps: 5, weightKg: 80, setType: 'normal' },
      { reps: 5, weightKg: 80, setType: 'normal' },
    ]);

    expect(next).toMatchObject({ sets: 2, reps: 5, weight: 80 });
  });

  it('links with the next exercise and unlinks both when only one would remain', () => {
    const linked = toggleSuperset(list(), 'a');

    expect(linked[0].groupId).toBeTruthy();
    expect(linked[1].groupId).toBe(linked[0].groupId);
    expect(linked[2].groupId).toBeUndefined();
    expect(groups(toggleSuperset(linked, 'a'))).toEqual([undefined, undefined, undefined]);
  });

  it('breaks a superset that a reorder separated', () => {
    const arranged = arrangeExercises(toggleSuperset(list(), 'a'), {
      orderedIds: ['a', 'c', 'b'],
      removedIds: [],
    });

    expect(arranged.map((item) => item.key)).toEqual(['a', 'c', 'b']);
    expect(groups(arranged)).toEqual([undefined, undefined, undefined]);
  });
});
