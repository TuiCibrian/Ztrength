import { readFileSync } from 'fs';
import { join } from 'path';
import { render, screen } from '@testing-library/react';

import { LogCardioModal } from '@/components/modals/LogCardioModal';

jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric', connectHealthData: false, writeHealthWorkouts: false }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ locale: 'es-ES', formatInteger: (value: number) => String(value) }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    formatEnergyWithUnit: (kcal: number) => `${kcal} kcal`,
    toDisplay: (kcal: number) => kcal,
    fromDisplay: (value: number) => value,
    unitLabel: 'kcal',
  }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').es,
}));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/database/services/CardioLogService', () => ({
  CardioLogService: {
    logCardioSession: jest.fn(async () => undefined),
    updateCardioSession: jest.fn(async () => undefined),
  },
}));
jest.mock('@/database/services/CustomActivityService', () => ({
  CustomActivityService: {
    list: jest.fn(async () => []),
    create: jest.fn(async () => undefined),
  },
}));
jest.mock('@/database/services/ActivityUsageService', () => ({
  ActivityUsageService: { listMostUsed: jest.fn(async () => []) },
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getUserBodyWeightKgForVolume: jest.fn(async () => 70) },
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/SegmentedControl', () => ({
  SegmentedControl: () => null,
}));
jest.mock('@/components/theme/IconButton', () => ({
  IconButton: () => null,
}));
jest.mock('@/components/theme/StepperInlineInput', () => ({
  StepperInlineInput: () => null,
}));
jest.mock('@/components/theme/FormFooter', () => ({
  FormFooter: () => null,
}));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/modals/TimePickerModal', () => ({ TimePickerModal: () => null }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const PAST = new Date(2026, 0, 10, 9, 30, 0, 0);

const modalSource = readFileSync(join(__dirname, '..', 'LogCardioModal.tsx'), 'utf8');
const surfaceSource = readFileSync(join(__dirname, '..', 'PickerFieldSurface.tsx'), 'utf8');

function startDateTimeSource() {
  const start = modalSource.indexOf("t('cardio.started')");
  const end = modalSource.indexOf('<StepperInlineInput', start);
  return modalSource.slice(start, end);
}

function renderSportForm() {
  render(
    <LogCardioModal
      visible
      onClose={jest.fn()}
      editLog={{
        workoutId: 'log-1',
        activity: 'padel',
        workoutName: 'Pádel',
        durationS: 5400,
        startedAt: PAST.getTime() - 5400 * 1000,
        distanceM: null,
        effort: 'normal',
        caloriesBurned: 620,
        treadmill: false,
      }}
    />
  );
}

it('stretches both start date and time cards to the same height', () => {
  const section = startDateTimeSource();
  expect(section).toContain('items-stretch');
  expect(section).not.toContain('self-end');
  expect(section.match(/hideLabel/g)).toHaveLength(2);
  expect(section.match(/\bgrow\b/g)?.length).toBeGreaterThanOrEqual(2);
  expect(section).not.toMatch(/\bh-full\b|\bflex-1\b/);

  const surfaceLine = surfaceSource
    .split('\n')
    .find((line) => line.includes('<Surface className='));
  expect(surfaceLine).toMatch(/\bflex-row items-center\b/);
  expect(surfaceLine).toMatch(/\bgrow\b/);
  expect(surfaceLine).not.toMatch(/\bh-full\b|\bflex-1\b/);
});

it('puts the start label above both picker cards', () => {
  renderSportForm();

  const label = screen.getByText('cardio.started');
  const row = label.nextElementSibling as HTMLElement | null;
  expect(row).not.toBeNull();
  expect(row!.querySelectorAll('[role="button"]')).toHaveLength(2);
});
