import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { Button } from '@/components/theme/Button';
import { QuietButton } from '@/components/theme/QuietButton';
import { REST_SECONDS_STEP } from '@/constants/restTimer';
import { useDurationLabel } from '@/hooks/useDurationLabel';
import { clampRestSeconds } from '@/utils/restTimer';

export function RestDurationSheet({
  initialSeconds,
  onSave,
  onClose,
}: {
  initialSeconds: number;
  onSave: (seconds: number) => Promise<boolean>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const durationLabel = useDurationLabel();
  const [seconds, setSeconds] = useState(() => clampRestSeconds(initialSeconds));
  const [saving, setSaving] = useState(false);
  const step = (delta: number) => setSeconds((current) => clampRestSeconds(current + delta));
  const save = async () => {
    if (seconds === initialSeconds) {
      onClose();
      return;
    }

    setSaving(true);
    const saved = await onSave(seconds);
    setSaving(false);
    if (saved) {
      onClose();
    }
  };

  return (
    <BottomPopUp
      visible
      onClose={onClose}
      title={t('trainingFlow.restSheetTitle')}
      subtitle={t('trainingFlow.restSheetHint')}
    >
      <View className="gap-6 pb-6 pt-2">
        <View className="flex-row flex-wrap items-center justify-center gap-4">
          <QuietButton
            ground="bar"
            label={t('trainingFlow.minus15')}
            onPress={() => step(-REST_SECONDS_STEP)}
            testID="rest-duration-minus"
          />
          <Text
            className="min-w-36 text-center text-2xl font-bold tabular-nums text-text-primary"
            accessibilityLiveRegion="polite"
            testID="rest-duration-value"
          >
            {durationLabel(seconds)}
          </Text>
          <QuietButton
            ground="bar"
            label={t('trainingFlow.plus15')}
            onPress={() => step(REST_SECONDS_STEP)}
            testID="rest-duration-plus"
          />
        </View>
        <Button
          label={t('trainingFlow.done')}
          width="full"
          loading={saving}
          disabled={saving}
          onPress={() => void save()}
        />
      </View>
    </BottomPopUp>
  );
}
