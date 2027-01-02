import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { WifiOff } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { useCoach } from '@/components/CoachContext';
import { ComebackSummaryLine } from '@/components/comeback/ComebackSummaryLine';
import ConfettiOverlay from '@/components/ConfettiOverlay';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import CreateWorkoutModal from '@/components/modals/CreateWorkoutModal';
import { HOME_ROUTE } from '@/components/navigation/navDestinations';
import { SetupNudgeCard } from '@/components/onboarding/SetupNudgeCard';
import { Button } from '@/components/theme/Button';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { RoutineUpdateSheet } from '@/components/workout/RoutineUpdateSheet';
import { WorkoutSessionFeedback } from '@/components/workout/WorkoutSessionFeedback';
import { WorkoutSummaryProgression } from '@/components/workout/WorkoutSummaryProgression';
import { WorkoutSummaryCelebration } from '@/components/WorkoutSummaryCelebration';
import { HEALTH_CONNECT_PROMPT_PENDING } from '@/constants/misc';
import { useUnreadChat } from '@/context/UnreadChatContext';
import type { WorkoutCompletedPayload } from '@/database/models/ChatMessage';
import { ChatService } from '@/database/services/ChatService';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { ExerciseUserSettingsService } from '@/database/services/ExerciseUserSettingsService';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { WorkoutService } from '@/database/services/WorkoutService';
import {
  type RoutineUpdateSuggestion,
  WorkoutTemplateService,
} from '@/database/services/WorkoutTemplateService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useNativeShareText } from '@/hooks/useNativeShareText';
import { useSettings } from '@/hooks/useSettings';
import { useSetupNudge } from '@/hooks/useSetupNudge';
import { useTheme } from '@/hooks/useTheme';
import AiServiceClient from '@/services/AiService';
import { isCoachReplyBusy } from '@/services/coachReplyStore';
import { startCoachReply } from '@/services/coachReplyStream';
import { recordPositiveMoment } from '@/services/reviewPrompt';
import { formatDistance } from '@/utils/cardioFormat';
import { displayWeightKgNumeric, formatDisplayVolumeKg } from '@/utils/formatDisplayWeight';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { showSnackbar } from '@/utils/snackbarService';
import { shownVolumeKg } from '@/utils/trainingStats/volume';
import { getWeightUnitI18nKey } from '@/utils/units';
import { formatWorkoutDuration } from '@/utils/workout';
import { buildWorkoutCompletedSummaryForLLM } from '@/utils/workoutAI';
import { workoutDurationMs } from '@/utils/workoutDuration';
import { JUST_FINISHED_WINDOW_MS, playWorkoutSummaryHaptic } from '@/utils/workoutSummaryHaptic';

const REVIEW_MOMENT_DELAY_MS = 2500;

export default function WorkoutSummaryScreen() {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const router = useRouter();
  const params = useLocalSearchParams<{ workoutLogId?: string; showSessionFeedback?: string }>();
  const workoutLogId = params.workoutLogId;
  const { setUnreadCount } = useUnreadChat();
  const { openCoach } = useCoach();
  const { units, isAiConfigured } = useSettings();
  const { shareText } = useNativeShareText();
  const setupNudge = useSetupNudge(['workout']);
  const processedWorkoutRef = useRef<string | null>(null);

  const [totalTime, setTotalTime] = useState<string>('0m');
  const [volume, setVolume] = useState<string>('');
  const [volumeUnit, setVolumeUnit] = useState<string>('');
  const [caloriesBurned, setCaloriesBurned] = useState<number>(0);
  const [personalRecords, setPersonalRecords] = useState<number>(0);
  const [goalProgress, setGoalProgress] = useState<
    { exerciseName: string; current: number; target: number; unit: string }[]
  >([]);
  const [isLoadingWorkout, setIsLoading] = useKeyedState(() => true, [workoutLogId]);
  const [loadError, setError] = useKeyedState<string | null>(() => null, [workoutLogId]);
  const isLoading = workoutLogId ? isLoadingWorkout : false;
  const error = workoutLogId ? loadError : t('workout.summary.noWorkoutId');
  const [isFeedbackLoading, setIsFeedbackLoading] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [showHealthPrompt, setShowHealthPrompt] = useState(false);
  const [routineSuggestion, setRoutineSuggestion] = useState<RoutineUpdateSuggestion | null>(null);
  const [isUpdatingRoutine, setIsUpdatingRoutine] = useState(false);
  const [isFreeWorkout, setIsFreeWorkout] = useState(false);
  const [showCreateRoutine, setShowCreateRoutine] = useState(false);
  const [cardioSummary, setCardioSummary] = useState<{
    activity: string;
    name: string;
    time: string;
    distance: string | null;
  } | null>(null);

  useKeepScreenAwake('workout-feedback', isFeedbackLoading);

  const healthPromptShownRef = useRef(false);
  const reviewMomentTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (reviewMomentTimerRef.current) {
        clearTimeout(reviewMomentTimerRef.current);
      }
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    const consumeHealthPrompt = async () => {
      try {
        if ((await AsyncStorage.getItem(HEALTH_CONNECT_PROMPT_PENDING)) === 'true') {
          await AsyncStorage.removeItem(HEALTH_CONNECT_PROMPT_PENDING);
          healthPromptShownRef.current = true;
          if (!cancelled) {
            setShowHealthPrompt(true);
          }
        }
      } catch (e) {
        handleError(e, 'workout-summary.healthPrompt');
      }
    };

    inBackground(consumeHealthPrompt(), 'WorkoutSummaryScreen.consumeHealthPrompt');

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const loadWorkoutData = async () => {
      if (!workoutLogId) {
        return;
      }

      if (processedWorkoutRef.current === workoutLogId) {
        return;
      }

      processedWorkoutRef.current = workoutLogId;

      try {
        const details = await WorkoutService.getWorkoutWithDetails(workoutLogId);
        const workoutLog = details.workoutLog;
        const sets = details.sets ?? [];
        const [bodyWeightKg, countBothExerciseIds] = await Promise.all([
          UserMetricService.getUserBodyWeightKgForVolume(),
          ExerciseUserSettingsService.getCountBothExerciseIds(),
        ]);

        let completedWorkout = workoutLog;
        let personalRecordsData: Awaited<
          ReturnType<typeof WorkoutService.completeWorkout>
        >['personalRecords'] = [];
        let isCardio = workoutLog.type === 'cardio' || Boolean(workoutLog.activity);
        if (!workoutLog.completedAt) {
          const result = await WorkoutService.completeWorkout(workoutLogId);
          completedWorkout = result.workoutLog;
          isCardio = completedWorkout.type === 'cardio' || Boolean(completedWorkout.activity);
          personalRecordsData = isCardio ? [] : result.personalRecords;
        } else if (!isCardio) {
          personalRecordsData = await WorkoutAnalytics.detectPersonalRecords(workoutLog);
        }

        if (!isCardio) {
          setIsFreeWorkout(!completedWorkout.templateId);
          inBackground(
            (async () => {
              try {
                const suggestion =
                  await WorkoutTemplateService.getRoutineUpdateSuggestion(workoutLogId);
                setRoutineSuggestion(suggestion);
              } catch (routineError) {
                handleError(routineError, 'WorkoutSummaryScreen.routineSuggestion', {
                  showSnackbar: false,
                });
              }
            })(),
            'WorkoutSummaryScreen.routineSuggestion'
          );
        }

        let durationStr = `0 ${t('common.min')}`;
        if (completedWorkout.startedAt && completedWorkout.completedAt) {
          const durationMs = workoutDurationMs(completedWorkout);
          const durationMinutes = Math.round(durationMs / 60000);
          const { value, suffix } = formatWorkoutDuration(durationMinutes);
          durationStr = suffix ? `${value} ${suffix}` : value;
          setTotalTime(durationStr);
        }

        if (isCardio) {
          const durationMinutes =
            completedWorkout.startedAt && completedWorkout.completedAt
              ? Math.max(0, Math.round(workoutDurationMs(completedWorkout) / 60000))
              : 0;
          const durationDisplay = formatWorkoutDuration(durationMinutes);
          const durationText = durationDisplay.suffix
            ? `${durationDisplay.value} ${durationDisplay.suffix}`
            : durationDisplay.value;
          setCardioSummary({
            activity: completedWorkout.activity ?? '',
            name: completedWorkout.workoutName ?? '',
            time: durationText,
            distance:
              completedWorkout.distanceM && completedWorkout.distanceM > 0
                ? formatDistance(
                    i18n.resolvedLanguage ?? i18n.language,
                    completedWorkout.distanceM,
                    units
                  )
                : null,
          });
          setVolume('');
          setVolumeUnit('');
          setPersonalRecords(0);
          setGoalProgress([]);
          setShowConfetti(false);
          setIsLoading(false);
          return;
        }

        const weightUnitKey = getWeightUnitI18nKey(units);
        const weightUnit = t(weightUnitKey);
        const volumeKg = shownVolumeKg(sets, { bodyWeightKg, countBothExerciseIds });
        const formattedVolume =
          volumeKg > 0
            ? formatDisplayVolumeKg(i18n.resolvedLanguage ?? i18n.language, units, volumeKg)
            : '0';
        const volumeStr = `${formattedVolume} ${weightUnit}`;

        setVolume(formattedVolume);
        setVolumeUnit(weightUnit);

        if (completedWorkout.caloriesBurned && completedWorkout.caloriesBurned > 0) {
          setCaloriesBurned(completedWorkout.caloriesBurned);
        }

        const prsCount =
          personalRecordsData && Array.isArray(personalRecordsData)
            ? personalRecordsData.length
            : 0;
        setPersonalRecords(prsCount);

        const relevantExerciseIds = [...new Set(personalRecordsData.map((pr) => pr.exerciseId))];
        const progress: {
          exerciseName: string;
          current: number;
          target: number;
          unit: string;
        }[] = [];

        for (const exerciseId of relevantExerciseIds) {
          const activeGoals = await ExerciseGoalService.getActiveGoalsForExercise(exerciseId);
          const prForExercise = personalRecordsData.find(
            (pr) => pr.exerciseId === exerciseId && pr.type === 'weight'
          );

          if (prForExercise && activeGoals.length > 0) {
            for (const goal of activeGoals) {
              if (goal.goalType === '1rm' && goal.targetWeight) {
                progress.push({
                  exerciseName: goal.exerciseNameSnapshot || prForExercise.exerciseName,
                  current: displayWeightKgNumeric(prForExercise.newRecord.weight, units),
                  target: displayWeightKgNumeric(goal.targetWeight, units),
                  unit: weightUnit,
                });
              }
            }
          }
        }

        setGoalProgress(progress);

        const llmSummary = await buildWorkoutCompletedSummaryForLLM(workoutLogId, {
          volumeStr,
          durationStr,
          personalRecords: prsCount,
          weightUnit,
          format: 'json',
        });

        const workoutCompletedPayload: WorkoutCompletedPayload = {
          type: 'workoutCompleted',
          workoutLogId,
          workoutName: completedWorkout.workoutName,
          volume: volumeStr,
          duration: durationStr,
          personalRecords: prsCount,
          weightUnit,
        };
        await ChatService.saveMessage({
          sender: 'coach',
          message: t('workoutSummary.completedMessage', {
            workoutName: completedWorkout.workoutName,
          }),
          context: 'exercise',
          summarizedMessage: llmSummary,
          payloadJson: JSON.stringify(workoutCompletedPayload),
        });

        inBackground(
          setUnreadCount('exercise', (prev) => prev + 1),
          'WorkoutSummaryScreen.setUnreadCount'
        );

        setShowConfetti(true);
        playWorkoutSummaryHaptic({
          personalRecords: prsCount,
          completedAt: completedWorkout.completedAt,
        });
        setIsLoading(false);

        const finishedAt = completedWorkout.completedAt;
        if (finishedAt && Date.now() - finishedAt <= JUST_FINISHED_WINDOW_MS) {
          reviewMomentTimerRef.current = setTimeout(() => {
            if (!healthPromptShownRef.current) {
              void recordPositiveMoment('workoutCompleted');
            }
          }, REVIEW_MOMENT_DELAY_MS);
        }
      } catch (err) {
        handleError(err, 'WorkoutSummaryScreen.load', { showSnackbar: false });
        setError(err instanceof Error ? err.message : t('workout.summary.failedToLoad'));
        setIsLoading(false);
      }
    };

    inBackground(loadWorkoutData(), 'WorkoutSummaryScreen.loadWorkoutData');
  }, [
    i18n.language,
    i18n.resolvedLanguage,
    setError,
    setIsLoading,
    setUnreadCount,
    t,
    units,
    workoutLogId,
  ]);

  const handleGoHome = () => {
    router.navigate(HOME_ROUTE);
  };

  const handleUpdateRoutine = async () => {
    if (!workoutLogId || isUpdatingRoutine) {
      return;
    }

    setIsUpdatingRoutine(true);
    try {
      const result = await WorkoutTemplateService.applyRoutineUpdateFromWorkout(workoutLogId);
      setRoutineSuggestion(null);
      if (result.updated) {
        showSnackbar('success', t('routineEditor.routineUpdate.updated'));
      }
    } catch (err) {
      handleError(err, 'workout-summary.updateRoutine', { showSnackbar: false });
      showSnackbar('error', t('routineEditor.routineUpdate.error'));
    } finally {
      setIsUpdatingRoutine(false);
    }
  };

  const handleShareSummary = async () => {
    const lines = cardioSummary
      ? [
          t('workoutSummary.shareText'),
          '',
          `${t('workoutSummary.duration')}: ${cardioSummary.time}`,
          ...(cardioSummary.distance ? [`${t('cardio.distance')}: ${cardioSummary.distance}`] : []),
        ]
      : [
          t('workoutSummary.shareText'),
          '',
          `${t('workoutSummary.duration')}: ${totalTime}`,
          `${t('workoutSummary.volume')}: ${volume} ${volumeUnit}`,
          ...(caloriesBurned > 0
            ? [
                `${t('workoutSummary.caloriesBurned')}: ${t('common.amount_kcal', {
                  amount: formatEnergyWithUnit(caloriesBurned),
                })}`,
              ]
            : []),
          ...(personalRecords > 0
            ? [t('workoutSummary.sharePersonalRecords', { count: personalRecords })]
            : []),
        ];

    try {
      await shareText(lines.join('\n'));
    } catch (err) {
      console.error('Error sharing workout summary:', err);
    }
  };

  const handleGetFeedback = async () => {
    if (!workoutLogId) {
      showSnackbar('error', t('workout.summary.noWorkoutId'));
      return;
    }

    setIsFeedbackLoading(true);
    try {
      const aiConfig = await AiServiceClient.getAiConfig();
      if (!aiConfig) {
        showSnackbar('error', t('ai.settings.notConfigured'));
        return;
      }

      if (isCoachReplyBusy()) {
        showSnackbar('error', t('coach.errors.replyInProgress'));
        return;
      }

      await SettingsService.setCoachConversationContext('exercise');
      void startCoachReply({
        kind: 'workoutFeedback',
        aiConfig,
        context: 'exercise',
        workoutLogId,
      });
      router.navigate(HOME_ROUTE);
      openCoach();
    } catch (err) {
      handleError(err, 'workout-summary.getFeedback', {
        snackbarMessage: t('workout.summary.failedToGetFeedback'),
        consoleMessage: '[WorkoutSummary] Error getting feedback:',
      });
    } finally {
      setIsFeedbackLoading(false);
    }
  };

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg-primary">
        <ActivityIndicator size="large" color={theme.colors.accent.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View className="flex-1 items-center justify-center bg-bg-primary px-6">
        <ErrorStateCard
          icon={WifiOff}
          title={error}
          description={t('workout.summary.unableToLoad')}
          buttonLabel={t('common.goHome')}
          onButtonPress={handleGoHome}
        />
      </View>
    );
  }

  return (
    <AreaLockGate area="workout">
      <WorkoutSummaryCelebration
        onGoHome={handleGoHome}
        onShareSummary={handleShareSummary}
        onGetFeedback={isAiConfigured ? handleGetFeedback : undefined}
        isGetFeedbackLoading={isFeedbackLoading}
        sessionFeedback={
          workoutLogId ? (
            <WorkoutSessionFeedback
              logId={workoutLogId}
              initiallyOpen={params.showSessionFeedback === '1'}
            />
          ) : null
        }
        totalTime={totalTime}
        volume={volume}
        volumeUnit={volumeUnit}
        personalRecords={personalRecords}
        caloriesBurned={caloriesBurned}
        goalProgress={goalProgress}
        cardioSummary={cardioSummary}
      >
        {setupNudge ? <SetupNudgeCard {...setupNudge} /> : null}
        <ComebackSummaryLine />
        {workoutLogId && isFreeWorkout && !cardioSummary ? (
          <Button
            label={t('routineEditor.saveAsRoutine')}
            variant="outline"
            size="md"
            width="full"
            onPress={() => setShowCreateRoutine(true)}
            testID="workout-save-as-routine"
          />
        ) : null}
        {workoutLogId && !cardioSummary ? <WorkoutSummaryProgression logId={workoutLogId} /> : null}
      </WorkoutSummaryCelebration>
      {showConfetti ? <ConfettiOverlay /> : null}
      {routineSuggestion && !showHealthPrompt ? (
        <RoutineUpdateSheet
          visible
          templateName={routineSuggestion.templateName}
          changes={routineSuggestion.changes}
          exerciseNames={routineSuggestion.exerciseNames}
          isUpdating={isUpdatingRoutine}
          onUpdate={handleUpdateRoutine}
          onLeave={() => setRoutineSuggestion(null)}
        />
      ) : null}
      {workoutLogId && isFreeWorkout && !showHealthPrompt ? (
        <CreateWorkoutModal
          visible={showCreateRoutine}
          onClose={() => setShowCreateRoutine(false)}
          sourceWorkoutLogId={workoutLogId}
        />
      ) : null}
      {/* eslint-disable-next-line local/no-sibling-modals -- the health prompt is shown on load, before any other sheet can be opened */}
      <ConfirmationModal
        visible={showHealthPrompt}
        onClose={() => setShowHealthPrompt(false)}
        onConfirm={() => router.navigate('/app/onboarding/health-connect?nextRoute=/app')}
        title={t('workout.summary.healthPrompt.title')}
        message={t('workout.summary.healthPrompt.message')}
        confirmLabel={t('workout.summary.healthPrompt.confirm')}
        cancelLabel={t('workout.summary.healthPrompt.later')}
        variant="primary"
      />
    </AreaLockGate>
  );
}
