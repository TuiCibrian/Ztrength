import { format, type Locale } from 'date-fns';
import type { TFunction } from 'i18next';
import { Edit, MoreVertical, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { GenericCard } from '@/components/cards/GenericCard';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import type { GlucoseUnit } from '@/constants/settings';
import { HealthReadingService } from '@/database/services/HealthReadingService';
import type { HealthReadingKind } from '@/database/v13Schema';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useTheme } from '@/hooks/useTheme';
import { wallClockDateInTimezone } from '@/utils/calendarDate';
import {
  buildHealthChart,
  formatBloodPressureValue,
  formatChartTick,
  formatGlucoseMoment,
  formatGlucoseValue,
  formatHealthDay,
  formatHealthWhen,
  formatPulseValue,
  HEALTH_KIND_LABEL_KEYS,
  type HealthNumberKit,
  type HealthReadingItem,
} from '@/utils/healthReadings';
import { healthRules } from '@/utils/rules/health';
import { runWithUndo } from '@/utils/undoSnackbar';

import { HealthLineChart } from './HealthLineChart';
import { HealthReadingModal } from './HealthReadingModal';

type HealthHistoryModalProps = {
  visible: boolean;
  kind: HealthReadingKind;
  readings: readonly HealthReadingItem[];
  glucoseUnit: GlucoseUnit;
  onClose: () => void;
  onChanged: () => void | Promise<void>;
};

function mainValue(
  reading: HealthReadingItem,
  t: TFunction,
  numbers: HealthNumberKit,
  glucoseUnit: GlucoseUnit
): string {
  if (reading.kind === 'blood_pressure' && reading.systolic != null && reading.diastolic != null) {
    return `${formatBloodPressureValue(reading.systolic, reading.diastolic, numbers)} ${t('health.units.pressure')}`;
  }

  if (reading.kind === 'glucose' && reading.value != null) {
    return formatGlucoseValue(reading.value, glucoseUnit, t, numbers);
  }

  if (reading.kind === 'resting_pulse' && reading.value != null) {
    return formatPulseValue(reading.value, t, numbers);
  }

  return '';
}

function subtitleValue(
  reading: HealthReadingItem,
  now: Date,
  locale: Locale,
  t: TFunction
): string {
  if (reading.kind === 'glucose') {
    const when = formatHealthWhen(reading.measuredAt, now, locale, t, reading.timezone);
    const moment = formatGlucoseMoment(reading.context, t);
    return moment ? t('health.withMoment', { moment, when }) : when;
  }

  if (reading.kind === 'resting_pulse' && reading.source === 'health') {
    return t('health.pulseFromWatch', {
      day: formatHealthDay(reading.measuredAt, now, locale, t, reading.timezone),
    });
  }

  return formatHealthWhen(reading.measuredAt, now, locale, t, reading.timezone);
}

export function HealthHistoryModal({
  visible,
  kind,
  readings,
  glucoseUnit,
  onClose,
  onChanged,
}: HealthHistoryModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useDateFnsLocale();
  const { formatInteger, formatDecimal } = useFormatAppNumber();
  const numbers: HealthNumberKit = { formatInteger, formatDecimal };
  const now = new Date();
  const [menuReading, setMenuReading] = useKeyedState<HealthReadingItem | null>(
    () => null,
    [visible]
  );
  const [editing, setEditing] = useKeyedState<HealthReadingItem | null>(() => null, [visible]);
  const [busy, setBusy] = useState(false);
  const nested = useCloseAfterNestedModals(onClose);
  const title = t(HEALTH_KIND_LABEL_KEYS[kind]);
  const chartPoints = buildHealthChart(readings, kind, glucoseUnit, healthRules.historyChartPoints);

  const deleteReading = async (reading: HealthReadingItem) => {
    if (busy) {
      return;
    }

    setBusy(true);
    const deleted = await runWithUndo({
      run: () => HealthReadingService.delete(reading.id),
      errorMessage: t('health.history.deleteError'),
      errorContext: 'HealthHistoryModal.delete',
      message: t('health.history.deleted'),
      undo: async () => {
        await HealthReadingService.undoDelete(reading.id);
        await onChanged();
      },
      undoContext: 'HealthHistoryModal.undoDelete',
    });
    setBusy(false);
    if (deleted) {
      await onChanged();
    }
  };

  const menuItems = menuReading
    ? [
        {
          icon: Edit,
          iconColor: theme.colors.accent.primary,
          title: t('health.history.edit'),
          description: t('health.history.editDescription'),
          testID: 'health-history-edit',
          onPress: () => {
            const current = menuReading;
            setMenuReading(null);
            setEditing(current);
          },
        },
        {
          icon: Trash2,
          iconColor: theme.colors.status.error,
          title: t('health.history.delete'),
          description: t('health.history.deleteDescription'),
          titleColor: theme.colors.status.error,
          testID: 'health-history-delete',
          onPress: () => {
            const current = menuReading;
            setMenuReading(null);
            void deleteReading(current);
          },
        },
      ]
    : [];

  return (
    <FullScreenModal visible={visible} onClose={nested.closeAfterNested} title={title}>
      <View className="gap-4 p-4" testID={`health-history-${kind}`}>
        {chartPoints.length > 0 ? (
          <GenericCard variant="flat">
            <View className="p-4">
              <HealthLineChart
                points={chartPoints}
                formatValue={(tick) => formatChartTick(tick, kind, glucoseUnit, numbers)}
                formatXLabel={(measuredAt, timezone) =>
                  format(wallClockDateInTimezone(measuredAt, timezone), 'd MMM', { locale })
                }
                accessibilityLabel={t('health.chart.a11y', { kind: title })}
                testID="health-history-chart"
              />
            </View>
          </GenericCard>
        ) : null}

        <GenericCard variant="flat">
          <View className="p-4" testID="health-history-list">
            {readings.length === 0 ? (
              <Text className="text-sm text-text-secondary">{t('health.emptyKind')}</Text>
            ) : (
              readings.map((reading, index) => {
                const isLast = index === readings.length - 1;
                const value = mainValue(reading, t, numbers, glucoseUnit);
                const subtitle = subtitleValue(reading, now, locale, t);
                return (
                  <Pressable
                    key={reading.id}
                    accessibilityRole="button"
                    accessibilityLabel={[title, value, subtitle].filter(Boolean).join(', ')}
                    onPress={() => setMenuReading(reading)}
                    testID={`health-history-row-${reading.id}`}
                    className="min-h-12 flex-row items-center gap-3 py-2.5 active:opacity-70"
                    style={{
                      borderBottomWidth: isLast ? 0 : 1,
                      borderBottomColor: theme.colors.border.light,
                    }}
                  >
                    <View className="min-w-0 flex-1">
                      <Text className="text-sm font-medium tabular-nums text-text-primary">
                        {value}
                      </Text>
                      <Text className="text-xs text-text-secondary">{subtitle}</Text>
                      {reading.note ? (
                        <Text className="text-xs text-text-secondary">{reading.note}</Text>
                      ) : null}
                    </View>
                    <MoreVertical size={theme.iconSize.md} color={theme.colors.text.secondary} />
                  </Pressable>
                );
              })
            )}
          </View>
        </GenericCard>

        <Text className="px-1 text-sm text-text-secondary">{t('health.disclaimer')}</Text>
      </View>

      <NestedModalScope closer={nested}>
        <BottomPopUpMenu
          visible={menuReading !== null}
          onClose={() => setMenuReading(null)}
          title={t('health.history.menuTitle')}
          items={menuItems}
        />
        <HealthReadingModal
          visible={editing !== null}
          mode="edit"
          initialKind={editing?.kind ?? kind}
          reading={editing}
          glucoseUnit={glucoseUnit}
          onClose={() => setEditing(null)}
          onSaved={onChanged}
        />
      </NestedModalScope>
    </FullScreenModal>
  );
}
