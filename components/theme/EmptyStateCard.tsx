import { LucideIcon } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { useTheme } from '@/hooks/useTheme';

import { Button } from './Button';

type EmptyStateCardProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  buttonLabel: string;
  onButtonPress: () => void;
  buttonVariant?: 'gradientCta' | 'secondary';
  bare?: boolean;
};

export function EmptyStateCard({
  icon: Icon,
  title,
  description,
  buttonLabel,
  onButtonPress,
  buttonVariant = 'secondary',
  bare = false,
}: EmptyStateCardProps) {
  const theme = useTheme();
  const content = (
    <View className={`flex-col items-center gap-4 ${bare ? 'py-8' : 'p-6'}`}>
      <Icon size={theme.iconSize['5xl']} color={theme.colors.text.tertiary} />

      <View className="flex-col items-center gap-2" style={{ maxWidth: theme.maxWidth['480'] }}>
        <Text className="text-center text-lg font-semibold leading-tight text-text-primary">
          {title}
        </Text>
        <Text className="text-center text-sm font-normal leading-relaxed text-text-secondary">
          {description}
        </Text>
      </View>

      <Button
        label={buttonLabel}
        variant={buttonVariant}
        width="full"
        onPress={onButtonPress}
        size="md"
      />
    </View>
  );

  if (bare) {
    return content;
  }

  return <GenericCard variant="flat">{content}</GenericCard>;
}
