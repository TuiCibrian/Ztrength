import { readFileSync } from 'fs';
import { join } from 'path';

const read = (relative: string) =>
  readFileSync(join(__dirname, '..', '..', '..', relative), 'utf8');

describe('live session volume uses the body weight', () => {
  it('passes the body weight and count both to sessionTotals in both session views', () => {
    const training = read('components/workout/WorkoutTrainingView.tsx');
    const screen = read('app/app/workout/workout-session.tsx');

    expect(training).toMatch(
      /sessionTotals\(sets,\s*\{\s*bodyWeightKg,\s*countBothExerciseIds,?\s*\}\)/
    );
    expect(screen).toMatch(
      /sessionTotals\(sets,\s*\{\s*bodyWeightKg,\s*countBothExerciseIds\s*\}\)/
    );
    expect(screen).toMatch(/bodyWeightKg=\{bodyWeightKg\}/);
  });
});
