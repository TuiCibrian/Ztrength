import { Dumbbell } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { ListGroup } from '@/components/theme/ListGroup';
import { ListRow } from '@/components/theme/ListRow';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import type { MainExercise } from '@/utils/trainingStats/mainExercises';

type MainExercisesCardProps = {
  exercises: readonly MainExercise[];
  onOpen: (exerciseId: string) => void;
};

export function MainExercisesCard({ exercises, onOpen }: MainExercisesCardProps) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();

  if (exercises.length === 0) {
    return (
      <GenericCard variant="flat">
        <View className="gap-2 p-4" testID="stats-exercises-empty">
          <Text className="text-lg font-semibold text-text-primary">
            {t('stats.mainExercises.title')}
          </Text>
          <Text className="text-sm text-text-secondary">{t('stats.mainExercises.empty')}</Text>
        </View>
      </GenericCard>
    );
  }

  return (
    <ListGroup title={t('stats.mainExercises.title')} testID="stats-main-exercises">
      {exercises.map((item) => {
        const times = t('stats.mainExercises.times', {
          count: item.workoutCount,
          value: formatInteger(item.workoutCount),
        });
        return (
          <ListRow
            key={item.exerciseId}
            icon={Dumbbell}
            title={item.exerciseName}
            value={times}
            variant="grouped"
            trailing={null}
            accessibilityLabel={`${item.exerciseName}, ${times}`}
            onPress={() => onOpen(item.exerciseId)}
            testID={`stats-exercise-${item.exerciseId}`}
          />
        );
      })}
    </ListGroup>
  );
}
