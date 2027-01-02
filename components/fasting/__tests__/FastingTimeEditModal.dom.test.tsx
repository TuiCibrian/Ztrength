import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { FastingTimeEditModal } from '@/components/fasting/FastingTimeEditModal';
import { FastingService } from '@/database/services/FastingService';
import { FastingNotificationService } from '@/services/FastingNotificationService';
import { FastingError } from '@/utils/fasting/errors';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
  }),
}));

jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number) => String(value),
  }),
}));

jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children?: unknown }) =>
    require('react').createElement('div', null, children),
}));
jest.mock('@/components/cards/DateTimeSelectorCard', () => ({
  DateTimeSelectorCard: ({ label, onEdit }: { label: string; onEdit: () => void }) =>
    require('react').createElement('button', { 'aria-label': label, onClick: onEdit }, label),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    title,
    children,
    footer,
  }: {
    title: string;
    children?: unknown;
    footer?: unknown;
  }) =>
    require('react').createElement(
      'div',
      null,
      require('react').createElement('h1', null, title),
      children,
      footer
    ),
}));
jest.mock('@/components/modals/DatePickerModal', () => ({
  DatePickerModal: ({ onDateSelect }: { onDateSelect: (date: Date) => void }) =>
    require('react').createElement(
      'button',
      {
        'data-testid': 'date-picker',
        onClick: () => onDateSelect(new Date(2026, 0, 10, 12)),
      },
      'date'
    ),
}));
jest.mock('@/components/modals/TimePickerModal', () => ({
  TimePickerModal: ({
    selectedTime,
    onTimeSelect,
  }: {
    selectedTime: Date;
    onTimeSelect: (time: Date) => void;
  }) =>
    require('react').createElement(
      'button',
      {
        'data-testid': 'time-picker',
        onClick: () => {
          const next = new Date(selectedTime);
          next.setHours(8, 30, 0, 0);
          onTimeSelect(next);
        },
      },
      'time'
    ),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label, onPress, testID }: { label: string; onPress?: () => void; testID?: string }) =>
    require('react').createElement('button', { 'data-testid': testID, onClick: onPress }, label),
}));
jest.mock('@/database/services/FastingService', () => ({
  FastingService: { updateStart: jest.fn(), updateFinishedRange: jest.fn() },
}));
jest.mock('@/services/FastingNotificationService', () => ({
  FastingNotificationService: { scheduleTarget: jest.fn(async () => {}) },
}));

const mockFasting = FastingService as jest.Mocked<typeof FastingService>;
const mockNotifications = FastingNotificationService as jest.Mocked<
  typeof FastingNotificationService
>;

const STARTED = new Date(2026, 0, 9, 21, 0, 0).getTime();
const ENDED = new Date(2026, 0, 10, 14, 0, 0).getTime();

beforeEach(() => {
  jest.clearAllMocks();
  mockFasting.updateStart.mockResolvedValue({} as never);
  mockFasting.updateFinishedRange.mockResolvedValue({} as never);
  mockNotifications.scheduleTarget.mockResolvedValue(undefined);
});

describe('FastingTimeEditModal', () => {
  it('edits the start of an open fast and replans the notification', async () => {
    const onClose = jest.fn();
    const onSaved = jest.fn();
    render(
      <FastingTimeEditModal
        mode="start"
        fastId="f1"
        startedAt={STARTED}
        onClose={onClose}
        onSaved={onSaved}
      />
    );

    fireEvent.click(screen.getByLabelText('food.fasting.edit.startDate'));
    fireEvent.click(screen.getByTestId('date-picker'));
    fireEvent.click(screen.getByTestId('fasting-time-save'));

    await waitFor(() =>
      expect(mockFasting.updateStart).toHaveBeenCalledWith(
        'f1',
        new Date(2026, 0, 10, 21, 0, 0, 0).getTime(),
        expect.stringMatching(/^[+-]\d{2}:\d{2}$/)
      )
    );
    expect(mockNotifications.scheduleTarget).toHaveBeenCalled();
    expect(onSaved).toHaveBeenCalled();
  });

  it('says why a start or end time was refused', async () => {
    mockFasting.updateStart.mockRejectedValue(new FastingError('OVERLAP', 'overlap'));
    const onSaved = jest.fn();
    render(
      <FastingTimeEditModal
        mode="start"
        fastId="f1"
        startedAt={STARTED}
        onClose={jest.fn()}
        onSaved={onSaved}
      />
    );

    fireEvent.click(screen.getByTestId('fasting-time-save'));
    await waitFor(() =>
      expect(screen.getByTestId('fasting-time-error').textContent).toBe(
        'food.fasting.errors.overlap'
      )
    );
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('edits both ends of a finished fast', async () => {
    const onSaved = jest.fn();
    render(
      <FastingTimeEditModal
        mode="range"
        fastId="f1"
        startedAt={STARTED}
        endedAt={ENDED}
        onClose={jest.fn()}
        onSaved={onSaved}
      />
    );

    fireEvent.click(screen.getByLabelText('food.fasting.edit.endTime'));
    fireEvent.click(screen.getByTestId('time-picker'));
    fireEvent.click(screen.getByTestId('fasting-time-save'));

    await waitFor(() =>
      expect(mockFasting.updateFinishedRange).toHaveBeenCalledWith(
        'f1',
        STARTED,
        new Date(2026, 0, 10, 8, 30, 0, 0).getTime(),
        expect.stringMatching(/^[+-]\d{2}:\d{2}$/)
      )
    );
    expect(mockNotifications.scheduleTarget).not.toHaveBeenCalled();
    expect(onSaved).toHaveBeenCalled();
  });
});
