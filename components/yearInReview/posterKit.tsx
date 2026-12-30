import { createContext, type ReactNode, useContext, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { YEAR_STORY_ART } from '@/components/yearInReview/yearStoryArt';
import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
import { POSTER_GROUNDS, type PosterGround } from '@/constants/posterPalette';
import type { Units } from '@/constants/settings';
import { fitFontSize } from '@/utils/fitText';
import { getWeightUnitI18nKey } from '@/utils/units';
import type { YearStoryCard } from '@/utils/yearInReview/storyCards';
import { POSTER_FIGURE_GLYPH_RATIO, storyScale } from '@/utils/yearInReview/storyLayout';
import type { YearInReview } from '@/utils/yearInReview/types';

export const POSTER_PADDING = 24;
const HERO_SIZE = 132;

export type PosterSize = { width: number; height: number };

type PosterLayout = {
  ground: PosterGround;
  size: PosterSize;
  scale: number;
  innerWidth: number;
};

const PosterLayoutContext = createContext<PosterLayout | null>(null);

export function PosterScope({
  kind,
  size,
  children,
}: {
  kind: YearStoryCard['kind'];
  size: PosterSize;
  children: ReactNode;
}) {
  const { width, height } = size;
  const layout = useMemo((): PosterLayout => {
    const { ground } = YEAR_STORY_ART[kind];

    return {
      ground: POSTER_GROUNDS[ground],
      size: { width, height },
      scale: storyScale(height),
      innerWidth: width - POSTER_PADDING * 2,
    };
  }, [kind, width, height]);

  return <PosterLayoutContext.Provider value={layout}>{children}</PosterLayoutContext.Provider>;
}

export function usePoster(): PosterLayout {
  const layout = useContext(PosterLayoutContext);
  if (!layout) {
    throw new Error('A poster component was rendered outside a PosterScope.');
  }

  return layout;
}

export type PosterData = {
  review: YearInReview;
  units: Units;
  locale: string;
};

export type PosterCardProps<K extends YearStoryCard['kind']> = PosterData & {
  card: Extract<YearStoryCard, { kind: K }>;
};

export function useWeightUnitLabel(units: Units): string {
  const { t } = useTranslation();
  return t(getWeightUnitI18nKey(units));
}

export function Poster({ title, children }: { title: string; children: ReactNode }) {
  const { ground, scale } = usePoster();

  return (
    <View className="flex-1 overflow-hidden" style={{ backgroundColor: ground.background }}>
      <Animated.View entering={FadeIn.duration(260)} style={{ flex: 1, padding: POSTER_PADDING }}>
        <Text
          accessibilityRole="header"
          className="font-semibold"
          maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
          style={{ color: ground.ink, fontSize: 22 * scale }}
        >
          {title}
        </Text>
        {children}
      </Animated.View>
    </View>
  );
}

type HeroProps = {
  value: string;
  caption?: string;
  maxSize?: number;
};

export function Hero({ value, caption, maxSize = HERO_SIZE }: HeroProps) {
  const { ground, scale, innerWidth } = usePoster();
  const fontSize = fitFontSize(value, innerWidth, maxSize * scale, POSTER_FIGURE_GLYPH_RATIO);

  return (
    <View className="mt-2">
      <Text
        allowFontScaling={false}
        className="font-bold tabular-nums"
        numberOfLines={1}
        style={{ color: ground.ink, fontSize, lineHeight: fontSize * 1.12 }}
      >
        {value}
      </Text>
      {caption ? (
        <Text
          className="font-medium"
          maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
          style={{ color: ground.ink, fontSize: 24 * scale, lineHeight: 30 * scale }}
        >
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

export function SideStat({ value, label }: { value: string; label: string }) {
  const { ground, scale, innerWidth } = usePoster();
  const fontSize = fitFontSize(value, innerWidth, 56 * scale, POSTER_FIGURE_GLYPH_RATIO);

  return (
    <View>
      <Text
        allowFontScaling={false}
        className="font-bold tabular-nums"
        numberOfLines={1}
        style={{ color: ground.ink, fontSize, lineHeight: fontSize * 1.15 }}
      >
        {value}
      </Text>
      <Text
        className="font-medium"
        maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
        style={{ color: ground.ink, fontSize: 18 * scale, lineHeight: 23 * scale }}
      >
        {label}
      </Text>
    </View>
  );
}

export function PosterBottom({ children }: { children: ReactNode }) {
  return <View className="mt-auto gap-4">{children}</View>;
}

type BodyTextProps = {
  children: ReactNode;
  className?: string;
  fontSize?: number;
  semibold?: boolean;
  style?: ViewStyle;
};

export function BodyText({
  children,
  className = '',
  fontSize = 20,
  semibold = false,
  style,
}: BodyTextProps) {
  const { ground, scale } = usePoster();
  const weight = semibold ? 'font-semibold' : 'font-medium';

  return (
    <Text
      className={`${weight} ${className}`}
      maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
      style={{
        color: ground.ink,
        fontSize: fontSize * scale,
        lineHeight: Math.round(fontSize * 1.3) * scale,
        ...style,
      }}
    >
      {children}
    </Text>
  );
}
