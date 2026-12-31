import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function EditProfileSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="mt-6">
      <Text className="mb-1 text-sm font-semibold text-text-secondary">{title}</Text>
      {children}
    </View>
  );
}

type EditProfileRowProps = {
  label: string;
  value?: string;
  onPress: () => void;
  testID: string;
};

export function EditProfileRow({ label, value, onPress, testID }: EditProfileRowProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      className="flex-row items-center gap-3 border-b border-border-light py-4 active:opacity-70"
      onPress={onPress}
      testID={testID}
    >
      <Text className="min-w-0 flex-1 text-base font-semibold text-text-primary">{label}</Text>
      {value ? (
        <Text className="max-w-[55%] shrink text-right text-base tabular-nums text-text-secondary">
          {value}
        </Text>
      ) : null}
      <View className="shrink-0">
        <ChevronRight size={theme.iconSize.sm} color={theme.colors.text.tertiary} />
      </View>
    </Pressable>
  );
}
