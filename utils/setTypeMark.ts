import { contrastRatio, mixHex } from '@/theme.color';

import { DROP_SET_TYPE, FAILURE_SET_TYPE, WARMUP_SET_TYPE } from './workoutSetCompletion';

type SetTypeMarkTheme = {
  colors: {
    background: { primary: string; card: string; tint: string };
    status: { warning: string; info: string; error: string };
  };
};

const MIN_CONTRAST = 4.5;

function legibleHue(base: string, grounds: readonly string[]): string {
  const readable = (color: string) =>
    grounds.every((ground) => contrastRatio(color, ground) >= MIN_CONTRAST);
  if (readable(base)) {
    return base;
  }

  const binding = grounds.reduce((worst, ground) =>
    contrastRatio(base, ground) < contrastRatio(base, worst) ? ground : worst
  );
  const target =
    contrastRatio('#000000', binding) >= contrastRatio('#ffffff', binding) ? '#000000' : '#ffffff';
  for (let step = 1; step <= 20; step += 1) {
    const candidate = mixHex(base, target, step / 20);
    if (readable(candidate)) {
      return candidate;
    }
  }

  return target;
}

export function setTypeMarkColor(
  theme: SetTypeMarkTheme,
  setType: string | null | undefined,
  ground?: string
): string | null {
  let base: string | null = null;
  if (setType === WARMUP_SET_TYPE) {
    base = theme.colors.status.warning;
  } else if (setType === DROP_SET_TYPE) {
    base = theme.colors.status.info;
  } else if (setType === FAILURE_SET_TYPE) {
    base = theme.colors.status.error;
  }

  if (!base) {
    return null;
  }

  return legibleHue(
    base,
    ground
      ? [ground]
      : [
          theme.colors.background.primary,
          theme.colors.background.card,
          theme.colors.background.tint,
        ]
  );
}
