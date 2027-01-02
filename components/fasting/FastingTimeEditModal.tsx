import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { DateTimeSelectorCard } from '@/components/cards/DateTimeSelectorCard';
import { GenericCard } from '@/components/cards/GenericCard';
import { DatePickerModal } from '@/components/modals/DatePickerModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { TimePickerModal } from '@/components/modals/TimePickerModal';
import { Button } from '@/components/theme/Button';
import { FastingService } from '@/database/services/FastingService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { FastingNotificationService } from '@/services/FastingNotificationService';
import { fastingErrorMessageKey } from '@/utils/fasting/errors';
import { fastingDateLabel, fastingTimeLabel } from '@/utils/fasting/format';
import { getTimezoneAt } from '@/utils/timezone';

type PickerKind = 'startDate' | 'startTime' | 'endDate' | 'endTime';

type FastingTimeEditModalProps = {
  mode: 'start' | 'range';
  fastId: string;
  startedAt: number;
  endedAt?: number | null;
  onClose: () => void;
  onSaved: () => void;
};

function atMinute(day: Date, time: Date): Date {
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    time.getHours(),
    time.getMinutes(),
    0,
    0
  );
}

export function FastingTimeEditModal({
  mode,
  fastId,
  startedAt,
  endedAt,
  onClose,
  onSaved,
}: FastingTimeEditModalProps) {
  const { t } = useTranslation();
  const { locale } = useFormatAppNumber();
  const [start, setStart] = useState(() => new Date(startedAt));
  const [end, setEnd] = useState(() => new Date(endedAt ?? startedAt));
  const [picker, setPicker] = useSubModalState<PickerKind | null>(true, null);
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const isStartOnly = mode === 'start';
  const title = isStartOnly
    ? t('food.fasting.edit.changeStartTitle')
    : t('food.fasting.edit.editTitle');

  const save = async () => {
    if (busy) {
      return;
    }

    setBusy(true);
    setErrorKey(null);
    try {
      if (isStartOnly) {
        await FastingService.updateStart(fastId, start.getTime(), getTimezoneAt(start.getTime()));
        await FastingNotificationService.scheduleTarget().catch(() => undefined);
      } else {
        await FastingService.updateFinishedRange(
          fastId,
          start.getTime(),
          end.getTime(),
          getTimezoneAt(start.getTime())
        );
      }

      onSaved();
    } catch (error) {
      setErrorKey(fastingErrorMessageKey(error));
    } finally {
      setBusy(false);
    }
  };

  const footer = (
    <View className="gap-2 px-4 pb-5">
      {errorKey ? (
        <Text
          accessibilityRole="alert"
          className="text-center text-sm text-status-error"
          testID="fasting-time-error"
        >
          {t(errorKey)}
        </Text>
      ) : null}
      <Button
        label={t('food.fasting.edit.save')}
        variant="accent"
        width="full"
        loading={busy}
        disabled={busy}
        onPress={() => void save()}
        testID="fasting-time-save"
      />
    </View>
  );

  return (
    <FullScreenModal visible title={title} onClose={onClose} closable={!busy} footer={footer}>
      <View className="gap-4 px-4 pb-8 pt-4">
        <GenericCard variant="flat">
          <View className="gap-4 p-4">
            <DateTimeSelectorCard
              noCard
              type="date"
              label={t('food.fasting.edit.startDate')}
              formattedValue={fastingDateLabel(start.getTime(), locale)}
              value={start}
              onEdit={() => setPicker('startDate')}
            />
            <DateTimeSelectorCard
              noCard
              type="time"
              label={t('food.fasting.edit.startTime')}
              formattedValue={fastingTimeLabel(start.getTime(), locale)}
              value={start}
              onEdit={() => setPicker('startTime')}
            />
          </View>
        </GenericCard>

        {isStartOnly ? null : (
          <GenericCard variant="flat">
            <View className="gap-4 p-4">
              <DateTimeSelectorCard
                noCard
                type="date"
                label={t('food.fasting.edit.endDate')}
                formattedValue={fastingDateLabel(end.getTime(), locale)}
                value={end}
                onEdit={() => setPicker('endDate')}
              />
              <DateTimeSelectorCard
                noCard
                type="time"
                label={t('food.fasting.edit.endTime')}
                formattedValue={fastingTimeLabel(end.getTime(), locale)}
                value={end}
                onEdit={() => setPicker('endTime')}
              />
            </View>
          </GenericCard>
        )}
      </View>

      {picker === 'startDate' ? (
        <DatePickerModal
          visible
          selectedDate={start}
          maxDate={new Date()}
          onClose={() => setPicker(null)}
          onDateSelect={(date) => {
            setStart((previous) => atMinute(date, previous));
            setPicker(null);
            setErrorKey(null);
          }}
        />
      ) : null}
      {picker === 'startTime' ? (
        <TimePickerModal
          visible
          title={t('food.fasting.edit.startTime')}
          selectedTime={start}
          onClose={() => setPicker(null)}
          onTimeSelect={(time) => {
            setStart((previous) => atMinute(previous, time));
            setPicker(null);
            setErrorKey(null);
          }}
        />
      ) : null}
      {picker === 'endDate' ? (
        <DatePickerModal
          visible
          selectedDate={end}
          maxDate={new Date()}
          onClose={() => setPicker(null)}
          onDateSelect={(date) => {
            setEnd((previous) => atMinute(date, previous));
            setPicker(null);
            setErrorKey(null);
          }}
        />
      ) : null}
      {picker === 'endTime' ? (
        <TimePickerModal
          visible
          title={t('food.fasting.edit.endTime')}
          selectedTime={end}
          onClose={() => setPicker(null)}
          onTimeSelect={(time) => {
            setEnd((previous) => atMinute(previous, time));
            setPicker(null);
            setErrorKey(null);
          }}
        />
      ) : null}
    </FullScreenModal>
  );
}
