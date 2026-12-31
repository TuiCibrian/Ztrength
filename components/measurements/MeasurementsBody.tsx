import { CalendarRange } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { EntryMenu } from '@/components/measurements/EntryMenu';
import { MeasurementChart, RANGE_KEYS } from '@/components/measurements/MeasurementChart';
import { MeasurementHistory } from '@/components/measurements/MeasurementHistory';
import { MeasurementPills } from '@/components/measurements/MeasurementPills';
import { PhotoStrip } from '@/components/measurements/PhotoStrip';
import { PhotoViewer } from '@/components/measurements/PhotoViewer';
import { ProgressPhotosModal } from '@/components/modals/ProgressPhotosModal';
import { useLocalToday } from '@/hooks/useLocalToday';
import { type MeasurementDay, useMeasurementDays } from '@/hooks/useMeasurementHistory';
import { useProgressPhotos } from '@/hooks/useProgressPhotos';
import { utcDayKeyFromLocalDate } from '@/utils/calendarDate';
import type { MeasurementType } from '@/utils/measurementForm';
import { HISTORY_PAGE_SIZE, type MeasurementRange } from '@/utils/measurementSeries';

type Panel =
  | { kind: 'range' }
  | { kind: 'gallery' }
  | { kind: 'viewer'; startId: string; dayKey?: number }
  | { kind: 'entry'; entry: MeasurementDay };

type MeasurementsBodyProps = {
  onAdd: () => void;
  onEdit: (dayKey: number) => void;
};

const RANGES: MeasurementRange[] = ['3m', '1y', 'all'];

export function MeasurementsBody({ onAdd, onEdit }: MeasurementsBodyProps) {
  const { t } = useTranslation();
  const today = useLocalToday();
  const { photos } = useProgressPhotos();
  const [type, setType] = useState<MeasurementType>('weight');
  const [range, setRange] = useState<MeasurementRange>('1y');
  const [limit, setLimit] = useState(HISTORY_PAGE_SIZE);
  const [panel, setPanel] = useState<Panel | null>(null);
  const days = useMeasurementDays(type);
  const photoDays = useMemo(
    () => new Set(photos.map((photo) => utcDayKeyFromLocalDate(new Date(photo.date)))),
    [photos]
  );
  const close = () => setPanel(null);

  const selectType = (next: MeasurementType) => {
    setType(next);
    setLimit(HISTORY_PAGE_SIZE);
  };

  const openPhotosOfDay = (dayKey: number) => {
    const photo = photos.find((item) => utcDayKeyFromLocalDate(new Date(item.date)) === dayKey);
    if (photo) {
      setPanel({ kind: 'viewer', startId: photo.id, dayKey });
    }
  };

  const renderPanel = () => {
    if (!panel) {
      return null;
    }

    switch (panel.kind) {
      case 'range':
        return (
          <BottomPopUpMenu
            visible
            onClose={close}
            title={t('measurements.range.label')}
            items={RANGES.map((option) => ({
              icon: CalendarRange,
              title: t(RANGE_KEYS[option].labelKey),
              selected: option === range,
              testID: `measurements-range-${option}`,
              onPress: () => setRange(option),
            }))}
          />
        );
      case 'gallery':
        return <ProgressPhotosModal visible onClose={close} photos={photos} />;
      case 'viewer': {
        const { dayKey } = panel;

        return (
          <PhotoViewer
            visible
            onClose={close}
            startId={panel.startId}
            photos={
              dayKey === undefined
                ? photos
                : photos.filter((photo) => utcDayKeyFromLocalDate(new Date(photo.date)) === dayKey)
            }
          />
        );
      }

      case 'entry':
        return (
          <EntryMenu
            type={type}
            entry={panel.entry}
            onClose={close}
            onEdit={(dayKey) => {
              close();
              onEdit(dayKey);
            }}
          />
        );
    }
  };

  return (
    <View className="flex-1">
      <ScrollView showsVerticalScrollIndicator={false}>
        <View className="gap-4 pt-3">
          <PhotoStrip
            photos={photos}
            onAdd={onAdd}
            onOpen={(startId) => setPanel({ kind: 'viewer', startId })}
            onSeeAll={() => setPanel({ kind: 'gallery' })}
          />
          {days === null ? null : (
            <MeasurementChart
              type={type}
              days={days}
              range={range}
              today={today}
              onPickRange={() => setPanel({ kind: 'range' })}
              onAdd={onAdd}
            />
          )}
          <MeasurementPills selected={type} onSelect={selectType} />
          {days === null ? null : (
            <MeasurementHistory
              type={type}
              days={days}
              limit={limit}
              photoDays={photoDays}
              onLoadMore={() => setLimit((current) => current + HISTORY_PAGE_SIZE)}
              onOpenEntry={(entry) => setPanel({ kind: 'entry', entry })}
              onOpenPhotos={openPhotosOfDay}
            />
          )}
        </View>
      </ScrollView>
      {renderPanel()}
    </View>
  );
}
