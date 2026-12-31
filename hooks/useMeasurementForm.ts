import { useState } from 'react';

import type UserMetric from '@/database/models/UserMetric';
import { ProgressPhotoService } from '@/database/services/ProgressPhotoService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useProgressPhotos } from '@/hooks/useProgressPhotos';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { localDayStartMs, utcDayKeyFromLocalDate } from '@/utils/calendarDate';
import {
  displayMeasurement,
  MEASUREMENT_FIELDS,
  type MeasurementTexts,
  type MeasurementType,
  type MeasurementValues,
  planMeasurementWrites,
  readMeasurementForm,
  storedToMetric,
} from '@/utils/measurementForm';
import { deletePersonalPhoto, savePersonalPhoto } from '@/utils/personalPhotoFiles';

export type MeasurementTarget = { mode: 'add' | 'edit'; day: Date };

type Readings = { day: MeasurementValues; last: MeasurementValues };

const NO_READINGS: Readings = { day: {}, last: {} };

async function readDayIds(day: number) {
  const entries = await Promise.all(
    MEASUREMENT_FIELDS.map(async (type) => {
      const [record] = await UserMetricService.getMetricsHistory(type, {
        startDate: day,
        endDate: day,
      });

      return [type, record] as const;
    })
  );

  return entries.flatMap(([type, record]) => (record ? [[type, record] as const] : []));
}

async function loadReadings(day: number): Promise<Readings> {
  const read = async (type: MeasurementType, record: UserMetric) => {
    const { value, unit } = await record.getDecrypted();

    return [type, storedToMetric(type, value, unit)] as const;
  };

  const [dayValues, lastValues] = await Promise.all([
    readDayIds(day).then((entries) =>
      Promise.all(entries.map(([type, record]) => read(type, record)))
    ),
    Promise.all(
      MEASUREMENT_FIELDS.map(async (type) => {
        const record = await UserMetricService.getLatest(type);

        return record ? read(type, record) : null;
      })
    ),
  ]);

  return {
    day: Object.fromEntries(dayValues),
    last: Object.fromEntries(lastValues.filter((entry) => entry !== null)),
  };
}

export function useMeasurementForm({
  visible,
  target,
}: {
  visible: boolean;
  target: MeasurementTarget | null;
}) {
  const { units } = useSettings();
  const { formatDecimal } = useFormatAppNumber();
  const { photos } = useProgressPhotos();
  const isEdit = target?.mode === 'edit';
  const [date, setDate] = useKeyedState<Date>(
    (previous) => (previous && !visible ? previous.value : (target?.day ?? new Date())),
    [visible]
  );
  const [typed, setTyped] = useSubModalState<MeasurementTexts>(visible, {});
  const [picked, setPicked] = useSubModalState<string | null>(visible, null);
  const [removed, setRemoved] = useSubModalState(visible, false);
  const [rejected, setRejected] = useSubModalState<readonly MeasurementType[]>(visible, []);
  const [isSaving, setIsSaving] = useState(false);

  const day = localDayStartMs(date);
  const readings = useKeyedAsync(visible ? day : null, loadReadings, NO_READINGS, {
    scope: 'useMeasurementForm.readings',
  });

  const format = (type: MeasurementType, metric: number | undefined) =>
    metric === undefined
      ? undefined
      : formatDecimal(displayMeasurement(type, metric, units), 1, { useGrouping: false });

  const shown: MeasurementTexts = {};
  const placeholders: MeasurementTexts = {};
  for (const type of MEASUREMENT_FIELDS) {
    if (isEdit) {
      shown[type] = format(type, readings.value.day[type]);
    }

    placeholders[type] = format(type, readings.value.last[type]);
  }

  const dayKey = utcDayKeyFromLocalDate(date);
  const dayPhoto = isEdit
    ? photos.find((photo) => utcDayKeyFromLocalDate(new Date(photo.date)) === dayKey)
    : undefined;
  const photoUri = picked ?? (removed ? null : (dayPhoto?.uri ?? null));
  const replacesDayPhoto = dayPhoto !== undefined && (picked !== null || removed);

  const { values, invalid } = readMeasurementForm({ typed, shown, units });
  const isDirty =
    picked !== null || replacesDayPhoto || invalid.length > 0 || Object.keys(values).length > 0;

  const setText = (type: MeasurementType, text: string) => {
    setTyped((previous) => ({ ...previous, [type]: text }));
    setRejected((previous) => previous.filter((other) => other !== type));
  };

  const selectDate = (next: Date) => {
    setDate(next);
    setRemoved(false);
  };

  const pickPhoto = (uri: string) => setPicked(uri);

  const removePhoto = () => {
    setRemoved(picked === null);
    setPicked(null);
  };

  const addPhoto = async (uri: string) => {
    const photo = await savePersonalPhoto('progress', uri);
    try {
      await ProgressPhotoService.add({ date: day, photo });
    } catch (error) {
      await deletePersonalPhoto('progress', photo);
      setPicked(null);
      throw error;
    }
  };

  const save = async (): Promise<boolean> => {
    if (invalid.length > 0) {
      setRejected(invalid);

      return false;
    }

    setIsSaving(true);
    try {
      const existing = Object.fromEntries(
        (await readDayIds(day)).map(([type, record]) => [type, record.id])
      );
      const { creates, updates } = planMeasurementWrites({
        values,
        existing,
        day,
        now: Date.now(),
      });

      await UserMetricService.createMetrics(creates);
      for (const { id, value, unit } of updates) {
        await UserMetricService.updateMetric(id, { value, unit });
      }

      if (picked !== null) {
        await addPhoto(picked);
      }

      if (replacesDayPhoto) {
        await ProgressPhotoService.remove(dayPhoto.id);
      }

      return true;
    } finally {
      setIsSaving(false);
    }
  };

  return {
    date,
    selectDate,
    typed,
    shown,
    placeholders,
    setText,
    rejected,
    photoUri,
    pickPhoto,
    removePhoto,
    isDirty,
    isSaving,
    canSave: isDirty && !isSaving && !readings.isLoading,
    save,
  };
}
