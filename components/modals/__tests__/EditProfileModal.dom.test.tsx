import { act, fireEvent, render, screen } from '@testing-library/react';

import { EditProfileModal } from '@/components/modals/EditProfileModal';

const mockUser = {
  id: 'u1',
  fullName: 'Diego',
  dateOfBirth: null,
  gender: 'male',
  handedness: 'right',
  fitnessGoal: 'hypertrophy',
  weightGoal: 'maintain',
  activityLevel: 3,
  liftingExperience: 'intermediate',
  avatarIcon: 'person',
  avatarColor: 'blue',
  avatarPhoto: null,
};
const mockUpdate = jest.fn(async (_data: unknown) => mockUser);
const mockSetPhoto = jest.fn(async (_stored: string | null) => mockUser);
const mockPersist = jest.fn(async (_data: unknown) => mockUser);
const mockSavePhoto = jest.fn(async (_kind: string, _uri: string) => 'stored.jpg');
const mockPick = jest.fn(async (_source: string, _kind: string) => 'file:///cache/picked.jpg');
const mockDiscardPicked = jest.fn();
let mockCurrentUser: typeof mockUser | null = mockUser;
const mockSettings = { units: 'metric' };
const onClose = jest.fn();

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };

  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useUser', () => ({
  useUser: () => ({ user: mockCurrentUser, isLoading: false }),
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => mockSettings }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value) }),
}));
jest.mock('@/context/AppLockContext', () => ({ useAppLock: () => ({ isLocked: () => false }) }));
jest.mock('@/hooks/useMenstrualCycle', () => ({
  useMenstrualCycle: () => ({
    isActive: false,
    pausedCycle: null,
    deactivateTracking: jest.fn(),
    resumeTracking: jest.fn(),
  }),
}));
jest.mock('@/database/services/UserService', () => ({
  UserService: {
    updateUserProfile: (data: unknown) => mockUpdate(data),
    setAvatarPhoto: (stored: string | null) => mockSetPhoto(stored),
  },
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getLatestHeightCm: async () => 175 },
}));
jest.mock('@/utils/fitnessProfilePersistence', () => ({
  persistFitnessProfile: (data: unknown) => mockPersist(data),
  formatDateOfBirthFromTimestamp: () => 'date',
}));
jest.mock('@/utils/personalPhotoFiles', () => ({
  savePersonalPhoto: (kind: string, uri: string) => mockSavePhoto(kind, uri),
  deletePersonalPhoto: jest.fn(),
}));
jest.mock('@/utils/personalPhotoPicker', () => ({
  avatarNeedsManualCrop: false,
  CameraPermissionDeniedError: class extends Error {},
  pickPersonalPhoto: (source: string, kind: string) => mockPick(source, kind),
}));
jest.mock('@/utils/discardPickedPhoto', () => ({
  discardPickedPhoto: (uri: string | null) => mockDiscardPicked(uri),
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: jest.fn() }) }));
jest.mock('@/utils/onboardingRoutes', () => ({ aiSetupRoute: () => '/ai' }));
jest.mock('@/utils/snackbarService', () => ({ showSnackbar: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/CameraView', () => ({ useHasCamera: () => true }));
jest.mock('@/components/profile/ProfileAvatar', () => ({
  ProfileAvatar: ({ previewUri }: { previewUri?: string | null }) => (
    <div data-testid="avatar">{previewUri}</div>
  ),
}));
jest.mock('@/components/profile/AvatarCropSheet', () => ({ AvatarCropSheet: () => null }));
jest.mock('@/components/profile/EditProfileSheets', () => ({
  ChoiceSheet: ({
    options,
    onSelect,
  }: {
    options: { value: string }[];
    onSelect: (value: string) => void;
  }) => (
    <div>
      {options.map((option) => (
        <button key={option.value} onClick={() => onSelect(option.value)}>
          {`option-${option.value}`}
        </button>
      ))}
    </div>
  ),
  HeightSheet: ({ onAccept }: { onAccept: (value: number) => void }) => (
    <button onClick={() => onAccept(180)}>accept-height</button>
  ),
  IconSheet: () => null,
  NameSheet: () => null,
}));
jest.mock('@/components/modals/HeightPickerModal', () => ({
  HeightPickerModal: ({ onHeightSelect }: { onHeightSelect: (value: number) => void }) => (
    <button onClick={() => onHeightSelect(70)}>accept-inches</button>
  ),
}));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/BirthdayNotes', () => ({ BirthdayNotes: () => null }));
jest.mock('@/components/theme/ToggleInput', () => ({ ToggleInput: () => null }));
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({
    visible,
    items,
  }: {
    visible: boolean;
    items: { title: string; onPress: () => void }[];
  }) =>
    visible ? (
      <div>
        {items.map((item) => (
          <button key={item.title} onClick={item.onPress}>
            {item.title}
          </button>
        ))}
      </div>
    ) : null,
}));
jest.mock('@/components/modals/DiscardChangesModal', () => ({
  DiscardChangesModal: ({ visible, onConfirm }: { visible: boolean; onConfirm: () => void }) =>
    visible ? <button onClick={onConfirm}>discard</button> : null,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    children,
    headerRight,
    onClose,
  }: {
    children?: React.ReactNode;
    headerRight?: React.ReactNode;
    onClose: () => void;
  }) => (
    <div>
      <button onClick={onClose}>modal-close</button>
      {headerRight}
      {children}
    </div>
  ),
}));

async function press(element: HTMLElement) {
  await act(async () => {
    fireEvent.click(element);
  });
}

async function open() {
  await act(async () => {
    render(<EditProfileModal visible onClose={onClose} />);
  });
}

describe('EditProfileModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSettings.units = 'metric';
    mockCurrentUser = mockUser;
  });

  it('creates the profile of a person who skipped setup before storing the photo', async () => {
    mockCurrentUser = null;
    await open();
    await press(screen.getByTestId('edit-profile-photo'));
    await press(screen.getByText('editProfile.fromGallery'));
    await press(screen.getByTestId('edit-profile-save'));

    expect(mockPersist).toHaveBeenCalledWith(
      expect.objectContaining({ gender: 'other', activityLevel: 2, dateOfBirthMs: null })
    );
    expect(mockPersist.mock.invocationCallOrder[0]).toBeLessThan(
      mockSetPhoto.mock.invocationCallOrder[0]
    );
  });

  it('creates no profile when a person who skipped setup changes nothing', async () => {
    mockCurrentUser = null;
    await open();
    await press(screen.getByTestId('edit-profile-save'));

    expect(mockPersist).not.toHaveBeenCalled();
  });

  it('writes nothing when nothing changed', async () => {
    await open();
    await press(screen.getByTestId('edit-profile-save'));

    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockPersist).not.toHaveBeenCalled();
    expect(mockSetPhoto).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('saves only the changed field', async () => {
    await open();
    await press(screen.getByTestId('edit-profile-handedness'));
    await press(screen.getByText('option-left'));
    await press(screen.getByTestId('edit-profile-save'));

    expect(mockUpdate).toHaveBeenCalledWith({ handedness: 'left' });
    expect(mockPersist).not.toHaveBeenCalled();
  });

  it('saves a new height without touching weight', async () => {
    await open();
    await press(screen.getByTestId('edit-profile-height'));
    await press(screen.getByText('accept-height'));
    await press(screen.getByTestId('edit-profile-save'));

    expect(mockPersist).toHaveBeenCalledWith({ heightCm: 180 });
  });

  it('turns typed inches into centimetres in imperial', async () => {
    mockSettings.units = 'imperial';
    await open();
    await press(screen.getByTestId('edit-profile-height'));
    await press(screen.getByText('accept-inches'));
    await press(screen.getByTestId('edit-profile-save'));

    const [[written]] = mockPersist.mock.calls as unknown as [[{ heightCm: number }]];
    expect(written.heightCm).toBeCloseTo(177.8);
  });

  it('previews a picked photo and stores it only on save', async () => {
    await open();
    await press(screen.getByTestId('edit-profile-photo'));
    await press(screen.getByText('editProfile.fromGallery'));

    expect(screen.getByTestId('avatar').textContent).toBe('file:///cache/picked.jpg');
    expect(mockSavePhoto).not.toHaveBeenCalled();

    await press(screen.getByTestId('edit-profile-save'));

    expect(mockSavePhoto).toHaveBeenCalledWith('avatar', 'file:///cache/picked.jpg');
    expect(mockSetPhoto).toHaveBeenCalledWith('stored.jpg');
  });

  it('asks before discarding and removes the picked file on cancel', async () => {
    await open();
    await press(screen.getByTestId('edit-profile-photo'));
    await press(screen.getByText('editProfile.takePhoto'));
    await press(screen.getByText('modal-close'));

    expect(onClose).not.toHaveBeenCalled();

    await press(screen.getByText('discard'));

    expect(mockDiscardPicked).toHaveBeenCalledWith('file:///cache/picked.jpg');
    expect(mockSavePhoto).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
