import { format } from 'date-fns';
import { CircleAlert, Dumbbell, History } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { ListGroup } from '@/components/theme/ListGroup';
import { ListRow } from '@/components/theme/ListRow';
import {
  type PastWorkoutRepeatCandidate,
  PastWorkoutService,
  type PastWorkoutTemplateCandidate,
} from '@/database/services/PastWorkoutService';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useTheme } from '@/hooks/useTheme';

type PastWorkoutPickerModalProps = {
  visible: boolean;
  mode: 'routine' | 'workout';
  onClose: () => void;
  onSelectTemplate: (templateId: string) => void;
  onSelectWorkout: (workoutId: string) => void;
};

const NO_ROUTINES: PastWorkoutTemplateCandidate[] = [];
const NO_WORKOUTS: PastWorkoutRepeatCandidate[] = [];

export function PastWorkoutPickerModal({
  visible,
  mode,
  onClose,
  onSelectTemplate,
  onSelectWorkout,
}: PastWorkoutPickerModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useDateFnsLocale();
  const routines = useKeyedAsync(
    visible && mode === 'routine' ? 'routines' : null,
    () => PastWorkoutService.listRoutineCandidates(),
    NO_ROUTINES,
    { scope: 'PastWorkoutPickerModal.routines' }
  );
  const workouts = useKeyedAsync(
    visible && mode === 'workout' ? 'workouts' : null,
    () => PastWorkoutService.listRepeatCandidates(),
    NO_WORKOUTS,
    { scope: 'PastWorkoutPickerModal.workouts' }
  );
  const active = mode === 'routine' ? routines : workouts;

  const renderBody = () => {
    if (active.isLoading) {
      return (
        <View className="items-center gap-3 py-12">
          <ActivityIndicator size="large" color={theme.colors.accent.primary} />
          <Text className="text-sm text-text-secondary">{t('common.loading')}</Text>
        </View>
      );
    }

    if (active.failed) {
      return (
        <ErrorStateCard
          icon={CircleAlert}
          title={t('pastWorkout.loadError')}
          description={t('errors.somethingWentWrong')}
          onButtonPress={() => {
            void active.reload();
          }}
        />
      );
    }

    if (mode === 'routine') {
      if (routines.value.length === 0) {
        return (
          <EmptyStateCard
            icon={Dumbbell}
            title={t('pastWorkout.noRoutines')}
            description={t('pastWorkout.noRoutinesDescription')}
            buttonLabel={t('common.close')}
            onButtonPress={onClose}
          />
        );
      }

      return (
        <ListGroup>
          {routines.value.map((template) => (
            <ListRow
              key={template.id}
              variant="grouped"
              title={template.name}
              subtitle={t('workout.exercises', { count: template.exerciseCount })}
              icon={Dumbbell}
              onPress={() => onSelectTemplate(template.id)}
              testID={`past-workout-template-${template.id}`}
            />
          ))}
        </ListGroup>
      );
    }

    if (workouts.value.length === 0) {
      return (
        <EmptyStateCard
          icon={History}
          title={t('pastWorkout.noWorkouts')}
          description={t('pastWorkout.noWorkoutsDescription')}
          buttonLabel={t('common.close')}
          onButtonPress={onClose}
        />
      );
    }

    return (
      <ListGroup>
        {workouts.value.map((workout) => (
          <ListRow
            key={workout.id}
            variant="grouped"
            title={workout.name}
            subtitle={format(new Date(workout.startedAt), 'PPp', { locale })}
            icon={History}
            onPress={() => onSelectWorkout(workout.id)}
            testID={`past-workout-repeat-${workout.id}`}
          />
        ))}
      </ListGroup>
    );
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={mode === 'routine' ? t('pastWorkout.pickRoutine') : t('pastWorkout.pickWorkout')}
    >
      <View className="p-4">{renderBody()}</View>
    </FullScreenModal>
  );
}
