import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useCoach } from '@/components/CoachContext';
import { UserMenuModal } from '@/components/modals/UserMenuModal';
import { ProfileAvatar } from '@/components/profile/ProfileAvatar';
import { AnimatedContent } from '@/components/theme/AnimatedContent';
import { SkeletonLoader } from '@/components/theme/SkeletonLoader';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useDisplayName } from '@/hooks/useDisplayName';
import { useTheme } from '@/hooks/useTheme';
import { useUser } from '@/hooks/useUser';
import { isProduction } from '@/utils/app';
import { selectionHaptic } from '@/utils/feedbackHaptics';
import { isPlated } from '@/utils/skin';

export function HomeHeader({ today }: { today: Date }) {
  const theme = useTheme();
  const plated = isPlated(theme.skin);
  const displayFont = useDisplayFont();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { openCoach } = useCoach();
  const { user, isLoading } = useUser();
  const [isMenuVisible, setIsMenuVisible] = useState(false);

  const locale = i18n.resolvedLanguage ?? i18n.language;
  const headerDate = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'short', day: 'numeric' }).format(
        today
      ),
    [locale, today]
  );
  const displayName = useDisplayName(user?.fullName);
  const avatarUser = {
    fullName: displayName,
    avatarIcon: user?.avatarIcon,
    avatarColor: user?.avatarColor,
    avatarPhoto: user?.avatarPhoto,
  };

  return (
    <>
      <View className="flex-row items-center gap-3 px-4 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('home.accountMenu')}
          className="active:opacity-70"
          onPress={() => {
            selectionHaptic();
            setIsMenuVisible(true);
          }}
          testID="home-account-menu"
        >
          {isLoading ? (
            <SkeletonLoader width={44} height={44} borderRadius={22} />
          ) : (
            <AnimatedContent>
              <ProfileAvatar user={avatarUser} size={44} />
            </AnimatedContent>
          )}
        </Pressable>
        <Text
          accessibilityRole="header"
          className={`min-w-0 flex-1 text-right ${plated ? 'text-base text-text-secondary' : 'text-2xl font-bold text-text-primary'}`}
          style={plated ? displayFont : null}
          numberOfLines={1}
        >
          {headerDate}
        </Text>
      </View>

      <UserMenuModal
        visible={isMenuVisible}
        onClose={() => setIsMenuVisible(false)}
        user={{
          name: displayName,
          avatarIcon: user?.avatarIcon,
          avatarColor: user?.avatarColor,
          avatarPhoto: user?.avatarPhoto,
        }}
        onCoachPress={openCoach}
        onCyclePress={() => router.navigate('/app/cycle')}
        {...(!isProduction() && {
          onDebugMenuPress: () => router.navigate('/app/test/debug'),
          onDebugShortcutsPress: () => router.navigate('/app/test/debug-shortcuts'),
        })}
      />
    </>
  );
}
