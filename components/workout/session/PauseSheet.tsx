import { Play } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { Button } from '@/components/theme/Button';
import { useClock } from '@/hooks/useClock';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useDurationLabel } from '@/hooks/useDurationLabel';

import { useClockFormat } from './RestTimerBar';

export function PauseSheet({
  visible,
  stoppedSeconds,
  pausedAt,
  busy,
  onContinue,
  onClose,
}: {
  visible: boolean;
  stoppedSeconds: number;
  pausedAt: number | null;
  busy: boolean;
  onContinue: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const clock = useClockFormat();
  const durationLabel = useDurationLabel();
  const displayFont = useDisplayFont();
  const now = useClock(1000, visible && pausedAt != null);
  const pausedSeconds = pausedAt != null ? Math.max(0, Math.floor((now - pausedAt) / 1000)) : 0;

  return (
    <BottomPopUp
      visible={visible}
      onClose={onClose}
      title={t('trainingFlow.pauseSheet.title')}
      subtitle={t('trainingFlow.pauseSheet.body')}
    >
      <View className="items-center gap-2 pb-5 pt-1">
        <Text
          className="text-5xl font-bold tabular-nums text-text-primary"
          style={displayFont}
          testID="pause-sheet-elapsed"
        >
          {clock(stoppedSeconds)}
        </Text>
        <Text className="text-sm text-text-secondary" testID="pause-sheet-paused-for">
          {t('trainingFlow.pauseSheet.pausedFor', {
            duration: durationLabel(pausedSeconds, { coarse: true }),
          })}
        </Text>
      </View>
      <View className="pb-6">
        <Button
          label={t('trainingFlow.pauseSheet.continue')}
          icon={Play}
          width="full"
          size="lg"
          loading={busy}
          disabled={busy}
          onPress={onContinue}
          testID="pause-sheet-continue"
        />
      </View>
    </BottomPopUp>
  );
}
