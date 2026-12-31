import { Menu, Minus } from 'lucide-react-native';
import { type ReactNode, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type AccessibilityActionEvent,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  measure,
  scrollTo,
  type SharedValue,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { Button } from '@/components/theme/Button';
import { getGroupColor } from '@/components/theme/OptionsMultiSelector/utils';
import { ExerciseThumbnail } from '@/components/workout/session/ExerciseHeader';
import type Exercise from '@/database/models/Exercise';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useTheme } from '@/hooks/useTheme';
import {
  buildUnits,
  moveUnit,
  reorderResult,
  restingOffset,
  shiftFor,
  targetIndex,
} from '@/utils/exerciseReorder';
import { lightImpactHaptic } from '@/utils/feedbackHaptics';
import { handleError } from '@/utils/handleError';

export type ReorderExerciseItem = {
  id: string;
  name: string;
  exercise?: Exercise;
  groupId?: string;
  performedSets: number;
};

export type ReorderExercisesResult = { orderedIds: string[]; removedIds: string[] };

type ReorderExercisesModalProps = {
  visible: boolean;
  onClose: () => void;
  items: readonly ReorderExerciseItem[];
  onDone: (result: ReorderExercisesResult) => Promise<boolean>;
};

type Drag = { generation: number; from: number; to: number; height: number; settling: boolean };

const SLIDE = { duration: 150 };
const LONG_PRESS_MS = 250;
const EDGE_ZONE = 72;
const EDGE_SPEED = 12;
const PHOTO_SIZE = 44;

function useDragList(
  generation: number,
  keys: string[],
  onDrop: (generation: number, from: number, to: number) => void
) {
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const nativeScroll = Gesture.Native();
  const drag = useSharedValue<Drag | null>(null);
  const owner = useSharedValue('');
  const offset = useSharedValue(0);
  const translation = useSharedValue(0);
  const pointerY = useSharedValue(0);
  const touchY = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const startScroll = useSharedValue(0);
  const contentHeight = useSharedValue(0);
  const viewport = useSharedValue({ top: 0, height: 0 });
  const heights = useSharedValue<Record<string, number>>({});
  const dragHeights = useSharedValue<number[]>([]);

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  const follow = () => {
    'worklet';
    const current = drag.value;
    if (!current || current.settling) {
      return;
    }

    const next = translation.value + scrollY.value - startScroll.value;
    offset.value = next;
    const to = targetIndex(dragHeights.value, current.from, next);
    if (to !== current.to) {
      drag.value = { ...current, to };
    }
  };

  useFrameCallback(() => {
    const { top, height } = viewport.value;
    if (!owner.value || !height) {
      return;
    }

    const above = top + EDGE_ZONE - pointerY.value;
    const below = pointerY.value - (top + height - EDGE_ZONE);
    let step = 0;
    if (above > 0) {
      step = -EDGE_SPEED * Math.min(1, above / EDGE_ZONE);
    } else if (below > 0) {
      step = EDGE_SPEED * Math.min(1, below / EDGE_ZONE);
    }

    const limit = Math.max(0, contentHeight.value - height);
    const next = Math.max(0, Math.min(limit, scrollY.value + step));
    if (!step || next === scrollY.value) {
      return;
    }

    scrollY.set(next);
    scrollTo(scrollRef, 0, next, false);
    follow();
  });

  const bindPan = (
    pan: ReturnType<typeof Gesture.Pan>,
    token: string,
    index: number
  ): ReturnType<typeof Gesture.Pan> =>
    pan
      .blocksExternalGesture(nativeScroll)
      .onBegin((event) => {
        if (!owner.value) {
          touchY.value = event.absoluteY;
        }
      })
      .onStart((event) => {
        if (drag.value?.generation === generation) {
          return;
        }

        const measured = measure(scrollRef);
        viewport.value = measured
          ? { top: measured.pageY, height: measured.height }
          : { top: 0, height: 0 };
        const sizes = keys.map((key) => heights.value[key] ?? 0);
        dragHeights.value = sizes;
        translation.value = 0;
        offset.value = 0;
        pointerY.value = event.absoluteY;
        startScroll.value = scrollY.value;
        owner.value = token;
        drag.value = { generation, from: index, to: index, height: sizes[index], settling: false };
        scheduleOnRN(lightImpactHaptic);
      })
      .onUpdate((event) => {
        if (owner.value !== token) {
          return;
        }

        translation.value = event.absoluteY - touchY.value;
        pointerY.value = event.absoluteY;
        follow();
      })
      .onFinalize(() => {
        const current = drag.value;
        if (owner.value !== token || !current) {
          return;
        }

        owner.value = '';
        drag.value = { ...current, settling: true };
        const { from, to } = current;
        offset.value = withTiming(restingOffset(dragHeights.value, from, to), SLIDE, () => {
          scheduleOnRN(onDrop, generation, from, to);
        });
      });

  const measureUnit = (key: string, height: number) => {
    heights.modify((current) => {
      'worklet';
      current[key] = height;

      return current;
    });
  };

  const measureContent = (_width: number, height: number) => {
    contentHeight.set(height);
  };

  return { scrollRef, nativeScroll, onScroll, drag, offset, bindPan, measureUnit, measureContent };
}

function DragUnit({
  index,
  generation,
  drag,
  offset,
  onLayout,
  children,
}: {
  index: number;
  generation: number;
  drag: SharedValue<Drag | null>;
  offset: SharedValue<number>;
  onLayout: (event: LayoutChangeEvent) => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  const liftedColor = theme.colors.background.cardElevated;
  const liftedBorder = theme.colors.border.light;
  const shift = useDerivedValue(() => {
    const current = drag.value;
    if (!current || current.generation !== generation) {
      return 0;
    }

    return withTiming(shiftFor(index, current.from, current.to, current.height), SLIDE);
  });
  const style = useAnimatedStyle(() => {
    const current = drag.value;
    const live = !!current && current.generation === generation;
    const lifted = live && current.from === index;
    let translateY = 0;
    if (lifted) {
      translateY = offset.value;
    } else if (live) {
      translateY = shift.value;
    }

    return {
      zIndex: lifted ? 1 : 0,
      backgroundColor: lifted ? liftedColor : 'transparent',
      borderColor: lifted ? liftedBorder : 'transparent',
      transform: [{ translateY }],
    };
  });

  return (
    <Animated.View className="rounded-card border" onLayout={onLayout} style={style}>
      {children}
    </Animated.View>
  );
}

function ReorderRow({
  item,
  bind,
  onRemove,
  onStep,
}: {
  item: ReorderExerciseItem;
  bind: (pan: ReturnType<typeof Gesture.Pan>, source: string) => ReturnType<typeof Gesture.Pan>;
  onRemove: () => void;
  onStep: (step: -1 | 1) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const handlePan = bind(Gesture.Pan().minDistance(0), `${item.id}:handle`);
  const rowPan = bind(Gesture.Pan().activateAfterLongPress(LONG_PRESS_MS), `${item.id}:row`);

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    const { actionName } = event.nativeEvent;
    if (actionName === 'remove') {
      onRemove();
    } else {
      onStep(actionName === 'moveUp' ? -1 : 1);
    }
  };

  const keyboardProps: object =
    Platform.OS === 'web'
      ? {
          tabIndex: 0 as const,
          onKeyDown: (event: {
            key: string;
            target: { focus?: () => void };
            preventDefault: () => void;
          }) => {
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') {
              return;
            }

            event.preventDefault();
            const { target } = event;
            onStep(event.key === 'ArrowUp' ? -1 : 1);
            requestAnimationFrame(() => target.focus?.());
          },
        }
      : {};

  return (
    <View className="flex-row items-center gap-2 px-2 py-2" testID={`reorder-row-${item.id}`}>
      <Pressable
        className="h-11 w-9 shrink-0 items-center justify-center active:opacity-70"
        accessibilityRole="button"
        accessibilityLabel={t('reorderExercises.remove', { name: item.name })}
        onPress={onRemove}
        testID={`reorder-remove-${item.id}`}
      >
        <View className="h-7 w-7 items-center justify-center rounded-full bg-status-error">
          <Minus size={theme.iconSize.sm} color={theme.colors.text.alwaysWhite} />
        </View>
      </Pressable>
      <GestureDetector gesture={rowPan} touchAction="pan-y" userSelect="none">
        <View
          className="min-w-0 flex-1 flex-row items-center gap-3"
          accessible
          accessibilityLabel={item.name}
          accessibilityActions={[
            { name: 'moveUp', label: t('common.a11y.moveUp') },
            { name: 'moveDown', label: t('common.a11y.moveDown') },
            { name: 'remove', label: t('reorderExercises.remove', { name: item.name }) },
          ]}
          onAccessibilityAction={onAccessibilityAction}
        >
          {item.exercise ? (
            <ExerciseThumbnail exercise={item.exercise} size={PHOTO_SIZE} round />
          ) : (
            <View className="h-11 w-11 rounded-full bg-bg-cardElevated" />
          )}
          <Text className="min-w-0 flex-1 text-base font-semibold text-text-primary">
            {item.name}
          </Text>
        </View>
      </GestureDetector>
      <GestureDetector gesture={handlePan} userSelect="none">
        <View
          className="h-11 w-11 shrink-0 items-center justify-center"
          accessible
          accessibilityRole="button"
          accessibilityLabel={t('reorderExercises.handle', { name: item.name })}
          testID={`reorder-handle-${item.id}`}
          {...keyboardProps}
        >
          <Menu size={theme.iconSize.md} color={theme.colors.text.secondary} />
        </View>
      </GestureDetector>
    </View>
  );
}

export function ReorderExercisesModal({
  visible,
  onClose,
  items,
  onDone,
}: ReorderExercisesModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [list, setList] = useKeyedState<{ order: string[]; generation: number }>(
    (previous) =>
      previous === undefined || visible
        ? {
            order: items.map((item) => item.id),
            generation: (previous?.value.generation ?? 0) + 1,
          }
        : previous.value,
    [visible]
  );
  const [pendingRemoval, setPendingRemoval] = useKeyedState<ReorderExerciseItem | null>(
    () => null,
    [visible]
  );
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const itemById = new Map(items.map((item) => [item.id, item]));
  const itemsInOrder = (order: readonly string[]) => order.flatMap((id) => itemById.get(id) ?? []);
  const ordered = itemsInOrder(list.order);
  const units = buildUnits(ordered);

  const move = (generation: number, from: number, to: number) => {
    setList((previous) =>
      previous.generation === generation
        ? {
            order: moveUnit(buildUnits(itemsInOrder(previous.order)), from, to),
            generation: generation + 1,
          }
        : previous
    );
  };

  const { scrollRef, nativeScroll, onScroll, drag, offset, bindPan, measureUnit, measureContent } =
    useDragList(
      list.generation,
      units.map((unit) => unit.key),
      (generation, from, to) => {
        lightImpactHaptic();
        move(generation, from, to);
      }
    );

  const remove = (id: string) => {
    setList((previous) => ({
      order: previous.order.filter((other) => other !== id),
      generation: previous.generation + 1,
    }));
  };

  const requestRemove = (item: ReorderExerciseItem) => {
    if (item.performedSets > 0) {
      setPendingRemoval(item);
    } else {
      remove(item.id);
    }
  };

  const done = async () => {
    if (savingRef.current) {
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      if (await onDone(reorderResult(items, list.order))) {
        onClose();
      }
    } catch (error) {
      handleError(error, 'ReorderExercisesModal.done', {
        snackbarMessage: t('reorderExercises.saveError'),
      });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('reorderExercises.title')}
      scrollable={false}
      closable={!saving}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <GestureDetector gesture={nativeScroll}>
          <Animated.ScrollView
            ref={scrollRef}
            style={{ flex: 1 }}
            onScroll={onScroll}
            scrollEventThrottle={16}
            onContentSizeChange={measureContent}
          >
            <View className="px-2 py-2">
              {units.map((unit, index) => (
                <DragUnit
                  key={unit.key}
                  index={index}
                  generation={list.generation}
                  drag={drag}
                  offset={offset}
                  onLayout={(event) => measureUnit(unit.key, event.nativeEvent.layout.height)}
                >
                  {unit.ids.length > 1 ? (
                    <View
                      pointerEvents="none"
                      testID={`reorder-group-${unit.key}`}
                      style={{
                        position: 'absolute',
                        left: 0,
                        top: theme.spacing.padding.sm,
                        bottom: theme.spacing.padding.sm,
                        width: theme.borderWidth.thick,
                        backgroundColor: getGroupColor(
                          itemById.get(unit.key)?.groupId,
                          theme,
                          ordered
                        ),
                      }}
                    />
                  ) : null}
                  {unit.ids.map((id) => {
                    const item = itemById.get(id)!;

                    return (
                      <ReorderRow
                        key={id}
                        item={item}
                        bind={(pan, token) => bindPan(pan, token, index)}
                        onRemove={() => requestRemove(item)}
                        onStep={(step) => move(list.generation, index, index + step)}
                      />
                    );
                  })}
                </DragUnit>
              ))}
            </View>
          </Animated.ScrollView>
        </GestureDetector>
        <View className="px-4 pb-4 pt-2">
          <Button
            label={t('reorderExercises.done')}
            variant="gradientCta"
            size="lg"
            width="full"
            disabled={saving}
            loading={saving}
            onPress={done}
            testID="reorder-done"
          />
        </View>
      </GestureHandlerRootView>
      {pendingRemoval ? (
        <ConfirmationModal
          visible
          onClose={() => setPendingRemoval(null)}
          onConfirm={() => remove(pendingRemoval.id)}
          title={t('reorderExercises.removeTitle')}
          message={t('reorderExercises.removeSetsMessage', {
            name: pendingRemoval.name,
            count: pendingRemoval.performedSets,
          })}
          confirmLabel={t('reorderExercises.confirmRemove')}
          variant="destructive"
        />
      ) : null}
    </FullScreenModal>
  );
}
