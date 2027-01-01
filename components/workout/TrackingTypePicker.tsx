import { ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { SkinBox, SkinPressable } from '@/components/skin/SkinBox';
import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import { useTheme } from '@/hooks/useTheme';
import {
  EXERCISE_TRACKING_TYPES,
  type ExerciseTrackingType,
  parseExerciseTrackingType,
} from '@/utils/exerciseTracking';
import {
  getTrackingTypeDescriptionKey,
  getTrackingTypeTranslationKey,
} from '@/utils/exerciseTranslation';

type TrackingTypePickerProps = {
  value?: ExerciseTrackingType | string | null;
  onChange?: (type: ExerciseTrackingType) => void;
  readOnly?: boolean;
  label?: string;
  testID?: string;
};

export function TrackingTypePicker({
  value,
  onChange,
  readOnly = false,
  label,
  testID = 'tracking-type-picker',
}: TrackingTypePickerProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [menuVisible, setMenuVisible] = useState(false);
  const selectedType = parseExerciseTrackingType(value) ?? 'weight_reps';
  const title = label ?? t('exercises.trackingTypes.title');
  const selectedLabel = t(getTrackingTypeTranslationKey(selectedType));
  const selectedDescription = t(getTrackingTypeDescriptionKey(selectedType));

  if (readOnly) {
    return (
      <View className="gap-2" testID="tracking-type-readonly">
        <Text className="ml-1 text-sm font-medium text-text-secondary">{title}</Text>
        <SkinBox className="rounded-control border border-border-default bg-bg-tint px-4 py-3">
          <Text className="text-base font-medium text-text-primary">{selectedLabel}</Text>
          <Text className="mt-0.5 text-xs text-text-secondary">{selectedDescription}</Text>
        </SkinBox>
      </View>
    );
  }

  return (
    <View className="gap-2">
      <Text className="ml-1 text-sm font-medium text-text-secondary">{title}</Text>
      <SkinPressable
        onPress={() => setMenuVisible(true)}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityValue={{ text: selectedLabel }}
        testID={testID}
        className="overflow-hidden rounded-control border border-border-default bg-bg-tint active:opacity-70"
      >
        <View className="flex-row items-center justify-between px-4 py-3">
          <View className="min-w-0 flex-1">
            <Text className="text-base font-medium text-text-primary">{selectedLabel}</Text>
            <Text className="mt-0.5 text-xs text-text-secondary">{selectedDescription}</Text>
          </View>
          <View className="shrink-0 justify-center pl-2">
            <ChevronIndicator
              icon={ChevronDown}
              size={theme.iconSize.md}
              color={theme.colors.text.secondary}
            />
          </View>
        </View>
      </SkinPressable>
      <BottomPopUpMenu
        visible={menuVisible}
        onClose={() => setMenuVisible(false)}
        title={title}
        items={EXERCISE_TRACKING_TYPES.map((type) => ({
          title: t(getTrackingTypeTranslationKey(type)),
          description: t(getTrackingTypeDescriptionKey(type)),
          selected: type === selectedType,
          testID: `tracking-type-option-${type}`,
          onPress: () => onChange?.(type),
        }))}
      />
    </View>
  );
}
