import { useTranslation } from 'react-i18next';

import { useAppLock } from '@/context/AppLockContext';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { useFormBaseline } from '@/hooks/useFormBaseline';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useMenstrualCycle } from '@/hooks/useMenstrualCycle';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useUser } from '@/hooks/useUser';
import { resolveTrackingToggle } from '@/utils/cycle/trackingToggle';
import { discardPickedPhoto } from '@/utils/discardPickedPhoto';
import { changedProfileFields, type ProfileFields, profileFieldsOf } from '@/utils/editProfile';
import { type FitnessProfileWrite, persistFitnessProfile } from '@/utils/fitnessProfilePersistence';
import { handleError } from '@/utils/handleError';
import { deletePersonalPhoto, savePersonalPhoto } from '@/utils/personalPhotoFiles';

type ProfileEdits = Partial<ProfileFields> & {
  heightCm?: number;
  newPhotoUri?: string | null;
  photoRemoved?: boolean;
  trackCycle?: boolean;
};

export type EditProfileSaveResult = { openCycleSetup: boolean };

export function useEditProfileForm(visible: boolean) {
  const { t } = useTranslation();
  const { user, isLoading: isUserLoading } = useUser();
  const { units } = useSettings();
  const { isLocked } = useAppLock();
  const {
    isActive: isCycleActive,
    pausedCycle,
    deactivateTracking,
    resumeTracking,
  } = useMenstrualCycle();
  const progressLocked = isLocked('progress');
  const [edits, setEdits] = useSubModalState<ProfileEdits>(visible, {});
  const [isSaving, setIsSaving] = useSubModalState(visible, false);

  const height = useKeyedAsync(
    visible && user && !progressLocked ? user.id : null,
    () => UserMetricService.getLatestHeightCm(),
    null,
    { scope: 'editProfile.loadHeight' }
  );

  const base = profileFieldsOf(user);
  const values = {
    ...base,
    heightCm: height.value,
    newPhotoUri: null as string | null,
    photoRemoved: false,
    trackCycle: isCycleActive,
    ...edits,
  };
  const isReady = !isUserLoading && !height.isLoading;
  const isDirty = useFormBaseline(values, { ready: visible && isReady, resetKeys: [visible] });
  const showCycleToggle = values.gender !== 'male' && !isLocked('cycle');
  const previewUser = {
    fullName: values.fullName,
    avatarIcon: values.avatarIcon,
    avatarColor: values.avatarColor,
    avatarPhoto: values.photoRemoved ? null : user?.avatarPhoto,
  };
  const hasPhoto = Boolean(values.newPhotoUri || previewUser.avatarPhoto);

  const update = (patch: ProfileEdits) => setEdits((previous) => ({ ...previous, ...patch }));

  const discardPhoto = () => discardPickedPhoto(edits.newPhotoUri);

  const setPhoto = (uri: string) => {
    discardPhoto();
    update({ newPhotoUri: uri, photoRemoved: false });
  };

  const removePhoto = () => {
    discardPhoto();
    update({ newPhotoUri: null, photoRemoved: Boolean(user?.avatarPhoto) });
  };

  const chooseIcon = (patch: Pick<ProfileEdits, 'avatarIcon' | 'avatarColor'>) => {
    removePhoto();
    update(patch);
  };

  const savePhoto = async () => {
    if (values.newPhotoUri) {
      const stored = await savePersonalPhoto('avatar', values.newPhotoUri);
      try {
        await UserService.setAvatarPhoto(stored);
      } catch (error) {
        await deletePersonalPhoto('avatar', stored);
        update({ newPhotoUri: null });
        throw error;
      }
    } else if (values.photoRemoved) {
      await UserService.setAvatarPhoto(null);
    } else {
      return;
    }

    update({ newPhotoUri: null, photoRemoved: false });
  };

  const applyCycleToggle = async (): Promise<boolean> => {
    if (!showCycleToggle) {
      return false;
    }

    const action = resolveTrackingToggle({
      requested: values.trackCycle,
      isActive: isCycleActive,
      hasPausedCycle: pausedCycle != null,
    });
    if (action === 'pause') {
      await deactivateTracking();
    } else if (action === 'resume') {
      await resumeTracking();
    }

    return action === 'setup';
  };

  const save = async (): Promise<EditProfileSaveResult | null> => {
    if (!isReady || isSaving) {
      return null;
    }

    setIsSaving(true);
    try {
      if (!user && isDirty) {
        await persistFitnessProfile({
          fullName: values.fullName,
          dateOfBirthMs: values.dateOfBirth,
          gender: values.gender,
          fitnessGoal: values.fitnessGoal,
          weightGoal: values.weightGoal,
          activityLevel: values.activityLevel as FitnessProfileWrite['activityLevel'],
          liftingExperience: values.liftingExperience,
        });
      }

      await savePhoto();

      const changed = changedProfileFields(base, edits);
      if (Object.keys(changed).length > 0) {
        await UserService.updateUserProfile(changed);
      }

      if (!progressLocked && edits.heightCm !== undefined && edits.heightCm !== height.value) {
        await persistFitnessProfile({ heightCm: edits.heightCm });
      }

      return { openCycleSetup: await applyCycleToggle() };
    } catch (error) {
      setIsSaving(false);
      handleError(error, 'editProfile.save', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });

      return null;
    }
  };

  return {
    values,
    units,
    previewUser,
    hasPhoto,
    isReady,
    isDirty,
    isSaving,
    progressLocked,
    showCycleToggle,
    update,
    setPhoto,
    removePhoto,
    chooseIcon,
    discardPhoto,
    save,
  };
}

export type EditProfileForm = ReturnType<typeof useEditProfileForm>;
