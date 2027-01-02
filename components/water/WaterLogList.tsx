import { Droplet } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import type WaterLog from '@/database/models/WaterLog';
import type WorkoutLog from '@/database/models/WorkoutLog';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { isWithinWorkout } from '@/utils/water/day';
import { formatWaterLogTime } from '@/utils/water/logTime';
import { formatWaterInUnits } from '@/utils/water/volume';

import { WaterContainerIcon } from './WaterDrawings';

type WaterLogListProps = {
  title: string;
  logs: WaterLog[];
  workouts: WorkoutLog[];
  onPressLog: (log: WaterLog) => void;
};

export function WaterLogList({ title, logs, workouts, onPressLog }: WaterLogListProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { units } = useSettings();
  const { locale } = useFormatAppNumber();

  return (
    <GenericCard variant="flat">
      <View className="gap-1 p-4">
        <Text className="mb-1 text-base font-semibold text-text-primary">{title}</Text>
        {logs.length === 0 ? (
          <View className="items-center gap-1 py-4" testID="water-log-empty">
            <Text className="text-sm font-medium text-text-primary">
              {t('nutrition.water.dayEmptyTitle')}
            </Text>
            <Text className="text-xs text-text-secondary">{t('nutrition.water.dayEmptyHint')}</Text>
          </View>
        ) : (
          logs.map((log, index) => {
            let name: string;
            if (log.containerName) {
              name = log.containerName;
            } else if (log.containerDrawing) {
              name = t(`nutrition.water.containerNames.${log.containerDrawing}`);
            } else {
              name = t('nutrition.water.otherAmount');
            }

            const time = formatWaterLogTime(log.loggedAt, log.timezone);
            const duringWorkout = isWithinWorkout(log.loggedAt, workouts);
            const subtitle = duringWorkout
              ? t('nutrition.water.timeWithWorkout', {
                  time,
                  label: t('nutrition.water.duringWorkout'),
                })
              : time;
            const isLast = index === logs.length - 1;

            return (
              <Pressable
                key={log.id}
                accessibilityRole="button"
                accessibilityLabel={`${name} ${subtitle} ${formatWaterInUnits(
                  locale,
                  log.amountMl,
                  units
                )}`}
                onPress={() => onPressLog(log)}
                testID={`water-log-${log.id}`}
                className="min-h-12 flex-row items-center gap-3 py-2.5 active:opacity-70"
                style={{
                  borderBottomWidth: isLast ? 0 : 1,
                  borderBottomColor: theme.colors.border.light,
                }}
              >
                {log.containerDrawing ? (
                  <WaterContainerIcon
                    drawing={log.containerDrawing}
                    size={theme.iconSize.lg}
                    color={theme.colors.status.water}
                  />
                ) : (
                  <Droplet size={theme.iconSize.lg} color={theme.colors.status.water} />
                )}
                <View className="min-w-0 flex-1">
                  <Text className="text-sm font-medium text-text-primary" numberOfLines={1}>
                    {name}
                  </Text>
                  <Text className="text-xs text-text-secondary" numberOfLines={1}>
                    {subtitle}
                  </Text>
                </View>
                <Text className="text-sm font-semibold tabular-nums text-text-primary">
                  {formatWaterInUnits(locale, log.amountMl, units)}
                </Text>
              </Pressable>
            );
          })
        )}
      </View>
    </GenericCard>
  );
}
