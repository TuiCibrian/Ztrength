import { useIsFocused, useRouter } from 'expo-router';
import { Settings } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { MasterLayout } from '@/components/MasterLayout';
import { EditProfileModal } from '@/components/modals/EditProfileModal';
import ExercisesModal from '@/components/modals/ExercisesModal';
import { BodyStrip } from '@/components/profile/BodyStrip';
import { FinishSetupCard } from '@/components/profile/FinishSetupCard';
import { ProfileFeed } from '@/components/profile/ProfileFeed';
import { ProfileIdentity } from '@/components/profile/ProfileIdentity';
import { ProfilePanel } from '@/components/profile/ProfilePanel';
import { RestGameHighscoreCard } from '@/components/profile/RestGameHighscoreCard';
import { TrainingChart } from '@/components/profile/TrainingChart';
import { WeightPredictionCard } from '@/components/profile/WeightPredictionCard';
import { IconButton } from '@/components/theme/IconButton';
import { ProgressIndicator } from '@/components/theme/ProgressIndicator';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { useAppLock } from '@/context/AppLockContext';
import { ChartTooltipProvider } from '@/context/ChartTooltipContext';
import { useConsistencyGoalHistory } from '@/hooks/useConsistencyGoals';
import { useDisplayName } from '@/hooks/useDisplayName';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useNeedsSetup } from '@/hooks/useNeedsSetup';
import { useSupporterRecord } from '@/hooks/useSupporter';
import { useSyncTracking } from '@/hooks/useSyncTracking';
import { useTrainingWorkouts } from '@/hooks/useTrainingProfile';
import { useUser } from '@/hooks/useUser';
import { useWeekStart } from '@/hooks/useWeekStart';
import { countInMonth, weekStreak } from '@/utils/trainingProfile';
import { isStrengthWorkout } from '@/utils/trainingStats/day';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { isLocked } = useAppLock();
  const progressLocked = isLocked('progress');
  const workoutLocked = isLocked('workout');
  const isSupporter = useSupporterRecord()?.owned === true;
  const { user } = useUser();
  const { isSyncing, syncInBackground } = useSyncTracking();
  const { needsSetup, finishSetup } = useNeedsSetup();
  const displayName = useDisplayName(user?.fullName);
  const today = useLocalToday();
  const weekStartsOn = useWeekStart();
  const { data: workouts } = useTrainingWorkouts(!workoutLocked);
  const { data: consistencyGoals } = useConsistencyGoalHistory(!workoutLocked);
  const strengthWorkouts = workouts.filter(isStrengthWorkout);
  const [panel, setPanel] = useState<'edit' | 'exercises' | null>(null);

  const isFocused = useIsFocused();
  const [hasBeenFocused] = useKeyedState<boolean>(
    (previous) => isFocused || (previous?.value ?? false),
    [isFocused]
  );

  useEffect(() => {
    if (hasBeenFocused) {
      void syncInBackground();
    }
  }, [hasBeenFocused, syncInBackground]);

  const openEdit = () => setPanel('edit');
  const openMeasurements = () => router.navigate('/app/measurements' as never);

  const renderPanel = () => {
    if (panel === 'edit') {
      return <EditProfileModal visible={true} onClose={() => setPanel(null)} />;
    }

    if (panel === 'exercises') {
      return <ExercisesModal visible={true} onClose={() => setPanel(null)} />;
    }

    return null;
  };

  return (
    <MasterLayout>
      <ScreenHeader
        title={displayName}
        destination="profile"
        leading={{
          label: t('profileHome.editProfile'),
          onPress: openEdit,
          testID: 'profile-edit',
        }}
        actions={
          <IconButton
            icon={Settings}
            variant="header"
            accessibilityLabel={t('settings.title')}
            onPress={() => router.navigate('/app/settings')}
          />
        }
      />
      <ChartTooltipProvider>
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <View className="gap-5 pb-24">
            {isSyncing ? (
              <View className="px-4 pt-4">
                <ProgressIndicator message={t('profile.syncing.healthKit')} />
              </View>
            ) : null}

            <ProfileIdentity
              user={user}
              name={displayName}
              isSupporter={isSupporter}
              onEdit={openEdit}
              stats={
                workoutLocked
                  ? null
                  : {
                      total: strengthWorkouts.length,
                      thisMonth: countInMonth(strengthWorkouts, today),
                      streak: weekStreak(strengthWorkouts, today, weekStartsOn, {
                        consistencyGoals,
                      }),
                    }
              }
            />

            {progressLocked ? null : <BodyStrip onPress={openMeasurements} />}

            {needsSetup ? <FinishSetupCard onPress={finishSetup} /> : null}

            {workoutLocked ? (
              <Text className="px-4 text-sm text-text-secondary" testID="profile-locked">
                {t('profileHome.locked')}
              </Text>
            ) : (
              <TrainingChart
                workouts={strengthWorkouts}
                today={today}
                weekStartsOn={weekStartsOn}
              />
            )}

            <ProfilePanel
              onStatistics={() => router.navigate('/app/workout/statistics' as never)}
              onExercises={() => setPanel('exercises')}
              onMeasurements={openMeasurements}
              onCalendar={() => router.navigate('/app/workout/calendar' as never)}
              onHealth={() => router.navigate('/app/health' as never)}
            />

            {progressLocked ? null : <WeightPredictionCard />}

            <RestGameHighscoreCard />

            {workoutLocked ? null : <ProfileFeed user={user} today={today} />}
          </View>
        </ScrollView>
      </ChartTooltipProvider>

      {renderPanel()}
    </MasterLayout>
  );
}
