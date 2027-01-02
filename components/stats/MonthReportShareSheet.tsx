import type { Locale } from 'date-fns';
import { Download, Share2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { monthKeyOf } from '@/components/stats/monthReportDisplay';
import { MonthReportShareCard } from '@/components/stats/MonthReportShareCard';
import { Button } from '@/components/theme/Button';
import type { Units } from '@/constants/settings';
import { useChartCapture } from '@/hooks/useChartCapture';
import type { WeekStart } from '@/utils/trainingProfile';
import type { MonthReport, MonthTrainingDay } from '@/utils/trainingStats/monthReport';

type MonthReportShareSheetProps = {
  visible: boolean;
  onClose: () => void;
  report: MonthReport;
  month: number;
  monthLabel: string;
  grid: readonly MonthTrainingDay[];
  weekStartsOn: WeekStart;
  locale: Locale;
  units: Units;
  inProgress: boolean;
};

export function MonthReportShareSheet({
  visible,
  onClose,
  report,
  month,
  monthLabel,
  grid,
  weekStartsOn,
  locale,
  units,
  inProgress,
}: MonthReportShareSheetProps) {
  const { t } = useTranslation();
  const { captureRef, isCapturing, captureAndShare } = useChartCapture();

  return (
    <BottomPopUp
      visible={visible}
      onClose={onClose}
      title={t('monthReport.shareSheetTitle')}
      footer={
        <Button
          label={t('monthReport.shareAction')}
          icon={Platform.OS === 'web' ? Download : Share2}
          variant="accent"
          size="lg"
          width="full"
          loading={isCapturing}
          onPress={() => void captureAndShare(`month-report-${monthKeyOf(month)}`)}
        />
      }
    >
      <View className="items-center pb-4">
        <View className="overflow-hidden rounded-card">
          <MonthReportShareCard
            captureRef={captureRef}
            report={report}
            month={month}
            monthLabel={monthLabel}
            grid={grid}
            weekStartsOn={weekStartsOn}
            locale={locale}
            units={units}
            inProgress={inProgress}
          />
        </View>
      </View>
    </BottomPopUp>
  );
}
