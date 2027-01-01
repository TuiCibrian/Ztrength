import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..', '..');

function code(...segments: string[]): string {
  return readFileSync(join(root, ...segments), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

describe('month report card on Home', () => {
  it('is mounted once by HomeBody, which reads no month-report data itself', () => {
    const body = code('components', 'home', 'HomeBody.tsx');

    expect([...body.matchAll(/<MonthReportHomeCard\b/g)]).toHaveLength(1);
    expect(body).not.toMatch(
      /TrainingStatsRepository|monthReportDismissedMonth|useTrainingStatsData/
    );
  });

  it('reads the dismissal through the settings service and checks the offering window', () => {
    const card = code('components', 'stats', 'MonthReportHomeCard.tsx');

    expect(card).toMatch(/SettingsService\.get\(SETTINGS\.monthReportDismissedMonth\)/);
    expect(card).toMatch(/SettingsService\.set\(SETTINGS\.monthReportDismissedMonth/);
    expect(card).toMatch(/trainingRules\.monthReport\.offerLastDay/);
    expect(card).toMatch(/useLocalToday\(\)/);
  });

  it('loads the statistics dataset once in the monthly reports card', () => {
    const card = code('components', 'stats', 'MonthReportsCard.tsx');

    expect(card).toMatch(/useTrainingStatsData\(\s*providedWorkouts === undefined\s*\)/);
    expect(card).toMatch(/monthsWithWorkouts\(/);
  });

  it('sits behind the workout lock on the month report screen', () => {
    const screenSource = code('app', 'app', 'workout', 'month-report.tsx');

    expect(screenSource).toMatch(/<ScreenHeader[\s\S]*lockArea="workout"/);
    expect(screenSource.indexOf('<ScreenHeader')).toBeLessThan(
      screenSource.indexOf('<AreaLockGate')
    );
    expect(screenSource).toMatch(/<AreaLockGate area="workout">/);
    expect(screenSource).toMatch(/useTrainingStatsData\(!locked\)/);
  });
});
