import { Plus } from 'lucide-react-native';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { NotificationsOffNotice } from '@/components/notifications/NotificationsOffNotice';
import { ListRow } from '@/components/theme/ListRow';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { StepperInput } from '@/components/theme/StepperInput';
import { TextButton } from '@/components/theme/TextButton';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { SettingsService } from '@/database/services/SettingsService';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useNotificationDelivery } from '@/hooks/useNotificationDelivery';
import { useNotificationPreferences } from '@/hooks/useNotificationPreferences';
import { useTheme } from '@/hooks/useTheme';
import { useWeekStart } from '@/hooks/useWeekStart';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import { NotificationService } from '@/services/NotificationService';
import { inBackground } from '@/utils/inBackground';
import type { WeekStart } from '@/utils/trainingProfile';

const WEEK_START_OPTIONS: readonly { value: WeekStart; labelKey: string }[] = [
  { value: 1, labelKey: 'workoutSettings.week.monday' },
  { value: 6, labelKey: 'workoutSettings.week.saturday' },
  { value: 0, labelKey: 'workoutSettings.week.sunday' },
];

const GOAL_SAVE_DEBOUNCE_MS = 600;
const DEFAULT_GOAL_SESSIONS = 3;

const loadConsistencyGoal = async (): Promise<number | null> => {
  const goal = await ExerciseGoalService.getActiveConsistencyGoal();
  return goal?.targetSessionsPerWeek ?? null;
};

function WeeklyGoalContent({
  goalSessions,
  visible,
  busy,
  actionFailed,
  onAdd,
  onRemove,
}: {
  goalSessions: number | null;
  visible: boolean;
  busy: boolean;
  actionFailed: boolean;
  onAdd: () => void;
  onRemove: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { prefs, update } = useNotificationPreferences(visible);
  const delivery = useNotificationDelivery();
  const [sessions, setSessions] = useKeyedState<number>(
    (previous) => goalSessions ?? previous?.value ?? DEFAULT_GOAL_SESSIONS,
    [goalSessions]
  );
  const [saveError, setSaveError] = useState(false);
  const pendingRef = useRef<{
    timer: ReturnType<typeof setTimeout> | null;
    value: number | null;
  }>({ timer: null, value: null });

  const persist = async (value: number) => {
    setSaveError(false);
    try {
      await ExerciseGoalService.saveGoal({
        goalType: 'consistency',
        targetSessionsPerWeek: value,
      });
    } catch {
      setSaveError(true);
    }
  };

  const queueSave = (value: number) => {
    pendingRef.current.value = value;
    if (pendingRef.current.timer) {
      clearTimeout(pendingRef.current.timer);
    }

    pendingRef.current.timer = setTimeout(() => {
      pendingRef.current.timer = null;
      const next = pendingRef.current.value;
      pendingRef.current.value = null;
      if (next !== null) {
        void persist(next);
      }
    }, GOAL_SAVE_DEBOUNCE_MS);
  };

  const clearPendingSave = () => {
    if (pendingRef.current.timer) {
      clearTimeout(pendingRef.current.timer);
      pendingRef.current.timer = null;
    }

    pendingRef.current.value = null;
  };

  useEffect(
    () => () => {
      if (pendingRef.current.timer) {
        clearTimeout(pendingRef.current.timer);
        pendingRef.current.timer = null;
      }

      const pending = pendingRef.current.value;
      pendingRef.current.value = null;
      if (pending !== null) {
        void ExerciseGoalService.saveGoal({
          goalType: 'consistency',
          targetSessionsPerWeek: pending,
        }).catch(() => undefined);
      }
    },
    []
  );

  if (goalSessions === null) {
    return (
      <View>
        <ListRow
          variant="grouped"
          title={t('workoutSettings.weeklyGoal.sessionsPerWeek')}
          subtitle={t('workoutSettings.weeklyGoal.sessionsHint')}
          trailing={<Plus size={theme.iconSize.md} color={theme.colors.accent.primary} />}
          onPress={onAdd}
          disabled={busy}
          testID="weekly-goal-add"
        />
        {actionFailed ? (
          <Text
            accessibilityRole="alert"
            className="px-4 pb-3 text-sm text-status-error"
            testID="weekly-goal-action-error"
          >
            {t('workoutSettings.weeklyGoal.saveFailed')}
          </Text>
        ) : null}
      </View>
    );
  }

  const changeSessions = (next: number) => {
    const clamped = Math.max(1, Math.min(7, Math.round(next)));
    setSessions(clamped);
    queueSave(clamped);
  };

  const handleRemove = () => {
    clearPendingSave();
    onRemove();
  };

  return (
    <View className="gap-4 p-4 pt-2">
      <View className="gap-1">
        <StepperInput
          label={t('workoutSettings.weeklyGoal.sessionsPerWeek')}
          value={sessions}
          maxFractionDigits={0}
          onIncrement={() => changeSessions(sessions + 1)}
          onDecrement={() => changeSessions(sessions - 1)}
          onChangeValue={(value) => changeSessions(value)}
        />
        <Text className="text-sm" style={{ color: theme.colors.text.secondary }}>
          {t('workoutSettings.weeklyGoal.sessionsHint')}
        </Text>
      </View>

      <View className="border-t border-border-light pt-4">
        <ToggleInput
          embedded
          items={[
            {
              key: 'goalNotice',
              label: t('workoutSettings.weeklyGoal.notice'),
              subtitle: t('workoutSettings.weeklyGoal.noticeHint'),
              value: prefs.goalAtRisk,
              onValueChange: (value) => {
                void Promise.all([
                  update({ goalAtRisk: value }),
                  value ? NotificationService.requestPermissions() : Promise.resolve(false),
                ]).then(() => {
                  inBackground(
                    refreshAllNotifications(),
                    'TrainingPreferencesSection.toggleGoalNotice'
                  );
                });
              },
            },
          ]}
        />
      </View>
      <NotificationsOffNotice delivery={delivery} testID="weekly-goal-notices-off" />
      <TextButton
        label={t('workoutSettings.weeklyGoal.remove')}
        tone="danger"
        onPress={handleRemove}
        disabled={busy}
        testID="weekly-goal-remove"
      />
      {saveError || actionFailed ? (
        <Text accessibilityRole="alert" className="text-sm text-status-error">
          {t('workoutSettings.weeklyGoal.saveFailed')}
        </Text>
      ) : null}
    </View>
  );
}

export function TrainingPreferencesSection({ visible }: { visible: boolean }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const weekStartsOn = useWeekStart();
  const goal = useKeyedAsync(visible ? 'consistency-goal' : null, loadConsistencyGoal, null, {
    scope: 'TrainingPreferencesSection.consistencyGoal',
  });
  const [goalAction, setGoalAction] = useState({ busy: false, failed: false });

  const changeWeekStart = (value: string) => {
    const weekStart = Number(value) as WeekStart;
    void SettingsService.setWeekStart(weekStart)
      .then(() => {
        inBackground(refreshAllNotifications(), 'TrainingPreferencesSection.weekStart');
      })
      .catch(() => undefined);
  };

  const runGoalAction = async (action: () => Promise<void>) => {
    if (goalAction.busy) {
      return;
    }

    setGoalAction({ busy: true, failed: false });
    try {
      await action();
      await goal.reload();
      setGoalAction({ busy: false, failed: false });
    } catch {
      setGoalAction({ busy: false, failed: true });
    }
  };

  const addGoal = () => {
    void runGoalAction(async () => {
      await ExerciseGoalService.saveGoal({
        goalType: 'consistency',
        targetSessionsPerWeek: DEFAULT_GOAL_SESSIONS,
      });
    });
  };

  const removeGoal = () => {
    void runGoalAction(async () => {
      const active = await ExerciseGoalService.getActiveConsistencyGoal();
      if (active) {
        await ExerciseGoalService.deleteGoal(active.id);
      }
    });
  };

  const renderGoal = (): ReactNode => {
    if (goal.isLoading) {
      return (
        <View className="items-start p-4 pt-2">
          <ActivityIndicator color={theme.colors.accent.primary} />
        </View>
      );
    }

    if (goal.failed) {
      return (
        <View className="items-start gap-2 p-4 pt-2">
          <Text accessibilityRole="alert" className="text-sm text-status-error">
            {t('workoutSettings.weeklyGoal.loadFailed')}
          </Text>
          <TextButton
            label={t('common.tryAgain')}
            onPress={() => void goal.reload()}
            testID="weekly-goal-retry"
          />
        </View>
      );
    }

    return (
      <WeeklyGoalContent
        goalSessions={goal.value}
        visible={visible}
        busy={goalAction.busy}
        actionFailed={goalAction.failed}
        onAdd={addGoal}
        onRemove={removeGoal}
      />
    );
  };

  return (
    <View className="gap-3">
      <GenericCard variant="flat">
        <View className="gap-3 p-4" testID="week-start-settings">
          <Text className="text-base font-semibold text-text-primary">
            {t('workoutSettings.week.title')}
          </Text>
          <Text className="text-sm" style={{ color: theme.colors.text.secondary }}>
            {t('workoutSettings.week.startsOn')}
          </Text>
          <SegmentedControl
            variant="pill"
            fullWidth
            value={String(weekStartsOn)}
            onValueChange={changeWeekStart}
            options={WEEK_START_OPTIONS.map((option) => ({
              value: String(option.value),
              label: t(option.labelKey),
            }))}
          />
        </View>
      </GenericCard>

      <GenericCard variant="flat">
        <View testID="weekly-goal-settings">
          <View className="px-4 pb-1 pt-4">
            <Text className="text-base font-semibold text-text-primary">
              {t('workoutSettings.weeklyGoal.title')}
            </Text>
          </View>
          {renderGoal()}
        </View>
      </GenericCard>

      <Text
        className="px-1 text-sm"
        style={{ color: theme.colors.text.secondary }}
        testID="count-both-note"
      >
        {t('workoutSettings.weeklyGoal.note')}
      </Text>
    </View>
  );
}
