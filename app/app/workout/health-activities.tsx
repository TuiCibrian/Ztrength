import { useTranslation } from 'react-i18next';

import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { ScreenLayout } from '@/components/ScreenLayout';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { HealthActivitiesScreen } from '@/components/workout/HealthActivitiesScreen';

export default function HealthActivitiesRoute() {
  const { t } = useTranslation();

  return (
    <ScreenLayout>
      <ScreenHeader
        title={t('healthConnect.activities.title')}
        lockArea="workout"
        testID="health-activities-header"
      />
      <AreaLockGate area="workout">
        <HealthActivitiesScreen />
      </AreaLockGate>
    </ScreenLayout>
  );
}
