import { AlarmClock, ChevronDown } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/theme/Button';
import { IconButton } from '@/components/theme/IconButton';
import type { Units } from '@/constants/settings';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useDurationLabel } from '@/hooks/useDurationLabel';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { formatDisplayVolumeKg } from '@/utils/formatDisplayWeight';
import { getWeightUnitI18nKey } from '@/utils/units';

function Stat({ label, value, testID }: { label: string; value: string; testID: string }) {
  return (
    <View className="min-w-0 flex-1">
      <Text className="text-xs font-semibold text-text-tertiary">{label}</Text>
      <Text className="text-base font-semibold tabular-nums text-text-primary" testID={testID}>
        {value}
      </Text>
    </View>
  );
}

export function InlineSessionHeader({
  title,
  elapsedSeconds,
  volumeKg,
  workingSets,
  units,
  timerOpen,
  showTimer,
  busy,
  paused = false,
  onDurationPress,
  onPause,
  onTimer,
  onFinish,
}: {
  title: string;
  elapsedSeconds: number;
  volumeKg: number;
  workingSets: number;
  units: Units;
  timerOpen: boolean;
  showTimer: boolean;
  busy: boolean;
  paused?: boolean;
  onDurationPress?: () => void;
  onPause: () => void;
  onTimer: () => void;
  onFinish: () => void;
}) {
  const { t } = useTranslation();
  const { locale, formatInteger } = useFormatAppNumber();
  const displayFont = useDisplayFont();
  const durationLabel = useDurationLabel();

  return (
    <View className="bg-bg-primary" testID="inline-session-header">
      <View className="flex-row items-center gap-1 border-b border-border-light py-2 pl-1 pr-4">
        <IconButton
          icon={ChevronDown}
          variant="ghost"
          size="lg"
          accessibilityLabel={t('trainingFlow.leaveWorkout')}
          onPress={onPause}
        />
        <Text
          className="min-w-0 flex-1 text-base font-semibold text-text-primary"
          numberOfLines={1}
          style={displayFont}
        >
          {title}
        </Text>
        {showTimer ? (
          <IconButton
            icon={AlarmClock}
            variant="ghost"
            size="lg"
            accessibilityLabel={t('trainingFlow.restReady')}
            accessibilityState={{ expanded: timerOpen }}
            onPress={onTimer}
            testID="session-timer-toggle"
          />
        ) : null}
        <Button
          label={t('trainingFlow.finishShort')}
          accessibilityLabel={t('trainingFlow.finish')}
          size="sm"
          disabled={busy}
          onPress={onFinish}
        />
      </View>
      <View className="flex-row gap-3 border-b border-border-light px-4 py-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(paused ? 'trainingFlow.paused' : 'trainingFlow.pauseTimer')}
          onPress={onDurationPress}
          className="min-w-0 flex-1 active:opacity-70"
          testID="session-duration-button"
        >
          <Stat
            label={t(paused ? 'trainingFlow.paused' : 'trainingFlow.stats.duration')}
            value={durationLabel(elapsedSeconds, { coarse: true })}
            testID="session-stat-duration"
          />
        </Pressable>
        <Stat
          label={t('trainingFlow.stats.volume')}
          value={`${formatDisplayVolumeKg(locale, units, volumeKg)} ${t(getWeightUnitI18nKey(units))}`}
          testID="session-stat-volume"
        />
        <Stat
          label={t('trainingFlow.stats.sets')}
          value={formatInteger(workingSets)}
          testID="session-stat-sets"
        />
      </View>
    </View>
  );
}
