import { User } from 'lucide-react-native';
import { Image, Text, View } from 'react-native';

import { Sticker } from '@/components/skin/Sticker';
import type UserModel from '@/database/models/User';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useImageFailed } from '@/hooks/useImageFailed';
import { useTheme } from '@/hooks/useTheme';
import { getAvatarStickerTone } from '@/utils/avatarColorUtils';
import { getAvatarDisplayProps } from '@/utils/avatarUtils';
import { personalPhotoUri } from '@/utils/personalPhotoFiles';
import { isPlated, isRelief } from '@/utils/skin';

export type ProfileAvatarUser = Pick<
  UserModel,
  'avatarPhoto' | 'avatarIcon' | 'avatarColor' | 'fullName'
>;

type ProfileAvatarProps = {
  user: ProfileAvatarUser | null;
  size: number;
  plainIcon?: boolean;
  previewUri?: string | null;
};

const STICKER_ICON_SHARE = 0.42;

export function ProfileAvatar({ user, size, plainIcon = false, previewUri }: ProfileAvatarProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const uri = previewUri ?? personalPhotoUri('avatar', user?.avatarPhoto);
  const { failed, onError } = useImageFailed(uri);
  const circle = { width: size, height: size, borderRadius: size / 2 };

  if (uri && !failed) {
    return (
      <View
        className="overflow-hidden border"
        style={[circle, { borderColor: theme.colors.border.light }]}
      >
        <Image
          testID="profile-avatar-photo"
          source={{ uri }}
          onError={onError}
          style={{ width: size, height: size }}
          resizeMode="cover"
        />
      </View>
    );
  }

  const chosenIcon = user?.avatarIcon;
  const isUntouched =
    !chosenIcon || (chosenIcon === 'person' && (!user?.avatarColor || user.avatarColor === 'blue'));

  if (isRelief(theme.skin) && isUntouched) {
    return (
      <View
        testID="profile-avatar-silhouette"
        className="items-center justify-end overflow-hidden"
        style={[circle, { backgroundColor: theme.colors.text.tertiary }]}
      >
        <User
          size={Math.round(size * 0.82)}
          color={theme.colors.text.primary}
          fill={theme.colors.text.primary}
        />
      </View>
    );
  }

  const display = chosenIcon ? getAvatarDisplayProps(theme, chosenIcon, user?.avatarColor) : null;
  const initial = user?.fullName?.charAt(0).toUpperCase();
  const iconSize = size <= 56 ? theme.iconSize.lg : Math.round(size * STICKER_ICON_SHARE);
  const content = (ink: string) => {
    if (display) {
      return <display.IconComponent size={iconSize} color={ink} />;
    }

    return initial ? (
      <Text style={[displayFont, { color: ink, fontSize: Math.round(size * 0.44) }]}>
        {initial}
      </Text>
    ) : (
      <User size={iconSize} color={ink} />
    );
  };

  if (isPlated(theme.skin) && !plainIcon) {
    return (
      <Sticker size={size} tone={getAvatarStickerTone(user?.avatarColor)} tilt={-4}>
        {content}
      </Sticker>
    );
  }

  return (
    <View
      testID="profile-avatar-icon"
      className="items-center justify-center overflow-hidden border-2"
      style={[
        circle,
        {
          borderColor: display?.color ?? theme.colors.accent.primary,
          backgroundColor: display?.backgroundColor ?? theme.colors.background.imageLight,
        },
      ]}
    >
      {content(display?.color ?? theme.colors.text.primary)}
    </View>
  );
}
