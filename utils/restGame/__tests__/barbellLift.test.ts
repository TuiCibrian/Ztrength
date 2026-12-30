import { barbellDrop, BENCH_SEGMENTS } from '../barbellLift';

const { downEnd, holdEnd, upEnd } = BENCH_SEGMENTS;

test.each([
  ['locked out at the start', 0, 0],
  ['halfway down', downEnd / 2, 0.5],
  ['on the chest', downEnd, 1],
  ['held on the chest', (downEnd + holdEnd) / 2, 1],
  ['halfway up', (holdEnd + upEnd) / 2, 0.5],
  ['locked out again', upEnd, 0],
  ['still locked out after the rep', upEnd + 500, 0],
])('the bar is %s', (_name, clockMs, drop) => {
  expect(barbellDrop(clockMs, BENCH_SEGMENTS)).toBeCloseTo(drop);
});
