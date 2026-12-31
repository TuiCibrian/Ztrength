import { render, screen } from '@testing-library/react';

import { ProfileAvatar } from '@/components/profile/ProfileAvatar';

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('@/utils/personalPhotoFiles', () => ({
  personalPhotoUri: (_kind: string, stored?: string | null) =>
    stored ? `file:///photos/${stored}` : null,
}));
const mockImage = { failed: false };

jest.mock('@/hooks/useImageFailed', () => ({
  useImageFailed: () => ({ failed: mockImage.failed, onError: jest.fn() }),
}));
jest.mock('@/components/skin/Sticker', () => ({ Sticker: () => <div data-testid="sticker" /> }));

const user = {
  fullName: 'Diego',
  avatarPhoto: null as string | null,
  avatarIcon: 'bolt' as const,
  avatarColor: 'pink' as const,
};

describe('ProfileAvatar', () => {
  beforeEach(() => {
    mockImage.failed = false;
  });

  it('shows the photo when there is one', () => {
    render(<ProfileAvatar user={{ ...user, avatarPhoto: 'a.jpg' }} size={56} />);

    expect(screen.getByTestId('profile-avatar-photo')).toBeTruthy();
  });

  it('falls back to the icon when the photo fails to load', () => {
    mockImage.failed = true;
    render(<ProfileAvatar user={{ ...user, avatarPhoto: 'a.jpg' }} size={56} />);

    expect(screen.queryByTestId('profile-avatar-photo')).toBeNull();
    expect(screen.getByTestId('profile-avatar-icon')).toBeTruthy();
  });

  it('draws a neutral silhouette in silver for someone who never chose an icon', () => {
    render(
      <ProfileAvatar user={{ ...user, avatarIcon: 'person', avatarColor: 'blue' }} size={44} />
    );

    expect(screen.getByTestId('profile-avatar-silhouette')).toBeTruthy();
  });

  it('draws the chosen icon without a photo', () => {
    render(<ProfileAvatar user={user} size={44} />);

    expect(screen.getByTestId('profile-avatar-icon')).toBeTruthy();
    expect(screen.queryByTestId('profile-avatar-silhouette')).toBeNull();
  });
});
