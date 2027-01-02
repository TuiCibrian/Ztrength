import { Share2 } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { ScreenLayout } from '@/components/ScreenLayout';
import { IconButton } from '@/components/theme/IconButton';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { TextButton } from '@/components/theme/TextButton';
import { useAppLock } from '@/context/AppLockContext';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useNativeShareText } from '@/hooks/useNativeShareText';
import { mealPrep } from '@/services/mealPrep';
import { handleError } from '@/utils/handleError';
import { buildShoppingListMessage } from '@/utils/shoppingListShare';
import { formatShoppingUnit } from '@/utils/shoppingUnits';
import { showUndoSnackbar } from '@/utils/undoSnackbar';

import { ShoppingItemForm } from './MealPrepForms';
import { type PrepShoppingItem, usePrepFormat } from './mealPrepUi';
import { ShoppingListBody } from './ShoppingListBody';

type FormState = { open: false } | { open: true; item?: PrepShoppingItem };

export function ShoppingListScreen() {
  const { t, num } = usePrepFormat();
  const { shareText } = useNativeShareText();
  const { isLocked } = useAppLock();
  const nutritionLocked = isLocked('nutrition');
  const [items, setItems] = useState<PrepShoppingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [form, setForm] = useKeyedState<FormState>(() => ({ open: false }), [nutritionLocked]);
  const [busy, setBusy] = useState(false);
  const request = useRef(0);

  const reload = useCallback(async () => {
    const seq = ++request.current;
    try {
      const list = await mealPrep.shoppingList();
      if (request.current === seq) {
        setItems(list);
        setFailed(false);
      }
    } catch {
      if (request.current === seq) {
        setFailed(true);
      }
    } finally {
      if (request.current === seq) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let disposed = false;
    const load = () => {
      if (!disposed) {
        void reload();
      }
    };

    void Promise.resolve().then(load);
    const unsubscribe = mealPrep.subscribe(load);
    return () => {
      disposed = true;
      request.current += 1;
      unsubscribe();
    };
  }, [reload]);

  const toggleItem = (item: PrepShoppingItem) => {
    if (busy || nutritionLocked) {
      return;
    }

    setBusy(true);
    void mealPrep
      .saveShoppingItem({ ...item, checked: !item.checked })
      .then(reload, (error) =>
        handleError(error, 'ShoppingListScreen.toggleItem', {
          snackbarMessage: t('meals.prep.saveError'),
        })
      )
      .finally(() => setBusy(false));
  };

  const shareList = async () => {
    if (nutritionLocked) {
      return;
    }

    const message = buildShoppingListMessage({
      title: t('meals.prep.shoppingList'),
      items,
      formatQuantity: num,
      unitLabel: (unit) => formatShoppingUnit(unit, t),
    });
    if (!message) {
      return;
    }

    try {
      await shareText(message);
    } catch (error) {
      handleError(error, 'mealPrep.shareShoppingList');
    }
  };

  const clearTicked = async () => {
    if (busy || nutritionLocked) {
      return;
    }

    setBusy(true);
    try {
      await mealPrep.clearCheckedShoppingItems();
      await reload();
    } catch (error) {
      handleError(error, 'ShoppingListScreen.clearTicked', {
        snackbarMessage: t('meals.prep.saveError'),
      });
    } finally {
      setBusy(false);
    }
  };

  const clearAll = async () => {
    if (busy || nutritionLocked) {
      return;
    }

    setBusy(true);
    try {
      const token = await mealPrep.clearShoppingList();
      await reload();
      if (token.previousOverrides.length || token.recipes.length) {
        showUndoSnackbar({
          message: t('meals.prep.clearedList'),
          context: 'mealPrep.clearShoppingList',
          undo: async () => {
            await mealPrep.restoreClearedShoppingList(token);
            await reload();
          },
        });
      }
    } catch (error) {
      handleError(error, 'ShoppingListScreen.clearAll', {
        snackbarMessage: t('meals.prep.saveError'),
      });
    } finally {
      setBusy(false);
    }
  };

  const hasChecked = items.some((item) => item.checked);

  return (
    <ScreenLayout>
      <ScreenHeader
        title={t('meals.prep.shoppingList')}
        lockArea="nutrition"
        actions={
          <IconButton
            icon={Share2}
            variant="ghost"
            accessibilityLabel={t('meals.prep.shareShoppingList')}
            disabled={loading || items.length === 0}
            onPress={() => void shareList()}
            testID="shopping-list-share"
          />
        }
      />
      <AreaLockGate area="nutrition">
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <View className="gap-4 px-4 py-4">
            <ShoppingListBody
              items={items}
              loading={loading}
              failed={failed}
              onRetry={() => void reload()}
              onToggleItem={toggleItem}
              onEditItem={(item) => setForm({ open: true, item })}
              onAddItem={() => setForm({ open: true })}
            />
            {!loading && !failed && items.length > 0 ? (
              <View className="flex-row flex-wrap gap-4">
                {hasChecked ? (
                  <TextButton
                    label={t('meals.prep.clearTicked')}
                    tone="muted"
                    disabled={busy}
                    onPress={() => void clearTicked()}
                    testID="shopping-clear-ticked"
                  />
                ) : null}
                <TextButton
                  label={t('meals.prep.clearAll')}
                  tone="danger"
                  disabled={busy}
                  onPress={() => void clearAll()}
                  testID="shopping-clear-all"
                />
              </View>
            ) : null}
            <View className="h-16" />
          </View>
        </ScrollView>
      </AreaLockGate>
      {form.open && !nutritionLocked ? (
        <ShoppingItemForm
          key={form.item?.id ?? 'new'}
          item={form.item}
          onClose={() => setForm({ open: false })}
          onSaved={() => {
            setForm({ open: false });
            void reload();
          }}
        />
      ) : null}
    </ScreenLayout>
  );
}
