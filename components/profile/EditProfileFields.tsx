import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BirthdayNotes } from '@/components/BirthdayNotes';
import { EditProfileRow, EditProfileSection } from '@/components/profile/EditProfileRows';
import { ToggleInput } from '@/components/theme/ToggleInput';
import type { EditProfileForm } from '@/hooks/useEditProfileForm';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { formatDateOfBirthFromTimestamp } from '@/utils/fitnessProfilePersistence';
import { cmToDisplay } from '@/utils/unitConversion';

export const CHOICE_FIELDS = [
  'gender',
  'handedness',
  'fitnessGoal',
  'weightGoal',
  'activityLevel',
  'liftingExperience',
] as const;

export type ChoiceField = (typeof CHOICE_FIELDS)[number];

export type EditProfilePanel = ChoiceField | 'photo' | 'icon' | 'name' | 'birthday' | 'height';

export const CHOICE_TITLE_KEYS: Record<ChoiceField, string> = {
  gender: 'editProfile.sex',
  handedness: 'editProfile.hand',
  fitnessGoal: 'editProfile.goal',
  weightGoal: 'editProfile.weightGoal',
  activityLevel: 'editProfile.activity',
  liftingExperience: 'editProfile.experience',
};

export const CHOICE_OPTION_KEYS: Record<ChoiceField, Record<string, string>> = {
  gender: {
    male: 'editPersonalInfo.male',
    female: 'editPersonalInfo.female',
    other: 'editPersonalInfo.other',
  },
  handedness: {
    right: 'editPersonalInfo.rightHanded',
    left: 'editPersonalInfo.leftHanded',
    both: 'editPersonalInfo.bothHands',
  },
  fitnessGoal: {
    hypertrophy: 'editFitnessDetails.fitnessGoalLabels.hypertrophy',
    strength: 'editFitnessDetails.fitnessGoalLabels.strength',
    endurance: 'editFitnessDetails.fitnessGoalLabels.endurance',
    weight_loss: 'editFitnessDetails.fitnessGoalLabels.weightLoss',
    general: 'editFitnessDetails.fitnessGoalLabels.general',
  },
  weightGoal: {
    lose: 'editFitnessDetails.weightGoalLabels.lose',
    maintain: 'editFitnessDetails.weightGoalLabels.maintain',
    gain: 'editFitnessDetails.weightGoalLabels.gain',
  },
  activityLevel: {
    '1': 'editFitnessDetails.activityLevelLabels.sedentary',
    '2': 'editFitnessDetails.activityLevelLabels.light',
    '3': 'editFitnessDetails.activityLevelLabels.moderate',
    '4': 'editFitnessDetails.activityLevelLabels.active',
    '5': 'editFitnessDetails.activityLevelLabels.superActive',
  },
  liftingExperience: {
    beginner: 'editFitnessDetails.experienceLabels.beginner',
    intermediate: 'editFitnessDetails.experienceLabels.intermediate',
    advanced: 'editFitnessDetails.experienceLabels.advanced',
  },
};

type EditProfileFieldsProps = {
  form: EditProfileForm;
  onOpen: (panel: EditProfilePanel) => void;
  onAiUpdate: () => void;
  onAppSettings: () => void;
};

export function EditProfileFields({
  form,
  onOpen,
  onAiUpdate,
  onAppSettings,
}: EditProfileFieldsProps) {
  const { t, i18n } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const { values, units, progressLocked, showCycleToggle, update } = form;
  const locale = i18n.resolvedLanguage ?? i18n.language;

  const heightText = () => {
    if (values.heightCm === null) {
      return t('editProfile.add');
    }

    const display = Math.round(cmToDisplay(values.heightCm, units));

    return units === 'imperial'
      ? t('common.heightFormatImperial', { feet: Math.floor(display / 12), inches: display % 12 })
      : t('common.heightFormatMetric', { value: formatInteger(display) });
  };

  const choiceRow = (field: ChoiceField) => (
    <EditProfileRow
      label={t(CHOICE_TITLE_KEYS[field])}
      value={t(CHOICE_OPTION_KEYS[field][String(values[field])])}
      onPress={() => onOpen(field)}
      testID={`edit-profile-${field}`}
    />
  );

  return (
    <>
      <EditProfileSection title={t('editProfile.personal')}>
        <EditProfileRow
          label={t('editProfile.name')}
          value={values.fullName || t('editProfile.add')}
          onPress={() => onOpen('name')}
          testID="edit-profile-name"
        />
        <EditProfileRow
          label={t('editProfile.birthday')}
          value={
            values.dateOfBirth === null
              ? t('editProfile.add')
              : formatDateOfBirthFromTimestamp(values.dateOfBirth, locale)
          }
          onPress={() => onOpen('birthday')}
          testID="edit-profile-birthday"
        />
        {values.dateOfBirth === null ? null : (
          <View className="items-start gap-1 py-2">
            <BirthdayNotes
              birthday={new Date(values.dateOfBirth)}
              onClear={() => update({ dateOfBirth: null })}
              clearLabel={t('editProfile.clearBirthday')}
            />
          </View>
        )}
        {choiceRow('gender')}
        {choiceRow('handedness')}
        {progressLocked ? null : (
          <EditProfileRow
            label={t('editProfile.height')}
            value={heightText()}
            onPress={() => onOpen('height')}
            testID="edit-profile-height"
          />
        )}
      </EditProfileSection>

      <EditProfileSection title={t('editProfile.training')}>
        {choiceRow('fitnessGoal')}
        {choiceRow('weightGoal')}
        {choiceRow('activityLevel')}
        {choiceRow('liftingExperience')}
      </EditProfileSection>

      <EditProfileSection title={t('editProfile.more')}>
        {showCycleToggle ? (
          <View className="py-2" testID="edit-profile-cycle">
            <ToggleInput
              items={[
                {
                  key: 'trackCycle',
                  label: t('onboarding.personalInfo.trackCycle'),
                  subtitle: t('onboarding.personalInfo.trackCycleDescription'),
                  value: values.trackCycle,
                  onValueChange: (trackCycle: boolean) => update({ trackCycle }),
                },
              ]}
            />
          </View>
        ) : null}
        <EditProfileRow
          label={t('editProfile.aiUpdate')}
          onPress={onAiUpdate}
          testID="edit-profile-ai"
        />
        <EditProfileRow
          label={t('editProfile.appSettings')}
          onPress={onAppSettings}
          testID="edit-profile-settings"
        />
      </EditProfileSection>
    </>
  );
}
