import { Dumbbell, History, Share2, Weight } from 'lucide-react-native';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { IconButton } from '@/components/theme/IconButton';
import { CardioSummaryCard } from '@/components/workout/CardioSummaryCard';
import { PlatedSessionHero } from '@/components/workout/PlatedSessionHero';
import { WorkoutRecommendationList } from '@/components/workout/WorkoutRecommendationList';
import { ExerciseData, ExerciseItem } from '@/components/WorkoutHistoryExerciseItem';
import Exercise from '@/database/models/Exercise';
import WorkoutLog from '@/database/models/WorkoutLog';
import WorkoutTemplate from '@/database/models/WorkoutTemplate';
import WorkoutTemplateSet from '@/database/models/WorkoutTemplateSet';
import { UserMetricService } from '@/database/services/UserMetricService';
import {
  type TemplateRecommendation,
  WorkoutProgressionService,
} from '@/database/services/WorkoutProgressionService';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useNativeShareText } from '@/hooks/useNativeShareText';
import { useSessionTotalTime } from '@/hooks/useSessionTotalTime';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTemplateHasSessions } from '@/hooks/useTemplateHasSessions';
import { useTheme } from '@/hooks/useTheme';
import type { EnrichedWorkoutTemplateSet } from '@/hooks/useWorkoutTemplateDetails';
import { isCardioWorkout } from '@/utils/activityCatalogue';
import { formatDistance, formatPace } from '@/utils/cardioFormat';
import {
  parseExerciseTrackingType,
  resolvedTrackingType,
  trackingFields,
  weightFieldKind,
} from '@/utils/exerciseTracking';
import { displayWeightKgNumeric, formatDisplayVolumeKg } from '@/utils/formatDisplayWeight';
import { WORKOUT_TIME_BUDGETS } from '@/utils/shortSession';
import { isPlated } from '@/utils/skin';
import { showSnackbar } from '@/utils/snackbarService';
import { formatTrackingDistance, formatTrackingDurationClock } from '@/utils/trackingFormat';
import { shownVolumeKg } from '@/utils/trainingStats/volume';
import { getWeightUnitI18nKey } from '@/utils/units';
import { formatWorkoutDuration } from '@/utils/workout';
import { workoutDurationMs } from '@/utils/workoutDuration';
import {
  isNumberedWorkoutSet,
  isPerformedWorkoutSet,
  isSkippedWorkoutSet,
  isWarmupSet,
  workoutSetBadgeKey,
} from '@/utils/workoutSetCompletion';

import { FullScreenModal } from './FullScreenModal';
import PastWorkoutsHistoryModal from './PastWorkoutsHistoryModal';

export type { SetData } from '../WorkoutHistorySetRow';

export type WorkoutHistoryModalProps = {
  visible: boolean;
  onClose: () => void;
  workoutLog?: WorkoutLog | null;
  workoutTemplate?: WorkoutTemplate | null;
  sets?: EnrichedWorkoutLogSet[];
  templateSets?: (WorkoutTemplateSet | EnrichedWorkoutTemplateSet)[];
  exercises?: Exercise[];
  logExercises?: { exerciseId: string }[];
  templateExercises?: { exerciseId: string }[];
  currentSetOrder?: number | null;
  isPreview?: boolean;
  shouldShowTimer?: boolean;
  onStartWorkout?: () => void;
  onStartQuickComeback?: () => void;
  onStartTimeBudget?: (minutes: number) => void;
};

export function WorkoutSessionHistoryModal({
  visible,
  onClose,
  workoutLog,
  workoutTemplate,
  sets = [],
  templateSets = [],
  exercises = [],
  logExercises,
  templateExercises,
  currentSetOrder = null,
  isPreview = false,
  shouldShowTimer = true,
  onStartWorkout,
  onStartQuickComeback,
  onStartTimeBudget,
}: WorkoutHistoryModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { units: accountUnits } = useSettings();
  const { unitsFor, countBothExerciseIds } = useExerciseUserSettings();
  const { locale, formatInteger, formatNumber } = useFormatAppNumber();
  const { shareText } = useNativeShareText();
  const units = accountUnits;
  const weightUnitKey = getWeightUnitI18nKey(units);
  const [isSharing, setIsSharing] = useState(false);
  const [isTemplateHistoryVisible, setIsTemplateHistoryVisible] = useSubModalVisibility(visible);

  const [bodyWeightKg, setBodyWeightKg] = useState(0);
  const [recommendations, setRecommendations] = useState<TemplateRecommendation[] | null>(null);
  const hasPastSessions = useTemplateHasSessions(
    isPreview ? workoutTemplate?.id : undefined,
    visible
  );
  useEffect(() => {
    let live = true;
    if (visible && isPreview && workoutTemplate) {
      WorkoutProgressionService.projectTemplate(workoutTemplate.id)
        .then((rows) => {
          if (live) {
            setRecommendations(rows);
          }
        })
        .catch(() => {
          if (live) {
            setRecommendations([]);
          }
        });
    }

    return () => {
      live = false;
    };
  }, [visible, isPreview, workoutTemplate]);
  useEffect(() => {
    void UserMetricService.getUserBodyWeightKgForVolume().then(setBodyWeightKg);
  }, []);

  const sessionTime = useSessionTotalTime({
    startTime: workoutLog?.startedAt,
    pausedAt: workoutLog?.pausedAt,
    pausedMs: workoutLog?.pausedMs,
    completedAt: workoutLog?.completedAt,
  });

  const workoutName = useMemo(() => {
    if (isPreview && workoutTemplate) {
      return workoutTemplate.name || 'Workout';
    }

    return workoutLog?.workoutName || 'Workout';
  }, [isPreview, workoutTemplate, workoutLog]);
  const isCardio = Boolean(!isPreview && workoutLog && isCardioWorkout(workoutLog));
  const cardioActivity = workoutLog?.activity ?? '';
  const cardioDistanceM =
    workoutLog?.distanceM && workoutLog.distanceM > 0 ? workoutLog.distanceM : null;
  const cardioDurationS =
    !isPreview && workoutLog?.startedAt && workoutLog?.completedAt
      ? workoutDurationMs(workoutLog) / 1000
      : 0;
  const cardioDuration = formatWorkoutDuration(Math.round(cardioDurationS / 60));
  const cardioTime = cardioDuration.suffix
    ? `${cardioDuration.value} ${cardioDuration.suffix}`
    : cardioDuration.value;

  const exerciseDataList = useMemo(() => {
    if (isPreview) {
      if (!workoutTemplate || templateSets.length === 0 || exercises.length === 0) {
        return [];
      }

      const exerciseMap = new Map<string, Exercise>();
      exercises.forEach((ex) => exerciseMap.set(ex.id, ex));

      const exerciseGroups = new Map<string, (WorkoutTemplateSet | EnrichedWorkoutTemplateSet)[]>();
      templateSets.forEach((set) => {
        const exerciseId = (set as EnrichedWorkoutTemplateSet).exerciseId ?? '';
        if (!exerciseGroups.has(exerciseId)) {
          exerciseGroups.set(exerciseId, []);
        }

        exerciseGroups.get(exerciseId)!.push(set);
      });

      exerciseGroups.forEach((exerciseSets) => {
        exerciseSets.sort((a, b) => (a.setOrder ?? 0) - (b.setOrder ?? 0));
      });

      const exerciseOrder = templateExercises
        ? templateExercises.map((te) => te.exerciseId).filter((id) => exerciseGroups.has(id))
        : Array.from(exerciseGroups.keys());
      const result: ExerciseData[] = [];

      exerciseOrder.forEach((exerciseId, index) => {
        const exercise = exerciseMap.get(exerciseId);
        if (!exercise) {
          return;
        }

        const exerciseSets = exerciseGroups.get(exerciseId) || [];
        const exerciseUnits = unitsFor(exerciseId);

        const exerciseTime = '';

        let workingSetNumber = 0;
        const transformedSets = exerciseSets.map((set) => {
          const setType = set.setType ?? 'normal';
          const isWarmup = isWarmupSet({ setType });
          if (isNumberedWorkoutSet({ setType })) {
            workingSetNumber += 1;
          }

          return {
            setNumber: workingSetNumber,
            setType,
            isWarmup,
            weight: displayWeightKgNumeric(set.targetWeight ?? 0, exerciseUnits),
            reps: set.targetReps ?? 0,
            durationS: set.targetDurationS ?? null,
            distanceM: set.targetDistanceM ?? null,
            partials: 0,
            isCurrent: false,
          };
        });

        const setProgress = exerciseSets.map(() => 0);

        result.push({
          id: exerciseId,
          name: exercise.name ?? '',
          time: exerciseTime,
          exerciseNumber: index + 1,
          sets: transformedSets,
          setProgress,
          trackingType: parseExerciseTrackingType(exercise.trackingType),
          weightUnitKey: getWeightUnitI18nKey(exerciseUnits),
        });
      });

      return result;
    } else {
      if (!workoutLog || sets.length === 0 || exercises.length === 0) {
        return [];
      }

      const exerciseMap = new Map<string, Exercise>();
      exercises.forEach((ex) => exerciseMap.set(ex.id, ex));

      const exerciseGroups = new Map<string, EnrichedWorkoutLogSet[]>();
      sets.forEach((set) => {
        const exerciseId = set.exerciseId ?? '';
        if (!exerciseGroups.has(exerciseId)) {
          exerciseGroups.set(exerciseId, []);
        }

        exerciseGroups.get(exerciseId)!.push(set);
      });

      exerciseGroups.forEach((exerciseSets) => {
        exerciseSets.sort((a, b) => (a.setOrder ?? 0) - (b.setOrder ?? 0));
      });

      const exerciseOrder = logExercises
        ? logExercises.map((le) => le.exerciseId).filter((id) => exerciseGroups.has(id))
        : Array.from(exerciseGroups.keys());
      const result: ExerciseData[] = [];

      exerciseOrder.forEach((exerciseId, index) => {
        const exercise = exerciseMap.get(exerciseId);
        if (!exercise) {
          return;
        }

        const exerciseSets = exerciseGroups.get(exerciseId) || [];
        const exerciseUnits = unitsFor(exerciseId);

        let exerciseTime = '';
        if (index === 0 && workoutLog.startedAt) {
          const date = new Date(workoutLog.startedAt);
          const hours = date.getHours();
          const minutes = date.getMinutes();
          const ampm = hours >= 12 ? 'PM' : 'AM';
          const displayHours = hours % 12 || 12;
          exerciseTime = `${displayHours}:${String(minutes).padStart(2, '0')} ${ampm}`;
        } else {
          exerciseTime = '';
        }

        let workingSetNumber = 0;
        const transformedSets = exerciseSets.map((set) => {
          const isCurrent = (set.setOrder ?? 0) === currentSetOrder;
          const isWarmup = isWarmupSet(set);
          if (isNumberedWorkoutSet(set)) {
            workingSetNumber += 1;
          }

          return {
            setNumber: workingSetNumber,
            setType: set.setType ?? 'normal',
            isWarmup,
            weight: displayWeightKgNumeric(set.weight ?? 0, exerciseUnits),
            reps: set.reps ?? 0,
            durationS: set.durationS ?? null,
            distanceM: set.distanceM ?? null,
            partials: set.partials || 0,
            setNote: set.setNote,
            isCurrent,
            isSkipped: isSkippedWorkoutSet(set),
          };
        });

        const setProgress = exerciseSets.map((set) => {
          if (isSkippedWorkoutSet(set)) {
            return 0;
          }

          if (isPerformedWorkoutSet(set)) {
            return 100;
          } else if (set.setOrder === currentSetOrder) {
            return 50;
          } else {
            return 0;
          }
        });

        result.push({
          id: exerciseId,
          name: exercise.name ?? '',
          time: exerciseTime,
          exerciseNumber: index + 1,
          sets: transformedSets,
          setProgress,
          trackingType: parseExerciseTrackingType(exercise.trackingType),
          weightUnitKey: getWeightUnitI18nKey(exerciseUnits),
        });
      });

      return result;
    }
  }, [
    isPreview,
    workoutTemplate,
    workoutLog,
    templateSets,
    sets,
    exercises,
    logExercises,
    templateExercises,
    currentSetOrder,
    unitsFor,
  ]);

  const totalVolume = useMemo(() => {
    const exerciseById = new Map(exercises.map((e) => [e.id, e]));
    if (isPreview) {
      return shownVolumeKg(
        templateSets.map((set) => {
          const exerciseId = (set as EnrichedWorkoutTemplateSet).exerciseId ?? '';
          const exercise = exerciseById.get(exerciseId);
          return {
            exerciseId,
            weight: set.targetWeight ?? 0,
            reps: set.targetReps ?? 0,
            durationS: set.targetDurationS ?? null,
            distanceM: set.targetDistanceM ?? null,
            setType: set.setType ?? 'normal',
            completionStatus: 'performed' as const,
            equipmentType: exercise?.equipmentType ?? null,
            trackingType: parseExerciseTrackingType(exercise?.trackingType),
          };
        }),
        { bodyWeightKg, countBothExerciseIds }
      );
    }

    return shownVolumeKg(
      sets.map((set) => {
        const exercise = exerciseById.get(set.exerciseId);
        return {
          exerciseId: set.exerciseId,
          weight: set.weight,
          reps: set.reps,
          durationS: set.durationS,
          distanceM: set.distanceM,
          repsInReserve: set.repsInReserve,
          setType: set.setType,
          completionStatus: set.completionStatus,
          equipmentType: set.equipmentType ?? exercise?.equipmentType ?? null,
          trackingType: set.trackingType ?? parseExerciseTrackingType(exercise?.trackingType),
        };
      }),
      { bodyWeightKg, countBothExerciseIds }
    );
  }, [isPreview, templateSets, sets, exercises, bodyWeightKg, countBothExerciseIds]);

  const totalVolumeDisplay = useMemo(
    () => formatDisplayVolumeKg(locale, units, totalVolume),
    [locale, units, totalVolume]
  );

  const completedSetsCount = useMemo(() => {
    if (isPreview) {
      return 0;
    }

    return sets.filter(isPerformedWorkoutSet).length;
  }, [isPreview, sets]);

  let shareDuration: string | null = null;
  if (!isPreview && workoutLog?.startedAt) {
    if (workoutLog.completedAt) {
      const elapsedSeconds = Math.max(0, Math.floor(workoutDurationMs(workoutLog) / 1000));
      const hours = Math.floor(elapsedSeconds / 3600);
      const minutes = Math.floor((elapsedSeconds % 3600) / 60);
      const seconds = elapsedSeconds % 60;
      shareDuration = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    } else {
      shareDuration = `${String(sessionTime.hours).padStart(2, '0')}:${String(sessionTime.minutes).padStart(2, '0')}:${String(sessionTime.seconds).padStart(2, '0')}`;
    }
  }

  const shareMessageLines: string[] = [
    isPreview ? t('workoutHistory.previewTitle') : t('workoutHistory.title'),
    '',
    workoutName,
  ];

  const previewDescription = isPreview ? workoutTemplate?.description?.trim() : null;
  if (previewDescription) {
    shareMessageLines.push(previewDescription);
    shareMessageLines.push('');
  }

  if (workoutLog?.startedAt) {
    const startedAt = new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(workoutLog.startedAt));
    shareMessageLines.push(`${t('workoutDetail.startTime')}: ${startedAt}`);
  }

  if (!isPreview && workoutLog?.completedAt) {
    const completedAt = new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(workoutLog.completedAt));
    shareMessageLines.push(`${t('workoutDetail.endTime')}: ${completedAt}`);
  }

  if (shareDuration) {
    shareMessageLines.push(`${t('workoutHistory.duration')}: ${shareDuration}`);
  }

  if (isCardio) {
    if (cardioDistanceM) {
      shareMessageLines.push(
        `${t('cardio.distance')}: ${formatDistance(locale, cardioDistanceM, units)}`
      );
    }
  } else {
    shareMessageLines.push(
      `${t('workoutDetail.volume')}: ${totalVolumeDisplay} ${t(weightUnitKey)}`
    );
    if (!isPreview) {
      shareMessageLines.push(
        `${t('workoutHistory.setsDone')}: ${formatInteger(completedSetsCount)}`
      );
    }
  }

  if (!isCardio && exerciseDataList.length > 0) {
    shareMessageLines.push(
      t('workoutDetail.exercisesCount', { count: formatInteger(exerciseDataList.length) })
    );
  }

  const shareSetValue = (exercise: ExerciseData, set: ExerciseData['sets'][number]) => {
    const unitLabel = t(exercise.weightUnitKey ?? weightUnitKey);
    const parsedType = parseExerciseTrackingType(exercise.trackingType);
    const resolved = parsedType
      ? resolvedTrackingType(parsedType, {
          weight: set.weight,
          reps: set.reps,
          durationS: set.durationS,
          distanceM: set.distanceM,
        })
      : null;
    if (!resolved) {
      return `${formatNumber(set.weight, { maximumFractionDigits: 1 })} ${unitLabel} × ${formatInteger(set.reps)}`;
    }

    const fields = trackingFields(resolved);
    const parts = fields.map((field) => {
      if (field === 'weight') {
        const kind = weightFieldKind(parsedType);
        let sign = '';
        if (kind === 'added' && set.weight > 0) {
          sign = '+';
        } else if (kind === 'assisted' && set.weight > 0) {
          sign = '-';
        }

        return `${sign}${formatNumber(set.weight, { maximumFractionDigits: 1 })} ${unitLabel}`;
      }

      if (field === 'reps') {
        return formatInteger(set.reps);
      }

      if (field === 'duration') {
        return formatTrackingDurationClock(set.durationS ?? 0);
      }

      return formatTrackingDistance(parsedType, set.distanceM ?? 0, units, locale ?? 'en-US');
    });
    if (fields.includes('weight') && fields.includes('reps')) {
      return `${parts[fields.indexOf('weight')]} × ${parts[fields.indexOf('reps')]}`;
    }

    if (fields.length === 1 && fields[0] === 'reps') {
      return `${parts[0]} ${t('workoutSession.repsShort')}`;
    }

    return parts.join(' · ');
  };

  if (!isCardio && exerciseDataList.length > 0) {
    shareMessageLines.push('');
    exerciseDataList.forEach((exercise) => {
      shareMessageLines.push(
        `${t('workoutHistory.exercise', { number: exercise.exerciseNumber })}: ${exercise.name}`
      );
      exercise.sets.forEach((set) => {
        const badgeKey = workoutSetBadgeKey(set.setType);
        const label = badgeKey ? t(badgeKey) : t('workoutHistory.set', { number: set.setNumber });
        shareMessageLines.push(`  ${label}: ${shareSetValue(exercise, set)}`);
      });
      shareMessageLines.push('');
    });
  }

  const shareMessage = shareMessageLines.join('\n').trimEnd();

  const handleShare = useCallback(async () => {
    if (isSharing) {
      return;
    }

    setIsSharing(true);
    try {
      await shareText(shareMessage, { title: workoutName }, { subject: workoutName });
    } catch (error) {
      console.error('Failed to share workout session history:', error);
      showSnackbar('error', t('workoutHistory.shareFailed'));
    } finally {
      setIsSharing(false);
    }
  }, [isSharing, shareMessage, shareText, t, workoutName]);

  const footerContent = useMemo(() => {
    if (isPreview && onStartWorkout) {
      return (
        <View className="gap-2">
          <Button
            label={t('workoutHistory.startThisWorkout')}
            variant="accent"
            size="md"
            width="full"
            onPress={onStartWorkout}
          />
          {onStartTimeBudget ? (
            <View className="gap-2">
              <Text className="text-sm font-semibold text-text-primary">
                {t('comeback.budget.title')}
              </Text>
              <View className="flex-row gap-2">
                {WORKOUT_TIME_BUDGETS.map((minutes) => (
                  <Button
                    key={minutes}
                    label={t('comeback.budget.minutes', { minutes })}
                    variant="outline"
                    size="md"
                    width="flex-1"
                    onPress={() => onStartTimeBudget(minutes)}
                    testID={`workout-budget-${minutes}`}
                  />
                ))}
              </View>
              <Text className="text-xs text-text-secondary">{t('comeback.budget.hint')}</Text>
            </View>
          ) : null}
          {onStartQuickComeback ? (
            <>
              <Button
                label={t('comeback.quick.start')}
                variant="outline"
                size="md"
                width="full"
                onPress={onStartQuickComeback}
                testID="start-quick-comeback"
              />
              <Text className="text-center text-xs text-text-secondary">
                {t('comeback.quick.hint')}
              </Text>
            </>
          ) : null}
        </View>
      );
    }

    return null;
  }, [isPreview, onStartQuickComeback, onStartTimeBudget, onStartWorkout, t]);

  let exercisesList: ReactNode;
  if (isCardio) {
    exercisesList = null;
  } else if (isPreview && recommendations === null) {
    exercisesList = null;
  } else if (isPreview && recommendations && recommendations.length > 0) {
    exercisesList = <WorkoutRecommendationList recommendations={recommendations} />;
  } else if (exerciseDataList.length > 0) {
    exercisesList = exerciseDataList.map((exercise, index) => (
      <ExerciseItem
        key={exercise.id}
        exercise={exercise}
        isLast={index === exerciseDataList.length - 1}
        weightUnitKey={exercise.weightUnitKey ?? weightUnitKey}
        units={units}
        isPreview={isPreview}
      />
    ));
  } else {
    exercisesList = (
      <Text className="text-text-secondary">{t('workoutHistory.noExercisesYet')}</Text>
    );
  }

  const plated = isPlated(theme.skin);
  const showsTimer = !isPreview && shouldShowTimer;
  const timerValue = [sessionTime.hours, sessionTime.minutes, sessionTime.seconds]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
  const eyebrow = isPreview
    ? t('workoutHistory.previewSubtitle')
    : t('workoutHistory.workoutInProgress');
  const volumeLabel = `${totalVolumeDisplay} ${t(weightUnitKey)} ${t('workoutHistory.volume')}`;
  const setsDoneLabel = isPreview
    ? null
    : `${formatInteger(completedSetsCount)} ${t('workoutHistory.setsDone')}`;

  let sessionHero: ReactNode;
  if (isCardio) {
    sessionHero = (
      <View className="gap-4">
        <View className="min-w-0">
          <Text
            className="mb-0.5 block text-sm font-semibold"
            style={{ color: theme.colors.accent.primary }}
          >
            {eyebrow}
          </Text>
          <Text className="text-xl font-semibold text-text-primary">{workoutName}</Text>
        </View>
        <CardioSummaryCard
          activity={cardioActivity}
          name={workoutName}
          time={cardioTime}
          distance={cardioDistanceM ? formatDistance(locale, cardioDistanceM, units) : null}
          pace={
            cardioDistanceM &&
            !workoutLog?.effort &&
            (cardioActivity === 'walk' || cardioActivity === 'run')
              ? formatPace(locale, cardioDistanceM, cardioDurationS, units)
              : null
          }
        />
      </View>
    );
  } else if (plated) {
    sessionHero = (
      <PlatedSessionHero
        eyebrow={eyebrow}
        title={workoutName}
        description={previewDescription}
        timer={showsTimer ? { value: timerValue, label: t('workoutHistory.duration') } : null}
        volume={volumeLabel}
        setsDone={setsDoneLabel}
      />
    );
  } else {
    sessionHero = (
      <View className="gap-2">
        <View className="flex-row items-center justify-between gap-3">
          <View className="min-w-0 flex-1">
            <Text
              className="mb-0.5 block text-sm font-semibold"
              style={{ color: theme.colors.accent.primary }}
            >
              {eyebrow}
            </Text>
            <Text className="text-xl font-semibold text-text-primary">{workoutName}</Text>
            {previewDescription ? (
              <Text className="mt-1 text-sm text-text-secondary">{previewDescription}</Text>
            ) : null}
          </View>
          {showsTimer ? (
            <View className="shrink-0 items-end">
              <Text className="font-mono text-3xl font-bold tabular-nums text-text-primary">
                {timerValue}
              </Text>
              <Text className="text-sm font-medium text-text-secondary">
                {t('workoutHistory.duration')}
              </Text>
            </View>
          ) : null}
        </View>

        <View className="mt-1 flex-row flex-wrap items-center gap-x-3 gap-y-2">
          <SkinBox
            nested
            className="flex-row items-center gap-1.5 rounded-control px-3 py-1.5"
            style={{ backgroundColor: theme.colors.status.info20 }}
          >
            <Weight size={theme.iconSize.md} color={theme.colors.status.info} />
            <Text className="text-sm font-semibold" style={{ color: theme.colors.status.info }}>
              {volumeLabel}
            </Text>
          </SkinBox>
          {setsDoneLabel ? (
            <SkinBox
              nested
              className="flex-row items-center gap-1.5 rounded-control px-3 py-1.5"
              style={{ backgroundColor: theme.colors.background.ink5 }}
            >
              <Dumbbell size={theme.iconSize.md} color={theme.colors.text.secondary} />
              <Text className="text-sm font-semibold text-text-secondary">{setsDoneLabel}</Text>
            </SkinBox>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={isPreview ? t('workoutHistory.previewTitle') : t('workoutHistory.title')}
      headerRight={
        <IconButton
          icon={Share2}
          variant="header"
          flatInk={theme.colors.text.secondary}
          accessibilityLabel={t('workoutHistory.share')}
          accessibilityHint={t('workoutHistory.shareDescription')}
          onPress={() => void handleShare()}
          disabled={isSharing}
        />
      }
      footer={footerContent}
    >
      <View className="gap-6 px-4 pb-8 pt-4">
        {sessionHero}

        {isPreview && workoutTemplate && hasPastSessions ? (
          <Button
            label={t('workoutHistory.viewHistory')}
            icon={History}
            variant="outline"
            size="md"
            width="full"
            onPress={() => setIsTemplateHistoryVisible(true)}
          />
        ) : null}

        {plated || isCardio ? null : (
          <View className="h-px" style={{ backgroundColor: theme.colors.border.light }} />
        )}

        {isCardio ? null : <View className="flex-col gap-3">{exercisesList}</View>}
        <View className="h-8" />
      </View>

      {isPreview && workoutTemplate && isTemplateHistoryVisible ? (
        <PastWorkoutsHistoryModal
          visible={true}
          onClose={() => setIsTemplateHistoryVisible(false)}
          templateId={workoutTemplate.id}
          title={workoutName}
        />
      ) : null}
    </FullScreenModal>
  );
}
