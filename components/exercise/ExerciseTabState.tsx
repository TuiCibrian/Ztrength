import { AlertTriangle, ChartColumn, History } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { useTheme } from '@/hooks/useTheme';

export function ExerciseTabLoading() {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View className="items-center justify-center px-4 py-12">
      <Text style={{ color: theme.colors.text.secondary }}>{t('common.loading')}</Text>
    </View>
  );
}

export function ExerciseTabError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();

  return (
    <View className="px-4 pt-4">
      <ErrorStateCard
        icon={AlertTriangle}
        title={t('exercises.viewExercise.statsError.title')}
        description={t('exercises.viewExercise.statsError.description')}
        onButtonPress={onRetry}
      />
    </View>
  );
}

export function ExerciseTabEmpty({
  kind,
  onSeeInstructions,
}: {
  kind: 'summary' | 'history';
  onSeeInstructions: () => void;
}) {
  const { t } = useTranslation();
  const titleKey =
    kind === 'summary'
      ? 'exercises.viewExercise.summaryEmpty.title'
      : 'exercises.viewExercise.history.emptyTitle';
  const descriptionKey =
    kind === 'summary'
      ? 'exercises.viewExercise.summaryEmpty.description'
      : 'exercises.viewExercise.history.emptyDescription';

  return (
    <View className="px-4 pt-4">
      <EmptyStateCard
        icon={kind === 'summary' ? ChartColumn : History}
        title={t(titleKey)}
        description={t(descriptionKey)}
        buttonLabel={t('exercises.viewExercise.seeInstructions')}
        onButtonPress={onSeeInstructions}
      />
    </View>
  );
}
