import { LucideIcon } from 'lucide-react-native';
import { Pressable, Text } from 'react-native';

import {
  reliefInk,
  ReliefPressable,
  type ReliefSurfaceName,
} from '@/components/skin/ReliefSurface';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { Sticker } from '@/components/skin/Sticker';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import { insetWidth, layoutActionLabel } from '@/utils/fitText';
import { isPlated, isRelief, type ToneName } from '@/utils/skin';

export type ActionButtonTone = 'accent' | 'muted';

const TILE_GAP = 12;
const LABEL_MAX_SIZE = 16;
const LABEL_COMFORTABLE_SIZE = 13;
const LABEL_MIN_SIZE = 10;

type ToneStyle = {
  bgColor: string;
  iconColor: string;
  textColor: string;
};

type ActionButtonProps = {
  tone: ActionButtonTone;
  label: string;
  icon: LucideIcon;
  onPress?: () => void;
  skinTone?: ToneName;
};

export function ActionButton(props: ActionButtonProps) {
  const { skin } = useTheme();

  if (isRelief(skin)) {
    return <ReliefActionButton {...props} />;
  }

  return isPlated(skin) ? <SkinActionButton {...props} /> : <FlatActionButton {...props} />;
}

function SkinActionButton({ label, icon: Icon, onPress, skinTone = 'primary' }: ActionButtonProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const press = usePressTravel();
  const { width, fontScale, onLayout } = useMeasuredWidth();
  const tilePadding = theme.spacing.padding.md;
  const stickerSize = theme.size['8'];
  const faceWidth = width === null ? null : width - theme.skin.plateOffset.sm;
  const contentWidth = insetWidth(faceWidth, tilePadding + theme.skin.outline.regular);
  const { showIcon, fontSize } = layoutActionLabel(label, contentWidth, {
    iconWidth: stickerSize + theme.skin.plateOffset.sm,
    gap: TILE_GAP,
    comfortableSize: LABEL_COMFORTABLE_SIZE,
    maxSize: LABEL_MAX_SIZE,
    minSize: LABEL_MIN_SIZE,
    fontScale,
  });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label.replace(/\n/g, ' ')}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onLayout={onLayout}
      style={{ width: '100%' }}
    >
      <SkinSurface
        tone={skinTone}
        plate="sm"
        outline="regular"
        tier="rect"
        press={press.progress}
        radius={theme.borderRadius.control}
        faceStyle={{
          minHeight: theme.size['16'],
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: tilePadding,
          paddingVertical: 12,
          gap: TILE_GAP,
        }}
      >
        {showIcon ? (
          <Sticker tone={skinTone} size={stickerSize}>
            {(ink) => (
              <Icon size={theme.iconSize.lg} color={ink} strokeWidth={theme.strokeWidth.medium} />
            )}
          </Sticker>
        ) : null}
        <Text
          className={`min-w-0 flex-1 font-semibold leading-tight ${showIcon ? '' : 'text-center'}`}
          style={{ fontSize, color: skin.tones[skinTone].ink }}
        >
          {label}
        </Text>
      </SkinSurface>
    </Pressable>
  );
}

const RELIEF_TONES: Record<ActionButtonTone, ReliefSurfaceName> = {
  accent: 'primary',
  muted: 'raised',
};

function ReliefActionButton({ tone, label, icon: Icon, onPress }: ActionButtonProps) {
  const theme = useTheme();
  const { skin } = theme;
  const tilePadding = theme.spacing.padding.base;
  const { width, fontScale, onLayout } = useMeasuredWidth();
  const { showIcon, fontSize } = layoutActionLabel(label, insetWidth(width, tilePadding), {
    iconWidth: theme.iconSize.lg,
    gap: TILE_GAP,
    comfortableSize: LABEL_COMFORTABLE_SIZE,
    maxSize: LABEL_MAX_SIZE,
    minSize: LABEL_MIN_SIZE,
    fontScale,
  });

  if (!isRelief(skin)) {
    return null;
  }

  const surface = RELIEF_TONES[tone];
  const ink = reliefInk(skin.relief, surface);

  return (
    <ReliefPressable
      surface={surface}
      accessibilityRole="button"
      accessibilityLabel={label.replace(/\n/g, ' ')}
      onPress={onPress}
      onLayout={onLayout}
      className="w-full flex-row items-center"
      style={{
        minHeight: theme.size['16'],
        paddingHorizontal: tilePadding,
        paddingVertical: theme.spacing.padding.md,
        gap: TILE_GAP,
      }}
    >
      {showIcon ? (
        <Icon size={theme.iconSize.lg} color={ink} strokeWidth={theme.strokeWidth.medium} />
      ) : null}
      <Text
        className={`min-w-0 flex-1 font-semibold leading-tight ${showIcon ? '' : 'text-center'}`}
        style={{ fontSize, color: ink }}
      >
        {label}
      </Text>
    </ReliefPressable>
  );
}

function FlatActionButton({ tone, label, icon: Icon, onPress }: ActionButtonProps) {
  const theme = useTheme();
  const tilePadding = theme.spacing.padding.base;
  const { width: tileWidth, fontScale, onLayout } = useMeasuredWidth();
  const { showIcon, fontSize } = layoutActionLabel(label, insetWidth(tileWidth, tilePadding), {
    iconWidth: theme.iconSize.lg,
    gap: TILE_GAP,
    comfortableSize: LABEL_COMFORTABLE_SIZE,
    maxSize: LABEL_MAX_SIZE,
    minSize: LABEL_MIN_SIZE,
    fontScale,
  });

  const toneConfig: Record<ActionButtonTone, ToneStyle> = {
    accent: {
      bgColor: theme.colors.accent.primary,
      iconColor: theme.colors.text.onAccent,
      textColor: 'text-text-on-accent',
    },
    muted: {
      bgColor: theme.colors.background.tint,
      iconColor: theme.colors.text.primary,
      textColor: 'text-text-primary',
    },
  };

  const config = toneConfig[tone];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label.replace(/\n/g, ' ')}
      className="w-full flex-row items-center rounded-control py-3 active:opacity-80"
      style={{
        minHeight: theme.size['16'],
        backgroundColor: config.bgColor,
        paddingHorizontal: tilePadding,
        gap: TILE_GAP,
      }}
      onPress={onPress}
      onLayout={onLayout}
    >
      {showIcon ? (
        <Icon
          size={theme.iconSize.lg}
          color={config.iconColor}
          strokeWidth={theme.strokeWidth.medium}
        />
      ) : null}
      <Text
        className={`min-w-0 flex-1 font-semibold leading-tight ${config.textColor} ${showIcon ? '' : 'text-center'}`}
        style={{ fontSize }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
