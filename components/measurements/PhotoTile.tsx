import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type PhotoTileProps = {
  uri: string;
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  selected?: boolean;
  testID?: string;
};

export function PhotoTile({
  uri,
  label,
  accessibilityLabel,
  onPress,
  selected = false,
  testID,
}: PhotoTileProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      testID={testID}
      className="w-full overflow-hidden rounded-control active:opacity-70"
      style={{
        aspectRatio: 3 / 4,
        borderWidth: theme.borderWidth.medium,
        borderColor: selected ? theme.colors.text.primary : 'transparent',
      }}
    >
      <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      <View
        className="absolute inset-x-0 bottom-0 items-center py-1"
        style={{ backgroundColor: theme.colors.overlay.scrim60 }}
      >
        <Text
          className="text-xs font-semibold tabular-nums"
          numberOfLines={1}
          style={{ color: theme.colors.text.alwaysWhite }}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
