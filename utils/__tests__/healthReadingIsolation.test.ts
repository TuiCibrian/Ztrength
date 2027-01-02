import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative, sep } from 'path';

import { COACH_DATA_LABELS } from '@/utils/rules/coach';

const ROOT = join(__dirname, '..', '..');

const SKIPPED_DIRECTORIES = new Set([
  'node_modules',
  'vendor',
  'dist',
  'android',
  'ios',
  '.expo',
  'docs',
  'scripts',
  'premium-worker',
  'infra',
  'gameboy',
  'tiny-decision-model',
  'coach-context-model',
  'workout-voice-model',
  'public',
  'screenshots',
  'tests',
  'lang',
  '__tests__',
]);

const ALLOWED_FILES = [
  'components/health/HealthHistoryModal.tsx',
  'components/health/HealthKindCard.tsx',
  'components/health/HealthLineChart.tsx',
  'components/health/HealthReadingModal.tsx',
  'components/health/HealthScreen.tsx',
  'components/health/HealthSettingsModal.tsx',
  'components/modals/DataLogModal.tsx',
  'components/modals/DataSettingsModal.tsx',
  'components/modals/GenericEditModal/entityEditConfig.ts',
  'components/modals/GenericEditModal/useEditRecord.ts',
  'components/modals/dataLogActions.ts',
  'components/modals/dataLogModalCopy.ts',
  'components/modals/dataLogModals.tsx',
  'constants/exportImport.ts',
  'database/database-instance.ts',
  'database/exportDbCore.ts',
  'database/healthReadingCrypto.ts',
  'database/importDb.ts',
  'database/migrations/2027/01/migration-v55.ts',
  'database/models/HealthReading.ts',
  'database/models/index.ts',
  'database/schema.ts',
  'database/schemaToZod.ts',
  'database/services/HealthReadingService.ts',
  'database/v13Schema.ts',
  'database/verify.ts',
  'hooks/useHealthReadingDataLogs.ts',
  'services/healthReadingPermissions.ts',
  'services/healthReadings.ios.ts',
  'services/healthReadings.ts',
  'services/healthReadings.web.ts',
  'services/healthReadingsSync.ts',
  'utils/healthReadings.ts',
];

const MENTION = /HealthReading|healthReadings|health_readings/;

function sourceFiles(folder: string, out: string[] = []): string[] {
  for (const name of readdirSync(folder)) {
    if (SKIPPED_DIRECTORIES.has(name)) {
      continue;
    }

    const full = join(folder, name);
    if (statSync(full).isDirectory()) {
      sourceFiles(full, out);
    } else if (/\.(ts|tsx)$/.test(name) && !name.endsWith('.d.ts')) {
      out.push(relative(ROOT, full).split(sep).join('/'));
    }
  }

  return out;
}

const FILES = sourceFiles(ROOT);
const MENTIONS = FILES.filter((file) => MENTION.test(readFileSync(join(ROOT, file), 'utf8')));

describe('health readings stay out of coaching, sharing and logs', () => {
  it('walks the source tree before judging it', () => {
    expect(FILES.length).toBeGreaterThan(300);
    expect(FILES).toContain('app/app/health.tsx');
    expect(FILES).toContain('services/coachContext/registry.ts');
  });

  it('only appears in its feature, the settings data screens and the schema/backup files', () => {
    expect(MENTIONS.filter((file) => !ALLOWED_FILES.includes(file))).toEqual([]);
  });

  it('never touches the coach context and its retrievers', () => {
    expect(MENTIONS.filter((file) => file.startsWith('services/coachContext/'))).toEqual([]);
    expect(
      MENTIONS.filter(
        (file) =>
          file.startsWith('utils/coach') ||
          file.startsWith('components/coach/') ||
          file.startsWith('components/ai/') ||
          file.startsWith('services/ai/')
      )
    ).toEqual([]);
    expect(COACH_DATA_LABELS.filter((label) => /health/i.test(label))).toEqual([]);
  });

  it('never touches year in review, shared images or share links', () => {
    expect(
      MENTIONS.filter(
        (file) =>
          file.startsWith('utils/yearInReview/') ||
          file.startsWith('components/yearInReview/') ||
          file.startsWith('database/share/') ||
          file.startsWith('utils/share/') ||
          file.startsWith('components/stats/') ||
          file === 'utils/shareImage.ts' ||
          file === 'utils/shoppingListShare.ts' ||
          file === 'utils/recipeShareText.ts'
      )
    ).toEqual([]);
  });

  it('never touches crash logs, error reports or the AI request dump', () => {
    expect(
      MENTIONS.filter(
        (file) =>
          file === 'utils/handleError.ts' ||
          file === 'utils/crashReporting.ts' ||
          file === 'utils/bootErrorReporting.ts' ||
          file === 'sentry-init.ts' ||
          file === 'utils/aiReplyReport.ts' ||
          file === 'services/aiReplyReport.ts' ||
          file.startsWith('utils/ai') ||
          file.startsWith('services/ai')
      )
    ).toEqual([]);
  });

  it('never leaves through the health platform writers', () => {
    expect(
      MENTIONS.filter(
        (file) =>
          file.startsWith('services/healthConnectFitness') ||
          file.startsWith('services/healthConnectNutrition') ||
          file.startsWith('services/healthConnectWorkout') ||
          file.startsWith('services/healthData') ||
          file.startsWith('services/nutritionHealthExport')
      )
    ).toEqual([]);
  });

  it('shows the readings without good or bad colours, ranges or warnings', () => {
    for (const file of [
      'components/health/HealthKindCard.tsx',
      'components/health/HealthLineChart.tsx',
    ]) {
      const source = readFileSync(join(ROOT, file), 'utf8');
      expect(source).not.toMatch(/theme\.colors\.status\./);
      expect(source).not.toMatch(/status-(success|error|warning|info)/);
    }

    const chart = readFileSync(join(ROOT, 'components/health/HealthLineChart.tsx'), 'utf8');
    expect(chart).toContain('theme.colors.text.primary');
    expect(chart).not.toContain('accent.primary');
  });

  it('gates the health screen and its forms behind the progress lock', () => {
    const route = readFileSync(join(ROOT, 'app/app/health.tsx'), 'utf8');
    expect(route).toContain('HealthScreen');
    const screen = readFileSync(join(ROOT, 'components/health/HealthScreen.tsx'), 'utf8');
    expect(screen).toContain('<AreaLockGate area="progress">');
    expect(screen).toContain('lockArea="progress"');
    const gateAt = screen.indexOf('<AreaLockGate area="progress">');
    expect(screen.indexOf('<HealthReadingModal')).toBeGreaterThan(gateAt);
    expect(screen.indexOf('<HealthReadingModal')).toBeLessThan(screen.indexOf('</AreaLockGate>'));
    expect(screen.indexOf('testID="health-disclaimer"')).toBeGreaterThan(gateAt);
  });
});
