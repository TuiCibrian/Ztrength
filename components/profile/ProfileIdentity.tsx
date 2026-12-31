import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { ProfileAvatar } from '@/components/profile/ProfileAvatar';
import { SupporterBadge } from '@/components/supporter/SupporterBadge';
import type UserModel from '@/database/models/User';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';

export type ProfileTrainingStats = { total: number; thisMonth: number; streak: number };

type ProfileIdentityProps = {
  user: UserModel | null;
  name: string;
  isSupporter: boolean;
  stats: ProfileTrainingStats | null;
  onEdit?: () => void;
};

const AVATAR_SIZE = 84;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-w-0 grow" testID={`profile-stat-${label}`}>
      <Text className="text-xs text-text-secondary">{label}</Text>
      <Text className="text-base font-semibold tabular-nums text-text-primary">{value}</Text>
    </View>
  );
}

export function ProfileIdentity({ user, name, isSupporter, stats, onEdit }: ProfileIdentityProps) {
  const { t } = useTranslation();
  const displayFont = useDisplayFont();
  const { formatInteger } = useFormatAppNumber();
  const goal =
    user?.fitnessGoal === 'weight_loss' ? 'weightLoss' : (user?.fitnessGoal ?? undefined);

  return (
    <View className="gap-3 px-4 pt-4">
      <View className="flex-row items-center gap-4">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.a11y.editProfile')}
          disabled={!onEdit}
          onPress={onEdit}
          testID="profile-avatar"
          className="shrink-0 active:opacity-70"
        >
          <ProfileAvatar user={user} size={AVATAR_SIZE} />
        </Pressable>
        <View className="min-w-0 flex-1 gap-2">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="shrink text-xl font-bold text-text-primary" style={displayFont}>
              {name}
            </Text>
            {isSupporter ? <SupporterBadge /> : null}
          </View>
          {stats ? (
            <View className="flex-row flex-wrap gap-x-4 gap-y-1">
              <Stat label={t('profileHome.workouts')} value={formatInteger(stats.total)} />
              <Stat label={t('profileHome.thisMonth')} value={formatInteger(stats.thisMonth)} />
              <Stat
                label={t('profileHome.streak')}
                value={t('profileHome.weeksShort', { count: stats.streak })}
              />
            </View>
          ) : null}
        </View>
      </View>
      {goal ? (
        <Text className="text-sm font-semibold text-text-primary">
          {t('profile.goal')}: {t(`editFitnessDetails.fitnessGoalLabels.${goal}`)}
        </Text>
      ) : null}
    </View>
  );
}
