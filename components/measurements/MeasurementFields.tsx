import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { MEASUREMENT_COPY, measurementUnitLabel } from '@/components/measurements/measurementCopy';
import { FieldError } from '@/components/theme/FieldError';
import { NumericTextField } from '@/components/theme/NumericTextField';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import {
  MEASUREMENT_FIELDS,
  measurementDisplayRange,
  type MeasurementTexts,
  type MeasurementType,
} from '@/utils/measurementForm';

type MeasurementFieldsProps = {
  typed: MeasurementTexts;
  shown: MeasurementTexts;
  placeholders: MeasurementTexts;
  rejected: readonly MeasurementType[];
  onChange: (type: MeasurementType, text: string) => void;
};

export function MeasurementFields({
  typed,
  shown,
  placeholders,
  rejected,
  onChange,
}: MeasurementFieldsProps) {
  const { t } = useTranslation();
  const { units } = useSettings();
  const { formatDecimal } = useFormatAppNumber();

  const rangeText = (type: MeasurementType) => {
    const { min, max } = measurementDisplayRange(type, units);
    const unit = measurementUnitLabel(type, units);

    return t('common.bodyRange', {
      min: `${formatDecimal(min, 0)} ${unit}`,
      max: `${formatDecimal(max, 0)} ${unit}`,
    });
  };

  return (
    <View className="gap-2">
      <Text className="text-sm font-semibold text-text-secondary">
        {t('measurements.form.section')}
      </Text>
      {MEASUREMENT_FIELDS.map((type) => {
        const name = t(MEASUREMENT_COPY[type].nameKey);

        return (
          <View key={type} className="gap-1 border-b border-border-light pb-2">
            <View className="flex-row items-center gap-2">
              <Text className="min-w-0 flex-1 font-semibold text-text-primary">{name}</Text>
              <View className="shrink-0">
                <NumericTextField
                  accessibilityLabel={name}
                  testID={`measurement-field-${type}`}
                  size="cell"
                  width={96}
                  value={typed[type] ?? shown[type] ?? ''}
                  placeholder={placeholders[type] ?? '–'}
                  invalid={rejected.includes(type)}
                  onChangeText={(text) => onChange(type, text)}
                />
              </View>
              <Text className="w-8 shrink-0 text-sm text-text-secondary">
                {measurementUnitLabel(type, units)}
              </Text>
            </View>
            <FieldError message={rejected.includes(type) ? rangeText(type) : null} />
          </View>
        );
      })}
      <Text className="text-sm text-text-secondary">{t('measurements.form.hint')}</Text>
    </View>
  );
}
