import { subYears } from 'date-fns';
import { type Href, useRouter } from 'expo-router';
import { Camera, ImageIcon, Smile, Trash2 } from 'lucide-react-native';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { useHasCamera } from '@/components/CameraView';
import { DatePickerModal } from '@/components/modals/DatePickerModal';
import { DiscardChangesModal } from '@/components/modals/DiscardChangesModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { HeightPickerModal } from '@/components/modals/HeightPickerModal';
import { AvatarCropSheet } from '@/components/profile/AvatarCropSheet';
import {
  CHOICE_FIELDS,
  CHOICE_OPTION_KEYS,
  CHOICE_TITLE_KEYS,
  type ChoiceField,
  EditProfileFields,
  type EditProfilePanel,
} from '@/components/profile/EditProfileFields';
import {
  ChoiceSheet,
  HeightSheet,
  IconSheet,
  NameSheet,
} from '@/components/profile/EditProfileSheets';
import { ProfileAvatar } from '@/components/profile/ProfileAvatar';
import { TextButton } from '@/components/theme/TextButton';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useEditProfileForm } from '@/hooks/useEditProfileForm';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { asBirthday, birthdayPickerDate } from '@/utils/ageGate';
import { bodyRangeText, isPlausibleBodyInput } from '@/utils/bodyLimits';
import { getLocalCalendarYear, localCalendarDayDate, localDayStartMs } from '@/utils/calendarDate';
import { heightCmFromDisplay } from '@/utils/editProfile';
import { handleError } from '@/utils/handleError';
import { aiSetupRoute } from '@/utils/onboardingRoutes';
import {
  avatarNeedsManualCrop,
  CameraPermissionDeniedError,
  pickPersonalPhoto,
} from '@/utils/personalPhotoPicker';
import { showSnackbar } from '@/utils/snackbarService';
import { cmToDisplay } from '@/utils/unitConversion';

const PHOTO_SIZE = 112;

const CYCLE_SETUP_ROUTE = {
  pathname: '/app/onboarding/cycle-setup',
  params: { nextRoute: encodeURIComponent('/app/profile') },
} as unknown as Href;

type EditProfileModalProps = {
  visible: boolean;
  onClose: () => void;
};

function isChoiceField(panel: EditProfilePanel | null): panel is ChoiceField {
  return CHOICE_FIELDS.some((field) => field === panel);
}

export function EditProfileModal({ visible, onClose }: EditProfileModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const hasCamera = useHasCamera();
  const form = useEditProfileForm(visible);
  const [panel, setPanel] = useSubModalState<EditProfilePanel | null>(visible, null);
  const [cropUri, setCropUri] = useSubModalState<string | null>(visible, null);
  const nextRoute = useRef<Href | null>(null);

  const nested = useCloseAfterNestedModals(() => {
    const route = nextRoute.current;
    nextRoute.current = null;
    onClose();
    if (route) {
      router.navigate(route);
    }
  });

  const guard = useDiscardGuard({
    visible,
    isDirty: form.isDirty,
    onDiscard: () => {
      form.discardPhoto();
      nested.closeAfterNested();
    },
  });

  const leave = (route: Href) => {
    nextRoute.current = route;
    guard.requestClose();
  };

  const stayInProfile = {
    requestClose: () => {
      nextRoute.current = null;
      guard.requestClose();
    },
  };

  const save = async () => {
    const result = await form.save();
    if (!result) {
      return;
    }

    nextRoute.current = result.openCycleSetup ? CYCLE_SETUP_ROUTE : null;
    nested.closeAfterNested();
  };

  const closePanel = () => setPanel(null);

  const pickPhoto = async (source: 'camera' | 'gallery') => {
    try {
      const uri = await pickPersonalPhoto(source, 'avatar');
      if (!uri) {
        return;
      }

      if (avatarNeedsManualCrop) {
        setCropUri(uri);
      } else {
        form.setPhoto(uri);
      }
    } catch (error) {
      if (error instanceof CameraPermissionDeniedError) {
        showSnackbar('error', t('editProfile.cameraDenied'));

        return;
      }

      handleError(error, 'editProfile.pickPhoto', {
        snackbarMessage: t('editProfile.photoError'),
      });
    }
  };

  const photoItems: BottomPopUpMenuItem[] = [
    ...(hasCamera
      ? [
          {
            icon: Camera,
            title: t('editProfile.takePhoto'),
            onPress: () => void pickPhoto('camera'),
          },
        ]
      : []),
    {
      icon: ImageIcon,
      title: t('editProfile.fromGallery'),
      onPress: () => void pickPhoto('gallery'),
    },
    {
      icon: Smile,
      title: t('editProfile.useIcon'),
      keepOpenOnPress: true,
      onPress: () => setPanel('icon'),
    },
    ...(form.hasPhoto
      ? [
          {
            icon: Trash2,
            title: t('editProfile.removePhoto'),
            titleColor: theme.colors.status.error,
            onPress: form.removePhoto,
          },
        ]
      : []),
  ];

  const acceptHeight = (display: number) => {
    if (!isPlausibleBodyInput('height', display, form.units)) {
      showSnackbar('error', bodyRangeText(t, 'height', form.units));

      return;
    }

    form.update({ heightCm: heightCmFromDisplay(display, form.units, form.values.heightCm) });
  };

  const birthday = form.values.dateOfBirth === null ? null : new Date(form.values.dateOfBirth);

  return (
    <FullScreenModal
      visible={visible}
      onClose={stayInProfile.requestClose}
      title={t('editProfile.title')}
      headerRight={
        <TextButton
          label={t('common.save')}
          tone="inherit"
          disabled={!form.isReady || form.isSaving}
          onPress={save}
          testID="edit-profile-save"
        />
      }
    >
      <View className="px-4 pb-6 pt-6">
        <View className="items-center gap-3">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('editProfile.changePhoto')}
            onPress={() => setPanel('photo')}
            className="active:opacity-70"
          >
            <ProfileAvatar
              user={form.previewUser}
              previewUri={form.values.newPhotoUri}
              size={PHOTO_SIZE}
            />
          </Pressable>
          <TextButton
            label={t('editProfile.changePhoto')}
            tone="inherit"
            align="center"
            onPress={() => setPanel('photo')}
            testID="edit-profile-photo"
          />
        </View>
        <EditProfileFields
          form={form}
          onOpen={setPanel}
          onAiUpdate={() => leave(aiSetupRoute('setup', 'profile') as unknown as Href)}
          onAppSettings={() => leave('/app/settings')}
        />
      </View>

      <NestedModalScope closer={nested}>
        <BottomPopUpMenu
          visible={panel === 'photo'}
          onClose={closePanel}
          title={t('editProfile.changePhoto')}
          items={photoItems}
        />
        {panel === 'icon' ? (
          <IconSheet
            icon={form.values.avatarIcon}
            color={form.values.avatarColor}
            onChoose={form.chooseIcon}
            onClose={closePanel}
          />
        ) : null}
        {panel === 'name' ? (
          <NameSheet
            value={form.values.fullName}
            onAccept={(fullName) => form.update({ fullName })}
            onClose={closePanel}
          />
        ) : null}
        {panel === 'birthday' ? (
          <DatePickerModal
            visible
            onClose={closePanel}
            selectedDate={birthdayPickerDate(birthday)}
            onDateSelect={(date) => {
              const answer = asBirthday(localCalendarDayDate(date));
              if (answer) {
                form.update({ dateOfBirth: localDayStartMs(answer) });
              }
            }}
            minYear={1900}
            maxYear={getLocalCalendarYear(new Date())}
            quickDates={[20, 30, 40].map((count) => ({
              label: t('datePicker.xYearsAgo', { count }),
              date: subYears(new Date(), count),
            }))}
          />
        ) : null}
        {panel === 'height' && form.units === 'imperial' ? (
          <HeightPickerModal
            visible
            title={t('editProfile.height')}
            totalInches={
              form.values.heightCm === null
                ? 0
                : Math.round(cmToDisplay(form.values.heightCm, form.units))
            }
            onHeightSelect={acceptHeight}
            onClose={closePanel}
          />
        ) : null}
        {panel === 'height' && form.units !== 'imperial' ? (
          <HeightSheet
            heightCm={form.values.heightCm}
            units={form.units}
            onAccept={acceptHeight}
            onClose={closePanel}
          />
        ) : null}
        {isChoiceField(panel) ? (
          <ChoiceSheet
            title={t(CHOICE_TITLE_KEYS[panel])}
            value={String(form.values[panel])}
            options={Object.entries(CHOICE_OPTION_KEYS[panel]).map(([value, key]) => ({
              value,
              label: t(key),
            }))}
            onSelect={(value) =>
              form.update({ [panel]: panel === 'activityLevel' ? Number(value) : value })
            }
            onClose={closePanel}
          />
        ) : null}
        {cropUri ? (
          <AvatarCropSheet
            uri={cropUri}
            onClose={() => setCropUri(null)}
            onCropped={(uri) => {
              form.setPhoto(uri);
              setCropUri(null);
            }}
          />
        ) : null}
        <DiscardChangesModal {...guard.confirmationProps} />
      </NestedModalScope>
    </FullScreenModal>
  );
}
