import { readFileSync } from 'fs';
import { join } from 'path';

const read = (relative: string) =>
  readFileSync(join(__dirname, '..', '..', '..', relative), 'utf8');

describe('work timer drop-set handoff', () => {
  it('checks the timed set with the same helper as manual completion', () => {
    const training = read('components/workout/WorkoutTrainingView.tsx');

    expect(training).toMatch(
      /workTimerRestSuppressed\(sets,\s*currentBlock,\s*timedSetId\.current\)/
    );
    expect(training).toMatch(/timedSetId\.current\s*=\s*setId/);
    expect(training).not.toMatch(/isDropSet\(currentBlock\.focus\)/);
  });
});
