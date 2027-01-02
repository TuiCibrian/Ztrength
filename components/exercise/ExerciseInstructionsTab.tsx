import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Video, Zap } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Image, Linking, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { SettingsCard } from '@/components/cards/SettingsCard';
import { ExerciseFactChips } from '@/components/modals/ExerciseFactChips';
import { Button } from '@/components/theme/Button';
import { ListGroup } from '@/components/theme/ListGroup';
import { ExerciseAliasesSection } from '@/components/workout/ExerciseAliasesSection';
import { ExerciseRestrictionSection } from '@/components/workout/ExerciseRestrictionSection';
import { ExerciseUserSettingsSection } from '@/components/workout/ExerciseUserSettingsSection';
import { useSnackbar } from '@/context/SnackbarContext';
import type ExerciseModel from '@/database/models/Exercise';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useExerciseImageSource } from '@/hooks/useExerciseImageSource';
import { useTheme } from '@/hooks/useTheme';
import { defaultRepCeilingFor } from '@/utils/bodyweightRepCeiling';
import {
  getExerciseTypeTranslationKey,
  getMuscleGroupTranslationKey,
  getTrackingTypeTranslationKey,
} from '@/utils/exerciseTranslation';

import { useExerciseTemplates } from './useExerciseTemplates';

type ExerciseInstructionsTabProps = {
  exercise: ExerciseModel;
  displayName: string;
  onClose: () => void;
};

export function ExerciseInstructionsTab({
  exercise,
  displayName,
  onClose,
}: ExerciseInstructionsTabProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { t } = useTranslation();
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const backgroundImage = useExerciseImageSource(exercise.imageUrl);
  const templates = useExerciseTemplates(exercise.id ?? null, true);

  const handleWatchTechnique = () => {
    const name = encodeURIComponent(exercise.name ?? '');
    const url = `https://www.youtube.com/results?search_query=${name}+exercise+technique`;
    Linking.openURL(url).catch(() => {
      showSnackbar('error', t('common.error'), {
        subtitle: t('exercises.viewExercise.couldNotOpenLink'),
      });
    });
  };

  const handleWorkoutPress = (workoutId: string) => {
    onClose();
    router.navigate(`/app/workout/workouts?previewTemplateId=${workoutId}`);
  };

  const primaryMuscle =
    exercise.muscleGroup != null ? t(getMuscleGroupTranslationKey(exercise.muscleGroup)) : '—';
  const equipment =
    exercise.equipmentType != null ? t(getExerciseTypeTranslationKey(exercise.equipmentType)) : '—';
  const mechanic =
    exercise.mechanicType != null ? t(getExerciseTypeTranslationKey(exercise.mechanicType)) : '—';
  const description = exercise.description?.trim() ?? '';
  const templateItems = templates.state.status === 'ready' ? templates.state.items : [];

  return (
    <View className="pb-10">
      <View style={{ height: theme.size['384'], overflow: 'hidden', position: 'relative' }}>
        <Image
          source={backgroundImage}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100%',
            height: '100%',
            opacity: theme.colors.opacity.medium,
          }}
          resizeMode="cover"
        />
        <LinearGradient
          colors={theme.colors.gradients.overlayDark}
          locations={[0, 0.7, 1]}
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            padding: theme.spacing.padding.xl,
            zIndex: theme.zIndex.overlayLow,
          }}
        >
          <Button
            label={t('exercises.viewExercise.watchTechnique')}
            onPress={handleWatchTechnique}
            icon={Video}
            iconColor={theme.colors.accent.primary}
            variant="secondary"
            size="sm"
            width="auto"
            style={{ alignSelf: 'flex-start' }}
          />
          <Text
            className="mb-6 pr-1 text-4xl font-bold"
            style={[{ color: theme.colors.text.primary }, displayFont]}
          >
            {displayName}
          </Text>
          <ExerciseFactChips
            facts={[
              {
                caption: t('exercises.viewExercise.primaryMuscle'),
                value: primaryMuscle,
                tone: 'primary',
              },
              {
                caption: t('exercises.viewExercise.equipment'),
                value: equipment,
                tone: 'cyan',
              },
              {
                caption: t('exercises.viewExercise.mechanic'),
                value: mechanic,
                tone: 'yellow',
              },
              {
                caption: t('exercises.trackingTypes.title'),
                value: t(getTrackingTypeTranslationKey(exercise.trackingType)),
                tone: 'lilac',
              },
            ]}
          />
        </LinearGradient>
      </View>

      {description ? (
        <View className="px-4 pb-6 pt-2">
          <Text className="mb-4 text-lg font-semibold text-text-primary">
            {t('common.description')}
          </Text>
          <GenericCard variant="flat">
            <View className="p-4">
              <Text className="text-base leading-relaxed text-text-secondary">{description}</Text>
            </View>
          </GenericCard>
        </View>
      ) : null}

      <ExerciseAliasesSection exerciseId={exercise.id} />

      <ExerciseUserSettingsSection
        exerciseId={exercise.id}
        isBodyweight={exercise.equipmentType === 'bodyweight'}
        defaultRepCeiling={defaultRepCeilingFor(exercise.loadMultiplier)}
        equipmentType={exercise.equipmentType}
        trackingType={exercise.trackingType}
      />

      <ExerciseRestrictionSection exerciseId={exercise.id} />

      <View className="px-4 py-4">
        <View className="mb-4 flex-row items-center justify-between">
          <Text className="text-lg font-semibold text-text-primary">
            {t('exercises.viewExercise.workoutsUsingThis')}
          </Text>
          <View
            className="rounded-tag px-3 py-1.5"
            style={{ backgroundColor: theme.colors.accent.primary20 }}
          >
            <Text className="text-xs font-semibold" style={{ color: theme.colors.accent.primary }}>
              {templateItems.length} {t('exercises.viewExercise.templates')}
            </Text>
          </View>
        </View>
        {templates.state.status === 'error' ? (
          <View className="items-start gap-3">
            <Text className="text-sm text-status-error" accessibilityRole="alert">
              {t('exercises.viewExercise.templatesError')}
            </Text>
            <Button
              label={t('common.tryAgain')}
              variant="secondary"
              size="sm"
              width="auto"
              onPress={templates.retry}
            />
          </View>
        ) : null}
        {templates.state.status === 'loading' || templates.state.status === 'idle' ? (
          <Text className="text-sm text-text-secondary">{t('common.loading')}</Text>
        ) : null}
        {templates.state.status === 'ready' && templates.state.items.length === 0 ? (
          <Text className="text-sm text-text-secondary">
            {t('exercises.viewExercise.templatesEmpty')}
          </Text>
        ) : null}
        {templates.state.status === 'ready' && templates.state.items.length > 0 ? (
          <ListGroup>
            {templates.state.items.map((template) => (
              <SettingsCard
                key={template.id}
                icon={<Zap size={theme.iconSize.md} color={theme.colors.text.secondary} />}
                title={template.name || t('workouts.unnamed')}
                subtitle={template.description || t('exercises.viewExercise.usedInTemplatesShort')}
                onPress={() => handleWorkoutPress(template.id)}
              />
            ))}
          </ListGroup>
        ) : null}
      </View>
      <View style={{ height: theme.size['100'] }} />
    </View>
  );
}
