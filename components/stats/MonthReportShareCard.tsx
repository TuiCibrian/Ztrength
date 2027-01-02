import type { Locale } from 'date-fns';
import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View, type ViewInstance } from 'react-native';

import { POSTER_GROUNDS } from '@/constants/posterPalette';
import type { Units } from '@/constants/settings';
import { useDurationLabel } from '@/hooks/useDurationLabel';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { weekdayDates, weekdayInitial, weekRows } from '@/utils/monthGrid';
import type { WeekStart } from '@/utils/trainingProfile';
import type { MonthReport, MonthTrainingDay } from '@/utils/trainingStats/monthReport';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';

export const MONTH_SHARE_CARD_WIDTH = 320;
const PADDING = 20;
const STAT_GAP = 12;
const STAT_COLUMN = (MONTH_SHARE_CARD_WIDTH - PADDING * 2 - STAT_GAP) / 2;
const ground = POSTER_GROUNDS.sky;

type MonthReportShareCardProps = {
  captureRef: RefObject<ViewInstance | null>;
  report: MonthReport;
  month: number;
  monthLabel: string;
  grid: readonly MonthTrainingDay[];
  weekStartsOn: WeekStart;
  locale: Locale;
  units: Units;
  inProgress: boolean;
};

function ShareStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ width: STAT_COLUMN }}>
      <Text
        allowFontScaling={false}
        className="font-bold tabular-nums"
        numberOfLines={1}
        style={{ color: ground.ink, fontSize: 22, lineHeight: 28 }}
      >
        {value}
      </Text>
      <Text
        allowFontScaling={false}
        className="text-xs font-semibold"
        numberOfLines={1}
        style={{ color: ground.ink }}
      >
        {label}
      </Text>
    </View>
  );
}

export function MonthReportShareCard({
  captureRef,
  report,
  month,
  monthLabel,
  grid,
  weekStartsOn,
  locale,
  units,
  inProgress,
}: MonthReportShareCardProps) {
  const { t } = useTranslation();
  const { formatGroupedInteger, formatInteger } = useFormatAppNumber();
  const durationLabel = useDurationLabel();
  const weightUnit = t(getWeightUnitI18nKey(units));

  return (
    <View
      ref={captureRef}
      collapsable={false}
      className="overflow-hidden"
      style={{
        backgroundColor: ground.background,
        padding: PADDING,
        width: MONTH_SHARE_CARD_WIDTH,
      }}
      testID="month-share-card"
    >
      <Text
        allowFontScaling={false}
        className="text-sm font-semibold"
        style={{ color: ground.ink }}
      >
        {t('monthReport.title')}
      </Text>
      <Text
        allowFontScaling={false}
        className="font-bold"
        numberOfLines={1}
        style={{ color: ground.ink, fontSize: 24, lineHeight: 30 }}
      >
        {monthLabel}
      </Text>
      {inProgress ? (
        <Text
          allowFontScaling={false}
          className="mt-1 text-xs font-semibold"
          style={{ color: ground.ink }}
        >
          {t('monthReport.inProgress')}
        </Text>
      ) : null}

      <View className="mt-4 flex-row flex-wrap" style={{ columnGap: STAT_GAP, rowGap: STAT_GAP }}>
        <ShareStat
          label={t('monthReport.workouts')}
          value={formatInteger(report.totals.workouts)}
        />
        <ShareStat
          label={t('monthReport.duration')}
          value={durationLabel(report.totals.durationMs / 1000, { coarse: true })}
        />
        <ShareStat
          label={t('monthReport.volume')}
          value={`${formatGroupedInteger(Math.round(kgToDisplay(report.totals.volumeKg, units)))} ${weightUnit}`}
        />
        <ShareStat
          label={t('monthReport.streak')}
          value={t('monthReport.weeks', { count: report.weekStreak })}
        />
      </View>

      <View className="mt-5">
        <Text
          allowFontScaling={false}
          className="mb-2 text-xs font-semibold"
          style={{ color: ground.ink }}
        >
          {t('monthReport.trainedDays')}
        </Text>
        <View className="flex-row">
          {weekdayDates(new Date(month), weekStartsOn).map((date) => (
            <View key={date.getTime()} className="flex-1 items-center">
              <Text
                allowFontScaling={false}
                className="text-xs font-semibold"
                style={{ color: ground.ink }}
              >
                {weekdayInitial(date, locale)}
              </Text>
            </View>
          ))}
        </View>
        <View>
          {weekRows(grid).map((week, weekIndex) => (
            <View key={weekIndex} className="flex-row">
              {week.map((cell, cellIndex) => (
                <View
                  key={cell?.day ?? `empty-${weekIndex}-${cellIndex}`}
                  style={{ height: 24 }}
                  className="flex-1 items-center justify-center"
                >
                  {cell?.inMonth ? (
                    <View
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 10,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: cell.trained ? ground.ink : 'transparent',
                      }}
                    >
                      <Text
                        allowFontScaling={false}
                        className="text-xs font-semibold tabular-nums"
                        style={{ color: cell.trained ? ground.background : ground.ink }}
                      >
                        {formatInteger(new Date(cell.day).getDate())}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
