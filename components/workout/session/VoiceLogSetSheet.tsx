import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { Button } from '@/components/theme/Button';
import { NumericTextField } from '@/components/theme/NumericTextField';
import type { Units } from '@/constants/settings';
import type { SessionSetValues } from '@/database/services/WorkoutSessionService';
import type { SessionDraft } from '@/hooks/useWorkoutSessionController';
import {
  type ExerciseTrackingType,
  type TrackingField,
  trackingFields,
  weightFieldKind,
} from '@/utils/exerciseTracking';
import { handleError } from '@/utils/handleError';
import { sanitizeTrackingDurationText } from '@/utils/trackingFormat';
import { getWeightUnitI18nKey } from '@/utils/units';

import { RirQuickPick } from './RirQuickPick';
import {
  effortDraftProblems,
  linkEffortPatch,
  type SetDraftField,
  setDraftProblem,
  valuesFromDraft,
} from './setDraft';

const INVALID_FIELD_KEYS = {
  weight: 'trainingFlow.invalidWeight',
  reps: 'trainingFlow.invalidReps',
  duration: 'trainingFlow.invalidDuration',
  distance: 'trainingFlow.invalidDistance',
  rir: 'trainingFlow.invalidRir',
  rpe: 'trainingFlow.invalidRpe',
  partials: 'trainingFlow.invalidPartials',
} as const satisfies Record<SetDraftField, string>;

export type VoiceLogSetSheetProps = {
  visible: boolean;
  exerciseName: string;
  setLabel: string;
  units: Units;
  distanceUnits?: Units;
  initialDraft: SessionDraft;
  trackingType?: ExerciseTrackingType | null;
  locale: string;
  busy: boolean;
  manual: boolean;
  onSave: (values: SessionSetValues) => Promise<boolean>;
  onClose: () => void;
};

function VoiceLogSetSheetBody({
  visible,
  exerciseName,
  setLabel,
  units,
  distanceUnits: distanceUnitsProp,
  initialDraft,
  trackingType,
  locale,
  busy,
  manual,
  onSave,
  onClose,
}: VoiceLogSetSheetProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<SessionDraft>(initialDraft);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const distanceUnits = distanceUnitsProp ?? units;

  const fields = trackingFields(trackingType);
  const weightKind = weightFieldKind(trackingType);
  const invalidField = setDraftProblem(draft, locale, trackingType);
  const effortProblems = effortDraftProblems(draft, locale);
  const unitLabel = t(getWeightUnitI18nKey(units));
  let weightUnitLabel = unitLabel;
  if (weightKind === 'added') {
    weightUnitLabel = t('workoutSession.addedWeightUnit', { unit: unitLabel });
  } else if (weightKind === 'assisted') {
    weightUnitLabel = t('workoutSession.assistedWeightUnit', { unit: unitLabel });
  }

  const editable = !busy && !saving;

  const updateDraft = (patch: Partial<SessionDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  };

  const setFieldValue = (field: TrackingField, text: string) => {
    if (field === 'duration') {
      updateDraft({ duration: sanitizeTrackingDurationText(text) });

      return;
    }

    if (field === 'distance') {
      updateDraft({ distance: text });

      return;
    }

    if (field === 'weight') {
      updateDraft({ weight: text });

      return;
    }

    updateDraft({ reps: text });
  };

  const fieldValue = (field: TrackingField) => {
    if (field === 'weight') {
      return draft.weight;
    }

    if (field === 'reps') {
      return draft.reps;
    }

    if (field === 'duration') {
      return draft.duration ?? '';
    }

    return draft.distance ?? '';
  };

  const fieldLabel = (field: TrackingField) => {
    if (field === 'weight') {
      return t('workoutSession.weight');
    }

    if (field === 'reps') {
      return t('workoutSession.reps');
    }

    return field === 'duration' ? t('workoutSession.time') : t('workoutSession.distance');
  };

  const handleSave = async () => {
    if (busy || savingRef.current || invalidField !== null) {
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const retyped =
        draft.weight !== initialDraft.weight ||
        draft.reps !== initialDraft.reps ||
        draft.duration !== initialDraft.duration ||
        draft.distance !== initialDraft.distance;
      const saved = await onSave(
        valuesFromDraft(draft, units, locale, manual || retyped, trackingType, distanceUnits)
      );
      if (saved) {
        onClose();
      }
    } catch (error) {
      handleError(error, 'VoiceLogSetSheet.save');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <BottomPopUp
      visible={visible}
      onClose={onClose}
      title={t('voiceInput.workout.logSet.title')}
      subtitle={t('voiceInput.workout.logSet.setSubtitle', {
        exercise: exerciseName,
        set: setLabel,
      })}
      footer={
        <Button
          label={t('voiceInput.workout.logSet.save')}
          variant="accent"
          size="md"
          width="full"
          loading={saving}
          disabled={busy || saving || invalidField !== null}
          testID="voice-log-set-save"
          onPress={() => void handleSave()}
        />
      }
    >
      <View className="gap-4 pb-2" testID="voice-log-set-sheet">
        <View className="flex-row flex-wrap gap-3">
          {fields.map((field) => (
            <View key={field} className="min-w-0 flex-1 gap-1">
              <View className="flex-row items-center gap-1">
                <Text className="text-xs font-semibold text-text-secondary">
                  {fieldLabel(field)}
                </Text>
                {field === 'weight' ? (
                  <Text className="text-xs font-medium text-text-tertiary">{weightUnitLabel}</Text>
                ) : null}
              </View>
              <NumericTextField
                accessibilityLabel={fieldLabel(field)}
                testID={`voice-log-set-${field}`}
                value={fieldValue(field)}
                editable={editable}
                onChangeText={(text) => setFieldValue(field, text)}
                integer={field === 'reps'}
                time={field === 'duration'}
                invalid={invalidField === field}
              />
            </View>
          ))}
        </View>

        <View className="gap-1">
          <Text className="text-xs font-semibold text-text-secondary">
            {t('trainingFlow.rirLabel')}
          </Text>
          <NumericTextField
            accessibilityLabel={t('trainingFlow.rirLabel')}
            testID="voice-log-set-rir"
            value={draft.rir ?? ''}
            editable={editable}
            onChangeText={(rir) => updateDraft(linkEffortPatch({ rir }, locale))}
            invalid={effortProblems.includes('rir')}
            placeholder="–"
          />
          <Text className="text-xs text-text-tertiary">{t('trainingFlow.rirHint')}</Text>
        </View>

        <RirQuickPick
          value={draft.rir}
          disabled={!editable}
          onChange={(rir) => updateDraft(linkEffortPatch({ rir }, locale))}
          testID="voice-log-set-rir-quick"
        />

        {invalidField !== null ? (
          <Text className="text-sm text-status-error" accessibilityRole="alert">
            {t(INVALID_FIELD_KEYS[invalidField])}
          </Text>
        ) : null}
      </View>
    </BottomPopUp>
  );
}

/**
 * Confirmation sheet for logging a workout set spoken by voice. Prefills the next unresolved set's
 * values with any spoken fields overlaid and waits for an explicit tap to save.
 */
export function VoiceLogSetSheet(props: VoiceLogSetSheetProps) {
  if (!props.visible) {
    return null;
  }

  return <VoiceLogSetSheetBody {...props} />;
}
