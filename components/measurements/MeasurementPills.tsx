import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { MEASUREMENT_COPY } from '@/components/measurements/measurementCopy';
import { Chip } from '@/components/theme/Chip';
import { MEASUREMENT_PILLS, type MeasurementType } from '@/utils/measurementForm';

type MeasurementPillsProps = {
  selected: MeasurementType;
  onSelect: (type: MeasurementType) => void;
};

export function MeasurementPills({ selected, onSelect }: MeasurementPillsProps) {
  const { t } = useTranslation();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 4 }}
    >
      {MEASUREMENT_PILLS.map((type) => (
        <Chip
          key={type}
          label={t(MEASUREMENT_COPY[type].pillKey)}
          selected={selected === type}
          variant="solid"
          onPress={() => onSelect(type)}
          testID={`measurement-pill-${type}`}
        />
      ))}
    </ScrollView>
  );
}
