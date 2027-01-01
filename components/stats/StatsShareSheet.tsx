import { Share2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import type { MuscleRadarDatum } from '@/components/stats/MuscleRadar';
import { StatsShareCard } from '@/components/stats/StatsShareCard';
import { Button } from '@/components/theme/Button';
import type { Units } from '@/constants/settings';
import { useChartCapture } from '@/hooks/useChartCapture';
import type { StatsPeriod } from '@/utils/trainingStats/periods';
import type { StatsPeriodComparison } from '@/utils/trainingStats/totals';

type StatsShareSheetProps = {
  visible: boolean;
  onClose: () => void;
  comparison: StatsPeriodComparison;
  radarData: readonly MuscleRadarDatum[];
  period: StatsPeriod;
  units: Units;
};

export function StatsShareSheet({
  visible,
  onClose,
  comparison,
  radarData,
  period,
  units,
}: StatsShareSheetProps) {
  const { t } = useTranslation();
  const { captureRef, isCapturing, captureAndShare } = useChartCapture();

  return (
    <BottomPopUp
      visible={visible}
      onClose={onClose}
      title={t('stats.share.title')}
      footer={
        <Button
          label={t('stats.share.action')}
          icon={Share2}
          variant="accent"
          size="lg"
          width="full"
          loading={isCapturing}
          onPress={() => void captureAndShare(`statistics-${period}`)}
          testID="stats-share-confirm"
        />
      }
    >
      <View className="gap-4 pb-4">
        <View className="items-center">
          <View className="overflow-hidden rounded-card">
            <StatsShareCard
              captureRef={captureRef}
              comparison={comparison}
              radarData={radarData}
              period={period}
              units={units}
              radarSize={220}
            />
          </View>
        </View>
        <Text className="text-sm text-text-secondary">{t('stats.share.hint')}</Text>
      </View>
    </BottomPopUp>
  );
}
