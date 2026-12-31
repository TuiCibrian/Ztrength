import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import PastWorkoutDetailModal from '@/components/modals/PastWorkoutDetailModal';
import { ProfileFeedCard } from '@/components/profile/ProfileFeedCard';
import { TextButton } from '@/components/theme/TextButton';
import type UserModel from '@/database/models/User';
import { useTheme } from '@/hooks/useTheme';
import { useTrainingFeed } from '@/hooks/useTrainingProfile';

const PAGE_SIZE = 5;

type Selected = { workoutId: string; openMenu: boolean };

export function ProfileFeed({ user, today }: { user: UserModel | null; today: number }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [selected, setSelected] = useState<Selected | null>(null);
  const { data, isLoading } = useTrainingFeed(limit);

  return (
    <View testID="profile-feed">
      <Text className="px-4 pb-2 text-sm font-semibold text-text-secondary">
        {t('profileHome.workouts')}
      </Text>
      {isLoading ? <ActivityIndicator color={theme.colors.accent.primary} /> : null}
      {!isLoading && data.items.length === 0 ? (
        <Text className="px-4 py-4 text-center text-sm text-text-secondary">
          {t('profileHome.emptyFeed')}
        </Text>
      ) : null}
      {data.items.map((item) => (
        <ProfileFeedCard
          key={item.log.id}
          item={item}
          user={user}
          today={today}
          onOpen={(workoutId) => setSelected({ workoutId, openMenu: false })}
          onMenu={(workoutId) => setSelected({ workoutId, openMenu: true })}
        />
      ))}
      {data.hasMore ? (
        <View className="items-center">
          <TextButton
            label={t('profileHome.seeMore')}
            align="center"
            onPress={() => setLimit((current) => current + PAGE_SIZE)}
            testID="profile-feed-more"
          />
        </View>
      ) : null}
      {selected ? (
        <PastWorkoutDetailModal
          visible={true}
          workoutId={selected.workoutId}
          openMenu={selected.openMenu}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </View>
  );
}
