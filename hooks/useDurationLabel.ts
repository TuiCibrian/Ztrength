import { useTranslation } from 'react-i18next';

import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { durationParts } from '@/utils/durationParts';

const DURATION_KEYS = {
  seconds: 'trainingFlow.duration.seconds',
  minutes: 'trainingFlow.duration.minutes',
  minutesSeconds: 'trainingFlow.duration.minutesSeconds',
  hoursMinutes: 'trainingFlow.duration.hoursMinutes',
} as const;

export function useDurationLabel() {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();

  return (totalSeconds: number, options?: { coarse?: boolean }) => {
    const { shape, hours, minutes, seconds } = durationParts(totalSeconds, options);
    return t(DURATION_KEYS[shape], {
      hours: formatInteger(hours),
      minutes: formatInteger(minutes),
      seconds: formatInteger(seconds),
    });
  };
}
