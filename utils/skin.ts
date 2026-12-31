import { THEME_DEFINITIONS } from '@/theme.registry';
import {
  createBackgroundPalette,
  createPaletteTones,
  FLAT_SKIN,
  MEMPHIS_SKIN,
  MEMPHIS_SWATCHES,
  MEMPHIS_TONES,
  METAL_RELIEF,
  METAL_SKIN,
  PLATED_SKIN,
} from '@/theme.skin';

export type SkinId = Skin['id'];

export type SkinPaletteId = 'theme' | 'memphis' | 'metal';

export type PlateSize = 'sm' | 'md' | 'lg';

export type SkinTone = {
  fill: string;
  ink: string;
  inkSoft: string;
  outline: string;
  plate: string;
};

export type SkinBackground = {
  grainInk: string;
  grainInkOpacity: number;
  grainTint: string;
  grainTintOpacity: number;
  line: string;
  lineOpacity: number;
  outline: string;
  outlineOpacity: number;
  curve: string;
  curveOpacity: number;
  dots: string;
  dotsOpacity: number;
};

export type ToneName = keyof typeof MEMPHIS_TONES | 'dark';

export const MACRO_TONES = {
  protein: 'lilac',
  carbs: 'primary',
  fat: 'yellow',
} as const satisfies Record<string, ToneName>;

type SkinShape = {
  outline: { regular: number; strong: number };
  outlineColor: string;
  plateOffset: Record<PlateSize, number>;
  cut: { chamfer: number; slant: number; jitter: number };
  pressTravel: number;
  decorDensity: number;
  hasBackground: boolean;
  backgroundStrength: number;
  background: SkinBackground;
};

export type ReliefFaceName = 'primary' | 'raised' | 'card' | 'danger';

export type Relief = {
  edge: { regular: number; strong: number };
  faces: Record<
    ReliefFaceName,
    { stops: readonly [string, string, string, string]; edge: string; ink: string }
  >;
  well: { fill: string; shade: string; rim: string };
  selected: string;
  progress: readonly [string, string];
  quiet: { page: string; bar: string; mark: string };
  done: { row: string; soft: string; mark: string; ink: string };
};

export type MetalSkin = SkinShape & {
  id: 'metal';
  relief: Relief;
  displayFont: null;
  swatches: null;
  tones: null;
};

export type FlatSkin = SkinShape & {
  id: 'flat';
  relief: null;
  displayFont: null;
  swatches: null;
  tones: null;
};

export type PlatedSkin = SkinShape & {
  id: 'plated' | 'memphis';
  relief: null;
  displayFont: { family: string };
  swatches: typeof MEMPHIS_SWATCHES | null;
  tones: Record<ToneName, SkinTone>;
};

export type Skin = FlatSkin | MetalSkin | PlatedSkin;

const LIST_CARD_TONES: readonly ToneName[] = ['cyan', 'pink', 'orange', 'lilac'];

export function listCardTone(index: number): ToneName {
  return LIST_CARD_TONES[index % LIST_CARD_TONES.length];
}

const LIST_TILTS = [-3, 2, -2, 3, -1];

export function tiltFor(index: number): number {
  return LIST_TILTS[index % LIST_TILTS.length];
}

type SkinGround = {
  card: string;
  ink: string;
  inkSecondary: string;
};

type ThemePalette = (typeof THEME_DEFINITIONS)['kinetic-depth']['palette'];

export type SkinLook = {
  isPlated: boolean;
  hasBackground: boolean;
  backgroundStrength: number;
  skinPalette?: SkinPaletteId;
  mode?: 'dark' | 'light';
  palette?: ThemePalette;
};

export function resolveSkin(
  {
    isPlated: plated,
    hasBackground,
    backgroundStrength,
    skinPalette = 'memphis',
    mode = 'dark',
    palette,
  }: SkinLook,
  ground?: SkinGround
): Skin {
  const effectivePalette = palette ?? THEME_DEFINITIONS['kinetic-depth'].palette;
  const background = createBackgroundPalette(skinPalette, effectivePalette, mode);

  if (plated) {
    if (skinPalette !== 'memphis' && palette) {
      return {
        ...PLATED_SKIN,
        relief: null,
        hasBackground,
        backgroundStrength,
        background,
        outlineColor: mode === 'dark' ? palette.surfaceBase : palette.textPrimary,
        swatches: null,
        tones: createPaletteTones(palette, mode),
      };
    }

    const card = ground?.card ?? effectivePalette.surfaceCard;
    const ink = ground?.ink ?? effectivePalette.textPrimary;
    const inkSecondary = ground?.inkSecondary ?? effectivePalette.textSecondary;

    return {
      ...MEMPHIS_SKIN,
      relief: null,
      hasBackground,
      backgroundStrength,
      background,
      outlineColor: MEMPHIS_SWATCHES.black,
      swatches: MEMPHIS_SWATCHES,
      tones: {
        ...MEMPHIS_TONES,
        dark: {
          fill: card,
          ink,
          inkSoft: inkSecondary,
          outline: ink,
          plate: MEMPHIS_SWATCHES.purple,
        },
      },
    };
  }

  const unplated = {
    hasBackground,
    backgroundStrength,
    background,
    outlineColor: 'transparent',
    swatches: null,
    tones: null,
  };

  return skinPalette === 'metal'
    ? { ...METAL_SKIN, ...unplated, relief: METAL_RELIEF[mode] as unknown as Relief }
    : { ...FLAT_SKIN, ...unplated, relief: null };
}

export function raisesControls(skin: Skin): boolean {
  return isPlated(skin) || isRelief(skin);
}

export function isRelief(skin: Skin): skin is MetalSkin {
  return skin.relief !== null;
}

export function isPlated(skin: Skin): skin is PlatedSkin {
  return skin.plateOffset.md > 0;
}

export function plateOffsetFor(skin: Skin, size: PlateSize): number {
  return skin.plateOffset[size];
}
