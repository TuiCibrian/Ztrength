import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { PlatedList } from '@/components/skin/PlatedList';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import type { ToneName } from '@/utils/skin';

type PlatedBandCardProps = {
  tone: ToneName;
  plateTone?: ToneName;
  title: string;
  titleStruck?: boolean;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  children: ReactNode;
  trailingStaysBeside?: boolean;
  onPress?: () => void;
  onHeadingPress?: () => void;
  testID?: string;
};

export function PlatedBandCard({
  tone,
  plateTone,
  title,
  titleStruck = false,
  subtitle,
  leading,
  trailing,
  children,
  trailingStaysBeside = false,
  onPress,
  onHeadingPress,
  testID,
}: PlatedBandCardProps) {
  const displayFont = useDisplayFont();
  const { fill, ink, inkSoft } = usePlatedSkin().tones[tone];
  const press = usePressTravel();
  const heading = (
    <>
      <Text
        accessibilityRole="header"
        className="pr-1 text-base font-semibold"
        style={[
          { color: ink, textDecorationLine: titleStruck ? 'line-through' : 'none' },
          displayFont,
        ]}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text className="text-xs font-semibold" style={{ color: inkSoft }}>
          {subtitle}
        </Text>
      ) : null}
    </>
  );

  const card = (
    <PlatedList
      plateTone={plateTone}
      press={onPress || onHeadingPress ? press.progress : undefined}
      testID={testID}
      header={
        <View
          className={`flex-row items-center gap-2 px-3 py-3 ${trailingStaysBeside ? '' : 'flex-wrap'}`}
          style={{ backgroundColor: fill }}
        >
          {onHeadingPress ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={title}
              onPress={onHeadingPress}
              onPressIn={press.onPressIn}
              onPressOut={press.onPressOut}
              className="min-w-0 flex-1 flex-row items-center gap-2"
            >
              {leading}
              <View className="min-w-0 flex-1">{heading}</View>
            </Pressable>
          ) : (
            <>
              {leading}
              <View
                className={`min-w-0 grow ${trailingStaysBeside ? 'shrink basis-0' : 'basis-[150px]'}`}
              >
                {heading}
              </View>
            </>
          )}
          {trailing ? <View className="ml-auto shrink-0 flex-row gap-1">{trailing}</View> : null}
        </View>
      }
    >
      <View>{children}</View>
    </PlatedList>
  );

  return onPress ? (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
    >
      {card}
    </Pressable>
  ) : (
    card
  );
}
