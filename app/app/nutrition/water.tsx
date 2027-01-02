import { useLocalSearchParams, useRouter } from 'expo-router';
import { Settings } from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import { IconButton } from '@/components/theme/IconButton';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { WaterScreenContent } from '@/components/water/WaterScreenContent';
import { WATER_SETTINGS_ROUTE } from '@/constants/waterRoutes';
import { localCalendarDayFromParam } from '@/utils/calendarDate';

export default function WaterScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { date: dateParam } = useLocalSearchParams<{ date?: string }>();
  const date = useMemo(() => localCalendarDayFromParam(dateParam), [dateParam]);

  return (
    <MasterLayout>
      <ScreenHeader
        title={t('nutrition.water.title')}
        lockArea="nutrition"
        actions={
          <IconButton
            icon={Settings}
            accessibilityLabel={t('nutrition.water.settings.title')}
            variant="ghost"
            onPress={() => router.push(WATER_SETTINGS_ROUTE)}
          />
        }
      />
      <AreaLockGate area="nutrition">
        <WaterScreenContent date={date} />
      </AreaLockGate>
    </MasterLayout>
  );
}
