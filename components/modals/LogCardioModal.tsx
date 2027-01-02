import type { TFunction } from 'i18next';
import { Check, Flame, Minus, Plus, Route, Search } from 'lucide-react-native';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { FilterTabs } from '@/components/FilterTabs';
import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { Chip } from '@/components/theme/Chip';
import { FormFooter } from '@/components/theme/FormFooter';
import { IconButton } from '@/components/theme/IconButton';
import { ListGroup } from '@/components/theme/ListGroup';
import { ListRow } from '@/components/theme/ListRow';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { StepperInlineInput } from '@/components/theme/StepperInlineInput';
import { StepperInput } from '@/components/theme/StepperInput';
import { TextInput } from '@/components/theme/TextInput';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { CARDIO_ACTIVITY_LABEL_KEYS } from '@/components/workout/restrictionLabelKeys';
import { useSnackbar } from '@/context/SnackbarContext';
import type CustomActivity from '@/database/models/CustomActivity';
import { ActivityUsageService } from '@/database/services/ActivityUsageService';
import { CardioLogService } from '@/database/services/CardioLogService';
import { CustomActivityService } from '@/database/services/CustomActivityService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import {
  ACTIVITY_DRAWING_OPTIONS,
  activityIcon,
  activityNameKey,
  type ActivityUsageEntry,
  matchesActivitySearch,
} from '@/utils/activityCatalogue';
import {
  ACTIVITY_DRAWINGS,
  type ActivityEffort,
  activityRules,
  estimateActivityKcal,
  isActivityDrawing,
} from '@/utils/activityEnergy';
import { combineLocalDateAndTime } from '@/utils/calendarDate';
import { buildCardioDraft } from '@/utils/cardioDraft';
import {
  type CardioActivity,
  type CardioCaloriesSource,
  estimateCardioKcal,
  isCardioActivity,
} from '@/utils/cardioEnergy';
import { formatDistance, formatPace } from '@/utils/cardioFormat';
import { handleError } from '@/utils/handleError';
import {
  displayDistanceToMeters,
  getDistanceUnitLabel,
  metersToDisplayDistance,
} from '@/utils/unitConversion';

import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';
import { FullScreenModal } from './FullScreenModal';
import { TimePickerInput } from './TimePickerInput';
import { TimePickerModal } from './TimePickerModal';

export type LogCardioInitial = {
  activity: CardioActivity;
  distanceM: number | null;
  durationS: number | null;
  endedAt: Date;
};

export type LogCardioEditLog = {
  workoutId: string;
  activity: string;
  workoutName: string;
  durationS: number;
  startedAt: number;
  distanceM: number | null;
  effort: ActivityEffort | null;
  caloriesBurned: number | null;
  caloriesSource?: CardioCaloriesSource | null;
  caloriesEstimateWeightKg?: number | null;
  treadmill: boolean;
};

type LogCardioModalProps = {
  visible: boolean;
  onClose: () => void;
  onLogged?: () => void;
  initial?: LogCardioInitial;
  editLog?: LogCardioEditLog;
};

type SelectedActivity = {
  drawing: string;
  name: string;
  isCustom: boolean;
  defaultEffort: ActivityEffort;
  customId?: string;
};

type Step = 'list' | 'log' | 'create';

type CatalogData = {
  custom: CustomActivity[];
  mostUsed: ActivityUsageEntry[];
};

const DEFAULT_DISTANCE = 0;
const DEFAULT_MINUTES = 0;
const DISTANCE_STEP = 0.5;
const MINUTE_STEP = 5;
const DURATION_STEP_MINUTES = 5;
const DEFAULT_SPORT_DURATION_MINUTES = 30;
const MAX_WATCH_CALORIES = 20000;
const EMPTY_CATALOG: CatalogData = { custom: [], mostUsed: [] };
const MAX_DURATION_S = activityRules.maxDurationHours * 60 * 60;

function withDatePart(current: Date, next: Date): Date {
  const result = new Date(current);
  result.setFullYear(next.getFullYear(), next.getMonth(), next.getDate());
  return result;
}

function withTimePart(current: Date, next: Date): Date {
  const result = new Date(current);
  result.setHours(next.getHours(), next.getMinutes(), 0, 0);
  return result;
}

function startTimeForDuration(durationMinutes: number): Date {
  return new Date(Date.now() - durationMinutes * 60_000);
}

function durationMinutesLabel(
  t: TFunction,
  formatInteger: (value: number) => string,
  minutes: number
): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours > 0 && mins > 0) {
    return t('cardio.durationHoursMinutes', {
      hours: formatInteger(hours),
      minutes: formatInteger(mins),
    });
  }

  if (hours > 0) {
    return t('cardio.durationHours', { hours: formatInteger(hours) });
  }

  return t('cardio.durationMinutes', { minutes: formatInteger(mins) });
}

export function LogCardioModal({
  visible,
  onClose,
  onLogged,
  initial,
  editLog,
}: LogCardioModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { units, connectHealthData, writeHealthWorkouts } = useSettings();
  const { locale, formatInteger } = useFormatAppNumber();
  const { formatEnergyWithUnit, toDisplay, fromDisplay, unitLabel } = useEnergyUnit();
  const { showSnackbar } = useSnackbar();

  const initialDurationS = editLog?.durationS ?? initial?.durationS ?? null;
  const initialEndedAt = editLog
    ? new Date(editLog.startedAt + Math.round(editLog.durationS * 1000))
    : (initial?.endedAt ?? new Date());
  const initialStartAt = editLog
    ? new Date(editLog.startedAt)
    : new Date(
        initialEndedAt.getTime() - (initialDurationS ?? DEFAULT_SPORT_DURATION_MINUTES * 60) * 1000
      );

  const [step, setStep] = useState<Step>(() => (initial || editLog ? 'log' : 'list'));
  const [selected, setSelected] = useState<SelectedActivity | null>(() => {
    if (editLog) {
      return {
        drawing: isActivityDrawing(editLog.activity) ? editLog.activity : 'run',
        name: editLog.workoutName,
        isCustom: Boolean(editLog.effort) && isCardioActivity(editLog.activity),
        defaultEffort: editLog.effort ?? 'normal',
      };
    }

    if (initial) {
      return {
        drawing: initial.activity,
        name: t(CARDIO_ACTIVITY_LABEL_KEYS[initial.activity]),
        isCustom: false,
        defaultEffort: 'normal',
      };
    }

    return null;
  });

  const [activity, setActivity] = useState<CardioActivity>(() => {
    if (initial) {
      return initial.activity;
    }

    if (selected && isCardioActivity(selected.drawing)) {
      return selected.drawing as CardioActivity;
    }

    return 'run';
  });
  const [treadmill, setTreadmill] = useState(() => editLog?.treadmill ?? false);
  const [exportToHealth, setExportToHealth] = useState<boolean | null>(null);
  const [distance, setDistance] = useState(() => {
    const distanceM = editLog ? editLog.distanceM : (initial?.distanceM ?? null);
    return distanceM === null ? DEFAULT_DISTANCE : metersToDisplayDistance(distanceM, units);
  });
  const [hours, setHours] = useState(() => {
    if (editLog) {
      return Math.floor(editLog.durationS / 3600);
    }

    if (initialDurationS !== null) {
      return Math.floor(initialDurationS / 3600);
    }

    return 0;
  });
  const [minutes, setMinutes] = useState(() => {
    if (editLog) {
      return Math.floor((editLog.durationS % 3600) / 60);
    }

    return initialDurationS === null ? DEFAULT_MINUTES : Math.floor((initialDurationS % 3600) / 60);
  });
  const [seconds, setSeconds] = useState(() => {
    if (editLog) {
      return editLog.durationS % 60;
    }

    return initialDurationS === null ? 0 : initialDurationS % 60;
  });
  const [watchCalories, setWatchCalories] = useState(() =>
    editLog?.caloriesBurned && editLog.caloriesBurned > 0 ? editLog.caloriesBurned : 0
  );
  const [watchCaloriesTouched, setWatchCaloriesTouched] = useState(false);
  const [endedDate, setEndedDate] = useState(initialEndedAt);
  const [endedTime, setEndedTime] = useState(initialEndedAt);
  const [showDatePicker, setShowDatePicker] = useSubModalVisibility(visible);
  const [showTimePicker, setShowTimePicker] = useSubModalVisibility(visible);

  const [sportDurationMinutes, setSportDurationMinutes] = useState(() =>
    editLog ? Math.max(1, Math.round(editLog.durationS / 60)) : DEFAULT_SPORT_DURATION_MINUTES
  );
  const [effort, setEffort] = useState<ActivityEffort>(
    () => editLog?.effort ?? selected?.defaultEffort ?? 'normal'
  );
  const [startedDate, setStartedDate] = useState(initialStartAt);
  const [startedTime, setStartedTime] = useState(initialStartAt);
  const [startTouched, setStartTouched] = useState(Boolean(editLog));
  const [sportDistance, setSportDistance] = useState(() => {
    const distanceM = editLog?.distanceM ?? null;
    return distanceM && distanceM > 0 ? metersToDisplayDistance(distanceM, units) : 0;
  });
  const [manualCaloriesKcal, setManualCaloriesKcal] = useState<number | null>(() =>
    editLog?.caloriesBurned && editLog.caloriesBurned > 0 ? editLog.caloriesBurned : null
  );
  const [manualCaloriesTouched, setManualCaloriesTouched] = useState(false);
  const [showStartDatePicker, setShowStartDatePicker] = useSubModalVisibility(visible);
  const [showStartTimePicker, setShowStartTimePicker] = useSubModalVisibility(visible);

  const [bodyMassKg, setBodyMassKg] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [createName, setCreateName] = useState('');
  const [createDrawing, setCreateDrawing] = useState<string>(
    () => ACTIVITY_DRAWING_OPTIONS.find((drawing) => !isCardioActivity(drawing)) ?? 'run'
  );
  const [createEffort, setCreateEffort] = useState<ActivityEffort>('normal');
  const [createError, setCreateError] = useState<string | null>(null);

  const catalog = useKeyedAsync<string, CatalogData>(
    visible && step === 'list' ? 'catalog' : null,
    async () => {
      const [custom, mostUsed] = await Promise.all([
        CustomActivityService.list(),
        ActivityUsageService.listMostUsed(4),
      ]);
      return { custom, mostUsed };
    },
    EMPTY_CATALOG,
    { scope: 'LogCardioModal.catalog' }
  );

  useEffect(() => {
    let cancelled = false;
    UserMetricService.getUserBodyWeightKgForVolume()
      .then((kg) => {
        if (!cancelled) {
          setBodyMassKg(kg);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedIsWalkRun =
    selected !== null && !selected.isCustom && isCardioActivity(selected.drawing);

  const draft = useMemo(
    () =>
      buildCardioDraft({
        distance,
        hours,
        minutes,
        seconds,
        units,
      }),
    [distance, hours, minutes, seconds, units]
  );
  const missingVoiceValues = Boolean(initial) && !draft.isValid;
  const pace = draft.isValid ? formatPace(locale, draft.distanceM, draft.durationS, units) : null;
  const estimatedCardioKcal = useMemo(
    () =>
      draft.isValid && selected && isCardioActivity(selected.drawing)
        ? estimateCardioKcal({
            activity: selected.drawing,
            distanceM: draft.distanceM,
            durationS: draft.durationS,
            bodyMassKg,
          })
        : 0,
    [bodyMassKg, draft, selected]
  );

  const sportDurationS = sportDurationMinutes * 60;
  const estimatedSportKcal = useMemo(() => {
    if (!selected) {
      return 0;
    }

    return estimateActivityKcal({
      sport: selected.drawing,
      effort,
      weightKg: bodyMassKg,
      durationS: sportDurationS,
    });
  }, [bodyMassKg, effort, selected, sportDurationS]);
  const shownCaloriesKcal = manualCaloriesKcal ?? estimatedSportKcal;
  const shownCaloriesDisplay = Math.round(toDisplay(shownCaloriesKcal));
  const sportDistanceM = sportDistance > 0 ? displayDistanceToMeters(sportDistance, units) : 0;

  const healthApp = t(
    Platform.OS === 'ios'
      ? 'settings.basicSettings.healthSync.appIos'
      : 'settings.basicSettings.healthSync.appAndroid'
  );
  const showHealthExport = connectHealthData && Platform.OS !== 'web';
  const exportToHealthValue = exportToHealth ?? writeHealthWorkouts;

  const chooseActivity = (next: SelectedActivity) => {
    setSelected(next);
    setError(null);
    setQuery('');
    const walkRun = isCardioActivity(next.drawing);
    if (walkRun && !next.isCustom) {
      setActivity(next.drawing as CardioActivity);
      setDistance(DEFAULT_DISTANCE);
      setHours(0);
      setMinutes(0);
      setSeconds(0);
      setWatchCalories(0);
      setWatchCaloriesTouched(false);
      setTreadmill(false);
      setExportToHealth(null);
      const now = new Date();
      setEndedDate(now);
      setEndedTime(now);
    } else {
      setSportDurationMinutes(DEFAULT_SPORT_DURATION_MINUTES);
      setEffort(next.defaultEffort);
      setSportDistance(0);
      setManualCaloriesKcal(null);
      setManualCaloriesTouched(false);
      setStartTouched(false);
      const nextStart = startTimeForDuration(DEFAULT_SPORT_DURATION_MINUTES);
      setStartedDate(nextStart);
      setStartedTime(nextStart);
    }

    setStep('log');
  };

  const handleBack = () => {
    if (isSaving) {
      return;
    }

    if (!initial && !editLog && step !== 'list') {
      setError(null);
      setCreateError(null);
      setStep('list');
      return;
    }

    onClose();
  };

  const handleSportDurationChange = (nextMinutes: number) => {
    const clamped = Math.max(
      1,
      Math.min(activityRules.maxDurationHours * 60, Math.round(nextMinutes))
    );
    setSportDurationMinutes(clamped);
    if (!startTouched) {
      const nextStart = startTimeForDuration(clamped);
      setStartedDate(nextStart);
      setStartedTime(nextStart);
    }
  };

  const handleStartDateSelect = (date: Date) => {
    setStartedDate((current) => withDatePart(current, date));
    setStartTouched(true);
    setShowStartDatePicker(false);
  };

  const handleStartTimeSelect = (time: Date) => {
    setStartedTime((current) => withTimePart(current, time));
    setStartTouched(true);
    setShowStartTimePicker(false);
  };

  const handleCreate = async () => {
    const name = createName.trim();
    if (!name) {
      setCreateError(t('cardio.nameRequired'));
      return;
    }

    setIsSaving(true);
    setCreateError(null);
    try {
      const created = await CustomActivityService.create({
        name,
        drawing: createDrawing,
        intensity: createEffort,
      });
      setCreateName('');
      setCreateError(null);
      chooseActivity({
        drawing: created.drawing,
        name: created.name,
        isCustom: true,
        defaultEffort: created.intensity,
        customId: created.id,
      });
    } catch (err) {
      handleError(err, 'LogCardioModal.handleCreate');
      setCreateError(t('cardio.createFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  const changeWatchCalories = (update: (value: number) => number) => {
    setWatchCalories(update);
    setWatchCaloriesTouched(true);
  };

  const changeManualCaloriesKcal = (value: number) => {
    setManualCaloriesKcal(value);
    setManualCaloriesTouched(true);
  };

  const suppliedWatchCalories = watchCalories > 0 ? watchCalories : undefined;
  const walkRunCaloriesOverride =
    editLog?.caloriesSource === 'app_estimate' && !watchCaloriesTouched
      ? undefined
      : suppliedWatchCalories;
  const sportCaloriesOverride =
    editLog?.caloriesSource === 'app_estimate' && !manualCaloriesTouched
      ? undefined
      : (manualCaloriesKcal ?? undefined);

  const handleSave = async () => {
    if (!selected) {
      return;
    }

    if (selectedIsWalkRun) {
      if (!draft.isValid) {
        setError(t('cardio.needsDistanceAndTime'));
        return;
      }

      const endedAt = combineLocalDateAndTime(endedDate, endedTime).getTime();
      if (endedAt > Date.now()) {
        setError(t('cardio.futureError'));
        return;
      }

      setIsSaving(true);
      setError(null);
      try {
        if (editLog) {
          await CardioLogService.updateCardioSession(editLog.workoutId, {
            durationS: draft.durationS,
            startedAt: endedAt - draft.durationS * 1000,
            distanceM: draft.distanceM,
            caloriesOverride: walkRunCaloriesOverride,
            effort: null,
            treadmill,
          });
        } else {
          await CardioLogService.logCardioSession({
            activity: selected.drawing as CardioActivity,
            distanceM: draft.distanceM,
            durationS: draft.durationS,
            endedAt,
            workoutName: selected.name,
            treadmill,
            caloriesOverride: walkRunCaloriesOverride,
            exportToHealth: showHealthExport ? exportToHealthValue : undefined,
          });
        }

        showSnackbar('success', t('cardio.saved', { name: selected.name }));
        onLogged?.();
        onClose();
      } catch (err) {
        handleError(err, 'LogCardioModal.handleSave');
        setError(t('cardio.failed'));
      } finally {
        setIsSaving(false);
      }

      return;
    }

    const startedAt = combineLocalDateAndTime(startedDate, startedTime).getTime();
    const durationS = sportDurationMinutes * 60;
    if (!Number.isFinite(startedAt) || durationS <= 0 || durationS > MAX_DURATION_S) {
      setError(t('cardio.failed'));
      return;
    }

    if (startedAt + durationS * 1000 > Date.now()) {
      setError(t('cardio.futureErrorStart'));
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      if (editLog) {
        await CardioLogService.updateCardioSession(editLog.workoutId, {
          durationS,
          startedAt,
          distanceM: sportDistanceM > 0 ? sportDistanceM : null,
          caloriesOverride: sportCaloriesOverride,
          effort,
        });
      } else {
        await CardioLogService.logCardioSession({
          activity: selected.drawing,
          distanceM: sportDistanceM > 0 ? sportDistanceM : undefined,
          durationS,
          startedAt,
          workoutName: selected.name,
          effort,
          caloriesOverride: sportCaloriesOverride,
        });
      }

      showSnackbar('success', t('cardio.saved', { name: selected.name }));
      onLogged?.();
      onClose();
    } catch (err) {
      handleError(err, 'LogCardioModal.handleSave');
      setError(t('cardio.failed'));
    } finally {
      setIsSaving(false);
    }
  };

  const builtIns = useMemo(
    () =>
      ACTIVITY_DRAWINGS.map((drawing) => ({
        drawing,
        name: t(activityNameKey(drawing)),
        isCustom: false,
        defaultEffort: 'normal' as ActivityEffort,
        key: `sport-${drawing}`,
      })),
    [t]
  );

  const customItems = useMemo(
    () =>
      catalog.value.custom
        .filter((row) => isActivityDrawing(row.drawing))
        .map((row) => ({
          drawing: row.drawing,
          name: row.name,
          isCustom: true,
          defaultEffort: row.intensity,
          customId: row.id,
          key: `custom-${row.id}`,
        })),
    [catalog.value.custom]
  );

  const filteredBuiltIns = useMemo(
    () => builtIns.filter((item) => matchesActivitySearch(item.name, query)),
    [builtIns, query]
  );
  const filteredCustom = useMemo(
    () => customItems.filter((item) => matchesActivitySearch(item.name, query)),
    [customItems, query]
  );
  const hasQuery = query.trim().length > 0;

  const lastUsedText = (entry: ActivityUsageEntry): string => {
    if (entry.lastDistanceM && entry.lastDistanceM > 0) {
      return formatDistance(locale, entry.lastDistanceM, units);
    }

    const mins = Math.max(0, Math.round(entry.lastDurationS / 60));
    return t('cardio.durationMinutes', { minutes: formatInteger(mins) });
  };

  const activityRow = (
    item: {
      drawing: string;
      name: string;
      isCustom: boolean;
      defaultEffort: ActivityEffort;
      customId?: string;
      key: string;
    },
    subtitle?: string
  ) => {
    const Icon = activityIcon(item.drawing);
    return (
      <ListRow
        key={item.key}
        variant="grouped"
        title={item.name}
        subtitle={subtitle}
        testID={`activity-row-${item.key}`}
        accessibilityLabel={item.name}
        leading={
          <View
            className="h-10 w-10 items-center justify-center rounded-full"
            style={{ backgroundColor: theme.colors.accent.primary10 }}
          >
            <Icon size={theme.iconSize.md} color={theme.colors.accent.primary} />
          </View>
        }
        trailing={
          <View
            className="h-7 w-7 items-center justify-center rounded-full"
            style={{ backgroundColor: theme.colors.background.ink5 }}
          >
            <Plus size={theme.iconSize.sm} color={theme.colors.text.secondary} />
          </View>
        }
        onPress={() =>
          chooseActivity({
            drawing: item.drawing,
            name: item.name,
            isCustom: item.isCustom,
            defaultEffort: item.defaultEffort,
            customId: item.customId,
          })
        }
      />
    );
  };

  const walkRunLogBody = (
    <View className="gap-6 px-4 pb-4 pt-6">
      {missingVoiceValues ? (
        <Text className="text-sm text-text-secondary">{t('cardio.needsDistanceAndTime')}</Text>
      ) : null}
      <View>
        <Text className="mb-3 text-xs font-semibold" style={{ color: theme.colors.text.secondary }}>
          {t('cardio.activity')}
        </Text>
        <FilterTabs
          tabs={[
            { id: 'walk', label: t('cardio.walk') },
            { id: 'run', label: t('cardio.run') },
          ]}
          activeTab={activity}
          onTabChange={(id) => {
            const next = id as CardioActivity;
            setActivity(next);
            if (selected) {
              setSelected({ ...selected, drawing: next, name: t(activityNameKey(next)) });
            }
          }}
          showContainer={false}
          scrollViewContentContainerStyle={{ paddingHorizontal: theme.spacing.padding.zero }}
        />
      </View>

      <ToggleInput
        items={[
          {
            key: 'treadmill',
            label: t('cardio.treadmill'),
            value: treadmill,
            onValueChange: setTreadmill,
          },
          ...(showHealthExport
            ? [
                {
                  key: 'exportToHealth',
                  label: t('cardio.exportToHealth', { app: healthApp }),
                  subtitle: t('cardio.exportToHealthSubtitle', { app: healthApp }),
                  value: exportToHealthValue,
                  onValueChange: setExportToHealth,
                },
              ]
            : []),
        ]}
      />

      <StepperInput
        label={t('cardio.distanceInput', { unit: getDistanceUnitLabel(units) })}
        value={distance}
        unit={getDistanceUnitLabel(units)}
        step={DISTANCE_STEP}
        maxFractionDigits={2}
        onChangeValue={(value) => setDistance(Math.max(0, value))}
        onIncrement={() => setDistance((value) => Math.round((value + DISTANCE_STEP) * 100) / 100)}
        onDecrement={() =>
          setDistance((value) => Math.max(0, Math.round((value - DISTANCE_STEP) * 100) / 100))
        }
      />

      <View className="gap-4">
        <Text className="text-xs font-semibold" style={{ color: theme.colors.text.secondary }}>
          {t('cardio.duration')}
        </Text>
        <StepperInput
          label={t('cardio.hours')}
          value={hours}
          maxFractionDigits={0}
          onChangeValue={(value) => setHours(Math.max(0, Math.round(value)))}
          onIncrement={() => setHours((value) => value + 1)}
          onDecrement={() => setHours((value) => Math.max(0, value - 1))}
        />
        <StepperInput
          label={t('cardio.minutes')}
          value={minutes}
          maxFractionDigits={0}
          step={MINUTE_STEP}
          onChangeValue={(value) => setMinutes(Math.max(0, Math.round(value)))}
          onIncrement={() => setMinutes((value) => value + MINUTE_STEP)}
          onDecrement={() => setMinutes((value) => Math.max(0, value - MINUTE_STEP))}
        />
        <StepperInput
          label={t('cardio.seconds')}
          value={seconds}
          maxFractionDigits={0}
          onChangeValue={(value) => setSeconds(Math.max(0, Math.round(value)))}
          onIncrement={() => setSeconds((value) => value + 1)}
          onDecrement={() => setSeconds((value) => Math.max(0, value - 1))}
        />
      </View>

      <View className="gap-3">
        <DatePickerInput
          selectedDate={endedDate}
          onPress={() => setShowDatePicker(true)}
          label={t('cardio.ended')}
          variant="default"
        />
        <TimePickerInput
          selectedTime={endedTime}
          onPress={() => setShowTimePicker(true)}
          hideLabel
          variant="default"
        />
      </View>

      <SkinBox
        className="gap-2 rounded-card p-4"
        style={{ backgroundColor: theme.colors.background.ink5 }}
        testID="cardio-preview"
      >
        <View className="flex-row justify-between">
          <Text style={{ color: theme.colors.text.secondary }}>{t('cardio.pace')}</Text>
          <Text className="font-bold" style={{ color: theme.colors.text.primary }}>
            {pace ?? t('cardio.noPace')}
          </Text>
        </View>
        <View className="flex-row justify-between">
          <Text style={{ color: theme.colors.text.secondary }}>{t('cardio.estimate')}</Text>
          <Text className="font-bold" style={{ color: theme.colors.text.primary }}>
            {estimatedCardioKcal > 0
              ? t('cardio.estimateValue', { kcal: formatEnergyWithUnit(estimatedCardioKcal) })
              : t('cardio.noPace')}
          </Text>
        </View>
        <Text className="text-xs" style={{ color: theme.colors.text.tertiary }}>
          {bodyMassKg > 0 ? t('cardio.estimateHint') : t('cardio.estimateNoWeight')}
        </Text>
      </SkinBox>

      <View className="gap-1">
        <StepperInput
          label={t('cardio.watchCalories')}
          value={Math.round(toDisplay(watchCalories))}
          maxFractionDigits={0}
          step={10}
          onChangeValue={(value) =>
            changeWatchCalories(() =>
              Math.min(MAX_WATCH_CALORIES, Math.max(0, Math.round(fromDisplay(value))))
            )
          }
          onIncrement={() =>
            changeWatchCalories((value) =>
              Math.min(
                MAX_WATCH_CALORIES,
                Math.max(0, Math.round(fromDisplay(Math.round(toDisplay(value)) + 10)))
              )
            )
          }
          onDecrement={() =>
            changeWatchCalories((value) =>
              Math.max(0, Math.round(fromDisplay(Math.round(toDisplay(value)) - 10)))
            )
          }
        />
        <Text className="text-xs" style={{ color: theme.colors.text.tertiary }}>
          {t('cardio.watchHint')}
        </Text>
      </View>

      {error ? (
        <Text className="text-sm" style={{ color: theme.colors.status.error }}>
          {error}
        </Text>
      ) : null}
    </View>
  );

  const sportLogBody = (
    <View className="gap-4 px-4 pb-4 pt-6">
      <GenericCard variant="flat">
        <View className="gap-4 p-4">
          <Text className="text-sm font-semibold text-text-primary">{t('cardio.duration')}</Text>
          <View className="flex-row items-center justify-between gap-3">
            <IconButton
              icon={Minus}
              variant="filled"
              size="md"
              accessibilityLabel={t('common.decreaseValue')}
              onPress={() =>
                handleSportDurationChange(sportDurationMinutes - DURATION_STEP_MINUTES)
              }
              testID="activity-duration-decrease"
            />
            <Text
              className="min-w-0 flex-1 text-center text-3xl font-bold tabular-nums text-text-primary"
              testID="activity-duration"
            >
              {durationMinutesLabel(t, (value) => formatInteger(value), sportDurationMinutes)}
            </Text>
            <IconButton
              icon={Plus}
              variant="filled"
              size="md"
              accessibilityLabel={t('common.increaseValue')}
              onPress={() =>
                handleSportDurationChange(sportDurationMinutes + DURATION_STEP_MINUTES)
              }
              testID="activity-duration-increase"
            />
          </View>
        </View>
      </GenericCard>

      <GenericCard variant="flat">
        <View className="gap-3 p-4">
          <Text className="text-sm font-semibold text-text-primary">{t('cardio.effort')}</Text>
          <SegmentedControl
            options={[
              { value: 'easy', label: t('workout.activity.effort.easy') },
              { value: 'normal', label: t('workout.activity.effort.normal') },
              { value: 'hard', label: t('workout.activity.effort.hard') },
            ]}
            value={effort}
            onValueChange={(value) => setEffort(value as ActivityEffort)}
            variant="pill"
            fullWidth
          />
        </View>
      </GenericCard>

      <GenericCard variant="flat">
        <View className="gap-4 p-4">
          <View>
            <Text className="mb-2 text-xs font-semibold text-text-secondary">
              {t('cardio.started')}
            </Text>
            <View className="flex-row flex-wrap items-stretch gap-3">
              <DatePickerInput
                className="grow basis-[120px]"
                selectedDate={startedDate}
                onPress={() => setShowStartDatePicker(true)}
                hideLabel
                variant="compact"
              />
              <TimePickerInput
                className="min-w-0 grow basis-[120px]"
                selectedTime={startedTime}
                onPress={() => setShowStartTimePicker(true)}
                hideLabel
                variant="compact"
              />
            </View>
          </View>

          <StepperInlineInput
            label={t('cardio.estimatedCalories')}
            subtitle={t('cardio.estimatedCaloriesHint')}
            icon={Flame}
            value={shownCaloriesDisplay}
            unit={unitLabel}
            step={10}
            maxFractionDigits={0}
            onChangeValue={(value) => changeManualCaloriesKcal(fromDisplay(Math.max(0, value)))}
            onIncrement={() =>
              changeManualCaloriesKcal(fromDisplay(Math.max(0, shownCaloriesDisplay + 10)))
            }
            onDecrement={() =>
              changeManualCaloriesKcal(fromDisplay(Math.max(0, shownCaloriesDisplay - 10)))
            }
          />
          {bodyMassKg <= 0 ? (
            <Text className="text-xs text-text-tertiary">{t('cardio.estimateNoWeight')}</Text>
          ) : null}

          <StepperInlineInput
            label={t('cardio.distanceOptional')}
            icon={Route}
            value={sportDistance}
            unit={getDistanceUnitLabel(units)}
            step={DISTANCE_STEP}
            maxFractionDigits={2}
            onChangeValue={(value) => setSportDistance(Math.max(0, value))}
            onIncrement={() =>
              setSportDistance((value) => Math.round((value + DISTANCE_STEP) * 100) / 100)
            }
            onDecrement={() =>
              setSportDistance((value) =>
                Math.max(0, Math.round((value - DISTANCE_STEP) * 100) / 100)
              )
            }
          />
        </View>
      </GenericCard>

      <Text className="text-xs text-text-tertiary">{t('cardio.activityFootnote')}</Text>

      {error ? (
        <Text className="text-sm" style={{ color: theme.colors.status.error }}>
          {error}
        </Text>
      ) : null}
    </View>
  );

  const listBody = (
    <View className="gap-4 px-4 pb-4 pt-6">
      <TextInput
        label=""
        placeholder={t('cardio.searchPlaceholder')}
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
        icon={<Search size={theme.iconSize.lg} color={theme.colors.text.tertiary} />}
      />

      {catalog.isLoading ? (
        <Text className="text-center text-sm text-text-secondary">{t('common.loading')}</Text>
      ) : null}

      {!catalog.isLoading && catalog.failed ? (
        <View className="gap-2">
          <Text className="text-sm" style={{ color: theme.colors.status.error }}>
            {t('cardio.loadError')}
          </Text>
          <Button
            label={t('common.tryAgain')}
            variant="secondary"
            size="sm"
            width="auto"
            onPress={() => void catalog.reload()}
            testID="activity-catalog-retry"
          />
        </View>
      ) : null}

      {!catalog.isLoading && !hasQuery && catalog.value.mostUsed.length > 0 ? (
        <ListGroup title={t('cardio.mostUsed')} testID="activity-most-used">
          {catalog.value.mostUsed.map((entry) => {
            const matchingCustom = customItems.find(
              (item) => item.drawing === entry.activity && item.name === entry.name
            );
            return activityRow(
              {
                key: `used-${entry.key}`,
                drawing: entry.activity,
                name: entry.name,
                isCustom: Boolean(matchingCustom),
                defaultEffort: entry.effort,
                customId: matchingCustom?.customId,
              },
              t('cardio.lastTime', { value: lastUsedText(entry) })
            );
          })}
        </ListGroup>
      ) : null}

      {!catalog.isLoading && filteredBuiltIns.length + filteredCustom.length === 0 && hasQuery ? (
        <Text className="py-4 text-center text-sm text-text-secondary" testID="activity-empty">
          {t('cardio.noResults')}
        </Text>
      ) : null}

      {!catalog.isLoading && (filteredBuiltIns.length > 0 || filteredCustom.length > 0) ? (
        <ListGroup title={hasQuery ? t('cardio.results') : t('cardio.all')} testID="activity-all">
          {filteredBuiltIns.map((item) => activityRow(item))}
          {filteredCustom.map((item) => activityRow(item))}
        </ListGroup>
      ) : null}

      {!hasQuery ? (
        <Button
          label={t('cardio.createOwn')}
          icon={Plus}
          variant="outline"
          size="md"
          width="full"
          onPress={() => {
            setError(null);
            setCreateError(null);
            setCreateName('');
            setCreateDrawing(
              ACTIVITY_DRAWING_OPTIONS.find((drawing) => !isCardioActivity(drawing)) ?? 'run'
            );
            setCreateEffort('normal');
            setStep('create');
          }}
          testID="activity-create-own"
        />
      ) : null}
    </View>
  );

  const createBody = (
    <View className="gap-5 px-4 pb-4 pt-6">
      <TextInput
        label={t('workout.activity.manageData.nameLabel')}
        placeholder={t('common.name')}
        value={createName}
        onChangeText={(text) => {
          setCreateName(text);
          setCreateError(null);
        }}
        maxLength={activityRules.custom.nameMaxLength}
        required
      />
      <View className="gap-2">
        <Text className="text-xs font-semibold text-text-secondary">
          {t('workout.activity.manageData.drawingLabel')}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {ACTIVITY_DRAWING_OPTIONS.map((drawing) => (
            <Chip
              key={drawing}
              icon={activityIcon(drawing)}
              label={t(activityNameKey(drawing))}
              selected={createDrawing === drawing}
              onPress={() => setCreateDrawing(drawing)}
            />
          ))}
        </View>
      </View>
      <View className="gap-2">
        <Text className="text-xs font-semibold text-text-secondary">
          {t('workout.activity.manageData.intensityLabel')}
        </Text>
        <SegmentedControl
          options={[
            { value: 'easy', label: t('workout.activity.effort.easy') },
            { value: 'normal', label: t('workout.activity.effort.normal') },
            { value: 'hard', label: t('workout.activity.effort.hard') },
          ]}
          value={createEffort}
          onValueChange={(value) => setCreateEffort(value as ActivityEffort)}
          variant="pill"
          fullWidth
        />
      </View>
      {createError ? (
        <Text className="text-sm" style={{ color: theme.colors.status.error }}>
          {createError}
        </Text>
      ) : null}
    </View>
  );

  let title: string;
  if (step === 'list') {
    title = t('cardio.addTitle');
  } else if (step === 'create') {
    title = t('workout.activity.manageData.createActivity');
  } else if (initial && !editLog) {
    title = t('cardio.title');
  } else {
    title = selected?.name ?? t('cardio.addTitle');
  }

  let footer: ReactNode = null;
  if (step === 'log') {
    if (selectedIsWalkRun) {
      footer = (
        <Button
          label={t('cardio.save')}
          variant="gradientCta"
          size="md"
          width="full"
          icon={Check}
          onPress={handleSave}
          loading={isSaving}
          disabled={isSaving || !draft.isValid}
          testID="cardio-save"
        />
      );
    } else {
      footer = (
        <FormFooter
          label={t('cardio.save')}
          onPress={handleSave}
          loading={isSaving}
          disabled={isSaving}
          testID="cardio-save"
        />
      );
    }
  } else if (step === 'create') {
    footer = (
      <FormFooter
        label={t('common.save')}
        onPress={handleCreate}
        loading={isSaving}
        disabled={isSaving}
        testID="cardio-create-save"
      />
    );
  }

  let body: ReactNode = null;
  if (step === 'list') {
    body = listBody;
  } else if (step === 'log') {
    body = selectedIsWalkRun ? walkRunLogBody : sportLogBody;
  } else {
    body = createBody;
  }

  return (
    <FullScreenModal
      visible={visible}
      onClose={handleBack}
      title={title}
      subtitle={initial && !editLog ? t('cardio.subtitle') : undefined}
      footer={footer}
      scrollable
      closable={!isSaving}
    >
      {body}

      <DatePickerModal
        visible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        selectedDate={endedDate}
        onDateSelect={(date) => {
          setEndedDate(date);
          setShowDatePicker(false);
        }}
      />
      <TimePickerModal
        visible={showTimePicker}
        onClose={() => setShowTimePicker(false)}
        selectedTime={endedTime}
        title={t('cardio.ended')}
        onTimeSelect={(time) => {
          setEndedTime(time);
          setShowTimePicker(false);
        }}
      />
      <DatePickerModal
        visible={showStartDatePicker}
        onClose={() => setShowStartDatePicker(false)}
        selectedDate={startedDate}
        onDateSelect={handleStartDateSelect}
      />
      <TimePickerModal
        visible={showStartTimePicker}
        onClose={() => setShowStartTimePicker(false)}
        selectedTime={startedTime}
        title={t('cardio.started')}
        onTimeSelect={handleStartTimeSelect}
      />
    </FullScreenModal>
  );
}
