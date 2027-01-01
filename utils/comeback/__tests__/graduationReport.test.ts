import { buildGraduationReport } from '@/utils/comeback/graduationReport';
import { DEFAULT_COMEBACK_STATE } from '@/utils/comeback/comebackState';

it('counts actual completed short sessions and excludes later maintenance activity', () => {
  const report = buildGraduationReport(
    {
      ...DEFAULT_COMEBACK_STATE,
      status: 'ended',
      track: 'workout',
      startedAt: 0,
      endedAt: 1800000,
    },
    [
      { startedAt: 0, completedAt: 600000, sessionVariant: 'adaptive_10' },
      { startedAt: 600000, completedAt: 1800000 },
      { startedAt: 1800000, completedAt: 2400000 },
      { startedAt: 1200000 },
    ],
    3,
    3000000
  );
  expect(report).toMatchObject({
    workouts: 2,
    shortWorkouts: 1,
    trainingMinutes: 30,
    includesNutrition: false,
  });
});

it('does not count paused time as training minutes', () => {
  const report = buildGraduationReport(
    {
      ...DEFAULT_COMEBACK_STATE,
      status: 'ended',
      track: 'workout',
      startedAt: 0,
      endedAt: 3_600_000,
    },
    [{ startedAt: 0, completedAt: 3_600_000, pausedMs: 1_200_000, sessionVariant: 'adaptive_10' }],
    0,
    3_600_000
  );

  expect(report.trainingMinutes).toBe(40);
});
