export type DurationShape = 'seconds' | 'minutes' | 'minutesSeconds' | 'hoursMinutes';

export function durationParts(
  totalSeconds: number,
  { coarse = false }: { coarse?: boolean } = {}
): { shape: DurationShape; hours: number; minutes: number; seconds: number } {
  const total = Math.max(0, Math.round(totalSeconds));
  const seconds = total % 60;
  if (total < 60) {
    return { shape: 'seconds', hours: 0, minutes: 0, seconds };
  }

  if (total >= 3600) {
    const hours = Math.floor(total / 3600);
    return { shape: 'hoursMinutes', hours, minutes: Math.floor((total % 3600) / 60), seconds };
  }

  return {
    shape: coarse || seconds === 0 ? 'minutes' : 'minutesSeconds',
    hours: 0,
    minutes: Math.floor(total / 60),
    seconds,
  };
}
