import { format } from 'date-fns';
import { ChevronDown } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { DatePickerModal } from '@/components/modals/DatePickerModal';
import { DiscardChangesModal } from '@/components/modals/DiscardChangesModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { TimePickerModal } from '@/components/modals/TimePickerModal';
import { FieldError } from '@/components/theme/FieldError';
import { ListRow } from '@/components/theme/ListRow';
import { NumericTextField } from '@/components/theme/NumericTextField';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { TextButton } from '@/components/theme/TextButton';
import { TextInput } from '@/components/theme/TextInput';
import type { GlucoseUnit } from '@/constants/settings';
import { HealthReadingService } from '@/database/services/HealthReadingService';
import type { HealthReadingKind } from '@/database/v13Schema';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useKeyedState } from '@/hooks/useKeyedState';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { instantForDateTimeInTimezone, wallClockDateInTimezone } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import {
  GLUCOSE_MOMENT_LABEL_KEYS,
  GLUCOSE_MOMENTS,
  glucoseDisplayValue,
  type GlucoseMoment,
  glucoseToMgDl,
  HEALTH_KIND_LABEL_KEYS,
  HEALTH_READING_KIND_ORDER,
  type HealthReadingItem,
  knownGlucoseMoment,
  parseHealthInputNumber,
  roundGlucoseMgDl,
  typingMistakeFields,
} from '@/utils/healthReadings';
import { healthRules } from '@/utils/rules/health';
import { getTimezoneAt } from '@/utils/timezone';

type HealthReadingModalProps = {
  visible: boolean;
  mode: 'create' | 'edit';
  initialKind: HealthReadingKind;
  reading?: HealthReadingItem | null;
  glucoseUnit: GlucoseUnit;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
};

type FieldErrors = {
  systolic: string | null;
  diastolic: string | null;
  value: string | null;
};

type ReadingPayload = {
  kind: HealthReadingKind;
  measuredAt: number;
  timezone: string;
  systolic: number | null;
  diastolic: number | null;
  value: number | null;
  context: string | null;
  note: string | null;
};

function glucoseInputValue(mgdl: number | undefined, unit: GlucoseUnit): string {
  if (mgdl === undefined) {
    return '';
  }

  if (unit === 'mmoll') {
    return String(Math.round(glucoseDisplayValue(mgdl, unit) * 10) / 10);
  }

  return String(Math.round(mgdl * 100) / 100);
}

function initialValueText(reading: HealthReadingItem | null, unit: GlucoseUnit): string {
  if (reading?.value == null) {
    return '';
  }

  if (reading.kind === 'glucose') {
    return glucoseInputValue(reading.value, unit);
  }

  return String(Math.round(reading.value * 10) / 10);
}

function withDate(base: Date, picked: Date): Date {
  const next = new Date(base);
  next.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
  return next;
}

function withTime(base: Date, picked: Date): Date {
  const next = new Date(base);
  next.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
  return next;
}

export function HealthReadingModal({
  visible,
  mode,
  initialKind,
  reading = null,
  glucoseUnit,
  onClose,
  onSaved,
}: HealthReadingModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useDateFnsLocale();
  const formKey = [visible, reading?.id ?? null, mode, initialKind, glucoseUnit];
  const [initialWallClockMs] = useKeyedState<number>(
    () =>
      reading
        ? wallClockDateInTimezone(reading.measuredAt, reading.timezone).getTime()
        : Date.now(),
    formKey
  );
  const [kind, setKind] = useKeyedState<HealthReadingKind>(
    () => (mode === 'edit' && reading ? reading.kind : initialKind),
    formKey
  );
  const [measuredAt, setMeasuredAt] = useKeyedState<Date>(
    () => new Date(initialWallClockMs),
    formKey
  );
  const [systolicText, setSystolicText] = useKeyedState<string>(
    () => (reading?.systolic != null ? String(Math.round(reading.systolic * 10) / 10) : ''),
    formKey
  );
  const [diastolicText, setDiastolicText] = useKeyedState<string>(
    () => (reading?.diastolic != null ? String(Math.round(reading.diastolic * 10) / 10) : ''),
    formKey
  );
  const [valueText, setValueText] = useKeyedState<string>(
    () => initialValueText(reading, glucoseUnit),
    formKey
  );
  const [moment, setMoment] = useKeyedState<GlucoseMoment>(
    () => knownGlucoseMoment(reading?.context) ?? 'other',
    formKey
  );
  const [note, setNote] = useKeyedState<string>(() => reading?.note ?? '', formKey);
  const [errors, setErrors] = useKeyedState<FieldErrors>(
    () => ({ systolic: null, diastolic: null, value: null }),
    formKey
  );
  const [isSaving, setIsSaving] = useSubModalVisibility(visible);
  const [dateOpen, setDateOpen] = useSubModalVisibility(visible);
  const [timeOpen, setTimeOpen] = useSubModalVisibility(visible);
  const [typoOpen, setTypoOpen] = useSubModalVisibility(visible);
  const nested = useCloseAfterNestedModals(onClose);

  const seedKind = mode === 'edit' && reading ? reading.kind : initialKind;
  const seedSystolic =
    reading?.systolic != null ? String(Math.round(reading.systolic * 10) / 10) : '';
  const seedDiastolic =
    reading?.diastolic != null ? String(Math.round(reading.diastolic * 10) / 10) : '';
  const seedValue = initialValueText(reading, glucoseUnit);
  const seedMoment = knownGlucoseMoment(reading?.context) ?? 'other';
  const seedNote = reading?.note ?? '';
  const isDirty =
    kind !== seedKind ||
    systolicText !== seedSystolic ||
    diastolicText !== seedDiastolic ||
    valueText !== seedValue ||
    moment !== seedMoment ||
    note !== seedNote ||
    measuredAt.getTime() !== initialWallClockMs;
  const guard = useDiscardGuard({
    visible,
    isDirty,
    onDiscard: nested.closeAfterNested,
  });

  const kindOptions = HEALTH_READING_KIND_ORDER.map((option) => ({
    value: option,
    label: t(HEALTH_KIND_LABEL_KEYS[option]),
  }));
  const momentOptions = GLUCOSE_MOMENTS.map((option) => ({
    value: option,
    label: t(GLUCOSE_MOMENT_LABEL_KEYS[option]),
  }));

  const clearErrors = () => setErrors({ systolic: null, diastolic: null, value: null });

  const buildPayload = (): ReadingPayload | null => {
    const nextErrors: FieldErrors = { systolic: null, diastolic: null, value: null };
    let systolic: number | null = null;
    let diastolic: number | null = null;
    let value: number | null = null;
    if (kind === 'blood_pressure') {
      systolic =
        mode === 'edit' && reading?.systolic != null && systolicText === seedSystolic
          ? reading.systolic
          : parseHealthInputNumber(systolicText);
      diastolic =
        mode === 'edit' && reading?.diastolic != null && diastolicText === seedDiastolic
          ? reading.diastolic
          : parseHealthInputNumber(diastolicText);
      if (systolic === null) {
        nextErrors.systolic = t('health.form.missingNumber');
      }

      if (diastolic === null) {
        nextErrors.diastolic = t('health.form.missingNumber');
      }
    } else {
      const parsed = parseHealthInputNumber(valueText);
      if (parsed === null) {
        nextErrors.value = t('health.form.missingNumber');
      } else if (
        mode === 'edit' &&
        reading &&
        kind === reading.kind &&
        valueText === seedValue &&
        reading.value != null
      ) {
        value = reading.value;
      } else {
        value = kind === 'glucose' ? roundGlucoseMgDl(glucoseToMgDl(parsed, glucoseUnit)) : parsed;
      }
    }

    setErrors(nextErrors);
    if (nextErrors.systolic || nextErrors.diastolic || nextErrors.value) {
      return null;
    }

    const measuredAtMs = measuredAt.getTime();
    const timeUntouched = measuredAtMs === initialWallClockMs;
    let storedMeasuredAt = measuredAtMs;
    let timezone = getTimezoneAt(measuredAtMs);
    if (reading && timeUntouched) {
      storedMeasuredAt = reading.measuredAt;
      timezone = reading.timezone;
    } else if (reading) {
      timezone = reading.timezone;
      storedMeasuredAt = instantForDateTimeInTimezone(measuredAt, measuredAt, timezone);
    }

    return {
      kind,
      measuredAt: storedMeasuredAt,
      timezone,
      systolic: kind === 'blood_pressure' ? systolic : null,
      diastolic: kind === 'blood_pressure' ? diastolic : null,
      value: kind === 'blood_pressure' ? null : value,
      context: kind === 'glucose' ? moment : (reading?.context ?? null),
      note: note.trim() ? note.trim() : null,
    };
  };

  const persist = async () => {
    if (isSaving) {
      return;
    }

    const payload = buildPayload();
    if (!payload) {
      return;
    }

    setIsSaving(true);
    try {
      if (mode === 'edit' && reading) {
        await HealthReadingService.update(reading.id, payload);
      } else {
        await HealthReadingService.save({
          ...payload,
          source: 'manual',
          sourceRecordId: null,
        });
      }

      await onSaved();
      nested.closeAfterNested();
    } catch (error) {
      handleError(error, 'HealthReadingModal.save', {
        snackbarMessage: t('health.form.saveError'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = () => {
    if (isSaving) {
      return;
    }

    const payload = buildPayload();
    if (!payload) {
      return;
    }

    const typedValue = kind === 'blood_pressure' ? null : parseHealthInputNumber(valueText);
    const mistakes = typingMistakeFields({
      kind,
      systolic: kind === 'blood_pressure' ? parseHealthInputNumber(systolicText) : null,
      diastolic: kind === 'blood_pressure' ? parseHealthInputNumber(diastolicText) : null,
      value: typedValue,
      glucoseUnit,
    });
    if (mistakes.length > 0) {
      setTypoOpen(true);
      return;
    }

    void persist();
  };

  const glucoseLabel =
    kind === 'glucose'
      ? `${t('health.form.glucose')} (${t(
          glucoseUnit === 'mmoll' ? 'health.units.glucoseMmol' : 'health.units.glucoseMgdl'
        )})`
      : '';

  return (
    <FullScreenModal
      visible={visible}
      onClose={guard.requestClose}
      title={t(mode === 'edit' ? 'health.editTitle' : 'health.addTitle')}
      cancelLabel={t('common.cancel')}
      headerRight={
        <TextButton
          label={t('common.save')}
          tone="inherit"
          onPress={handleSave}
          disabled={isSaving}
          testID="health-save"
        />
      }
    >
      <View className="gap-5 p-4">
        {mode === 'create' ? (
          <View className="gap-2">
            <Text className="text-sm font-semibold text-text-secondary">
              {t('health.form.kind')}
            </Text>
            <SegmentedControl
              variant="pill"
              fullWidth
              options={kindOptions}
              value={kind}
              onValueChange={(next) => {
                setKind(next as HealthReadingKind);
                clearErrors();
              }}
            />
          </View>
        ) : null}

        {kind === 'blood_pressure' ? (
          <View className="flex-row gap-3">
            <View className="min-w-0 flex-1 gap-1.5">
              <Text className="text-sm font-semibold text-text-secondary">
                {t('health.form.systolic')}
              </Text>
              <NumericTextField
                value={systolicText}
                onChangeText={(text) => {
                  setSystolicText(text);
                  clearErrors();
                }}
                integer
                accessibilityLabel={t('health.form.systolic')}
                placeholder="120"
                invalid={errors.systolic !== null}
                testID="health-input-systolic"
              />
              <FieldError message={errors.systolic} />
            </View>
            <View className="min-w-0 flex-1 gap-1.5">
              <Text className="text-sm font-semibold text-text-secondary">
                {t('health.form.diastolic')}
              </Text>
              <NumericTextField
                value={diastolicText}
                onChangeText={(text) => {
                  setDiastolicText(text);
                  clearErrors();
                }}
                integer
                accessibilityLabel={t('health.form.diastolic')}
                placeholder="80"
                invalid={errors.diastolic !== null}
                testID="health-input-diastolic"
              />
              <FieldError message={errors.diastolic} />
            </View>
          </View>
        ) : null}

        {kind === 'glucose' ? (
          <View className="gap-4">
            <View className="gap-1.5">
              <Text className="text-sm font-semibold text-text-secondary">{glucoseLabel}</Text>
              <NumericTextField
                value={valueText}
                onChangeText={(text) => {
                  setValueText(text);
                  clearErrors();
                }}
                accessibilityLabel={glucoseLabel}
                placeholder={glucoseUnit === 'mmoll' ? '5.2' : '94'}
                invalid={errors.value !== null}
                testID="health-input-value"
              />
              <FieldError message={errors.value} />
            </View>
            <View className="gap-2">
              <Text className="text-sm font-semibold text-text-secondary">
                {t('health.moments.label')}
              </Text>
              <SegmentedControl
                variant="pill"
                fullWidth
                options={momentOptions}
                value={moment}
                onValueChange={(next) => setMoment(next as GlucoseMoment)}
              />
            </View>
          </View>
        ) : null}

        {kind === 'resting_pulse' ? (
          <View className="gap-1.5">
            <Text className="text-sm font-semibold text-text-secondary">
              {`${t('health.form.pulse')} (${t('health.units.pulse')})`}
            </Text>
            <NumericTextField
              value={valueText}
              onChangeText={(text) => {
                setValueText(text);
                clearErrors();
              }}
              integer
              accessibilityLabel={t('health.form.pulse')}
              placeholder="58"
              invalid={errors.value !== null}
              testID="health-input-value"
            />
            <FieldError message={errors.value} />
          </View>
        ) : null}

        <View className="gap-2">
          <ListRow
            title={t('health.form.date')}
            value={format(measuredAt, 'PP', { locale })}
            trailing={<ChevronDown size={theme.iconSize.sm} color={theme.colors.text.secondary} />}
            onPress={() => setDateOpen(true)}
            testID="health-date-row"
          />
          <ListRow
            title={t('health.form.time')}
            value={format(measuredAt, 'p', { locale })}
            trailing={<ChevronDown size={theme.iconSize.sm} color={theme.colors.text.secondary} />}
            onPress={() => setTimeOpen(true)}
            testID="health-time-row"
          />
        </View>

        <TextInput
          label={t('health.form.note')}
          value={note}
          onChangeText={setNote}
          placeholder={t('health.form.notePlaceholder')}
          maxLength={healthRules.noteMaxLength}
          multiline
          numberOfLines={3}
        />
      </View>

      <NestedModalScope closer={nested}>
        <DatePickerModal
          visible={dateOpen}
          onClose={() => setDateOpen(false)}
          selectedDate={measuredAt}
          maxDate={new Date()}
          onDateSelect={(picked) => setMeasuredAt((current) => withDate(current, picked))}
        />
        <TimePickerModal
          visible={timeOpen}
          onClose={() => setTimeOpen(false)}
          title={t('health.form.time')}
          selectedTime={measuredAt}
          onTimeSelect={(picked) => setMeasuredAt((current) => withTime(current, picked))}
        />
        <ConfirmationModal
          visible={typoOpen}
          onClose={() => setTypoOpen(false)}
          onConfirm={() => {
            void persist();
          }}
          title={t('health.form.typoTitle')}
          message={t('health.form.typoMessage')}
          confirmLabel={t('health.form.saveAnyway')}
          cancelLabel={t('health.form.review')}
        />
        <DiscardChangesModal {...guard.confirmationProps} />
      </NestedModalScope>
    </FullScreenModal>
  );
}
