import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { SETTINGS } from '@/constants/settingDefinitions';
import { useAppLock } from '@/context/AppLockContext';
import { FastingService } from '@/database/services/FastingService';
import { SettingsService } from '@/database/services/SettingsService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { FastingNotificationService } from '@/services/FastingNotificationService';
import { fastingErrorMessageKey } from '@/utils/fasting/errors';
import { resolveFastingFoodPromptEnd, subscribeFoodLogged } from '@/utils/fasting/foodPrompt';
import { fastingTimeLabel } from '@/utils/fasting/format';
import { handleError } from '@/utils/handleError';
import { showSnackbar } from '@/utils/snackbarService';

type PendingPrompt = {
  fastId: string;
  endAt: number;
};

export function FastingFoodPromptHost() {
  const { t } = useTranslation();
  const { locale } = useFormatAppNumber();
  const { isLocked } = useAppLock();
  const locked = isLocked('nutrition');
  const [pending, setPending] = useKeyedState<PendingPrompt | null>(() => null, [locked]);
  const pendingRef = useRef(false);

  useEffect(() => {
    if (locked) {
      pendingRef.current = false;
      return;
    }

    let cancelled = false;
    const unsubscribe = subscribeFoodLogged((event) => {
      void (async () => {
        if (pendingRef.current) {
          return;
        }

        try {
          const active = await FastingService.getActive();
          if (!active || cancelled) {
            return;
          }

          const endAt = resolveFastingFoodPromptEnd(
            event.logDate,
            { startedAt: active.startedAt },
            Date.now()
          );
          if (endAt === null) {
            return;
          }

          const asked = await SettingsService.get(SETTINGS.fastingFoodPromptFastId);
          if (cancelled || asked === active.id) {
            return;
          }

          pendingRef.current = true;
          setPending({ fastId: active.id, endAt });
        } catch (error) {
          handleError(error, 'FastingFoodPromptHost.check', { showSnackbar: false });
        }
      })();
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [locked, setPending]);

  if (!pending || locked) {
    return null;
  }

  const dismissPrompt = () => {
    const current = pending;
    pendingRef.current = false;
    setPending(null);
    void SettingsService.set(SETTINGS.fastingFoodPromptFastId, current.fastId).catch(() => {});
  };

  const endFast = async () => {
    if (!pending) {
      return;
    }

    try {
      await FastingService.finishActive(pending.endAt);
      await FastingNotificationService.cancelTarget().catch(() => undefined);
    } catch (error) {
      showSnackbar('error', t(fastingErrorMessageKey(error)));
    }
  };

  return (
    <ConfirmationModal
      visible
      onClose={dismissPrompt}
      onConfirm={endFast}
      title={t('food.fasting.foodPrompt.title')}
      message={t('food.fasting.foodPrompt.message', {
        time: fastingTimeLabel(pending.endAt, locale),
      })}
      confirmLabel={t('food.fasting.foodPrompt.end')}
      cancelLabel={t('food.fasting.foodPrompt.keepGoing')}
      variant="primary"
    />
  );
}
