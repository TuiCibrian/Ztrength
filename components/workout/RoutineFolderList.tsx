import { ChevronDown, ChevronRight, Folder, Menu, MoreVertical } from 'lucide-react-native';
import { Fragment, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type AccessibilityActionEvent,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  measure,
  useAnimatedRef,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { GenericCard } from '@/components/cards/GenericCard';
import { ListAddButton } from '@/components/theme/ListAddButton';
import { MenuButton } from '@/components/theme/MenuButton';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useTheme } from '@/hooks/useTheme';
import type { WorkoutTemplateWithMetadata } from '@/hooks/useWorkoutTemplates';
import { lightImpactHaptic } from '@/utils/feedbackHaptics';
import {
  anchorIndexInTargetFolder,
  type DropSectionGeometry,
  groupTemplatesByFolder,
  NO_FOLDER_KEY,
  resolveFolderDropIndex,
  resolveRoutineDropTarget,
  routineDropLinePlacement,
  type RoutineFolderInfo,
  type RoutineFolderTemplate,
} from '@/utils/routineFolders';

export type RoutineFolderListItem = WorkoutTemplateWithMetadata & RoutineFolderTemplate;

type RoutineFolderListProps = {
  folders: readonly RoutineFolderInfo[];
  templates: readonly RoutineFolderListItem[];
  visibleTemplateIds: ReadonlySet<string>;
  showEmptyFolders: boolean;
  allowFolderDrag: boolean;
  collapsedFolderIds: readonly string[];
  onToggleFolder: (folderId: string) => void;
  onOpenFolderMenu: (folderId: string) => void;
  onPreviewWorkout: (templateId: string) => void;
  onOpenWorkoutMenu: (templateId: string, workoutName: string) => void;
  onMoveRoutine: (templateId: string, targetFolderId: string | null, targetIndex: number) => void;
  onMoveFolder: (folderId: string, targetIndex: number) => void;
  onCreateFolder: () => void;
};

type DisplaySection = {
  key: string;
  folderId: string | null;
  name: string;
  rows: RoutineFolderListItem[];
  collapsed: boolean;
  isOpen: boolean;
};

type DragState =
  | { kind: 'routine'; templateId: string; name: string; overlayTop: number }
  | { kind: 'folder'; folderId: string; name: string; overlayTop: number };

type DropTargetState =
  { kind: 'routine'; key: string; index: number } | { kind: 'folder'; index: number };

type LayoutState = {
  sectionLayout: Record<string, { top: number; height: number }>;
  bodyTop: Record<string, number>;
  rowLayout: Record<string, { top: number; height: number }>;
};

const LONG_PRESS_MS = 250;

function sameDropTarget(left: DropTargetState | null, right: DropTargetState | null): boolean {
  if (left === right) {
    return true;
  }

  if (!left || !right || left.kind !== right.kind || left.index !== right.index) {
    return false;
  }

  if (left.kind === 'folder') {
    return true;
  }

  return right.kind === 'routine' && left.key === right.key;
}

function DropLine({ testID }: { testID: string }) {
  return <View className="mx-4 my-1 h-0.5 rounded-full bg-accent-primary" testID={testID} />;
}

export function RoutineFolderList({
  folders,
  templates,
  visibleTemplateIds,
  showEmptyFolders,
  allowFolderDrag,
  collapsedFolderIds,
  onToggleFolder,
  onOpenFolderMenu,
  onPreviewWorkout,
  onOpenWorkoutMenu,
  onMoveRoutine,
  onMoveFolder,
  onCreateFolder,
}: RoutineFolderListProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const listRef = useAnimatedRef<Animated.View>();
  const dragActive = useSharedValue(false);
  const dragStartPointer = useSharedValue(0);
  const dragTranslate = useSharedValue(0);
  const pointerY = useSharedValue(0);
  const listTop = useSharedValue(0);

  const full = useMemo(() => groupTemplatesByFolder(folders, templates), [folders, templates]);
  const fullIdsByKey = useMemo(() => {
    const map: Record<string, string[]> = {
      [NO_FOLDER_KEY]: full.unfiled.map((template) => template.id),
    };
    for (const section of full.sections) {
      map[section.folder.id] = section.templates.map((template) => template.id);
    }

    return map;
  }, [full]);
  const collapsedSet = useMemo(() => new Set(collapsedFolderIds), [collapsedFolderIds]);
  const sections = useMemo<DisplaySection[]>(() => {
    const folderSections = full.sections
      .map((section) => ({
        key: section.folder.id,
        folderId: section.folder.id as string | null,
        name: section.folder.name,
        rows: section.templates.filter((template) => visibleTemplateIds.has(template.id)),
      }))
      .filter((section) => showEmptyFolders || section.rows.length > 0)
      .map((section) => {
        const isOpen = !collapsedSet.has(section.folderId as string);
        return { ...section, collapsed: !isOpen, isOpen };
      });
    const unfiledRows = full.unfiled.filter((template) => visibleTemplateIds.has(template.id));
    if (unfiledRows.length > 0) {
      folderSections.push({
        key: NO_FOLDER_KEY,
        folderId: null,
        name: '',
        rows: unfiledRows,
        collapsed: false,
        isOpen: true,
      });
    }

    return folderSections;
  }, [collapsedSet, full, showEmptyFolders, visibleTemplateIds]);

  const [layout, setLayout] = useState<LayoutState>({
    sectionLayout: {},
    bodyTop: {},
    rowLayout: {},
  });
  const [drag, setDrag] = useState<DragState | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTargetState | null>(null);

  const getGeometry = () => {
    const sectionGeometry: DropSectionGeometry[] = sections.map((section) => {
      const sectionLayout = layout.sectionLayout[section.key] ?? { top: 0, height: 0 };
      const bodyTop = layout.bodyTop[section.key] ?? 0;
      const rows = section.isOpen
        ? section.rows.map((template) => {
            const row = layout.rowLayout[template.id] ?? { top: 0, height: 0 };
            return {
              id: template.id,
              top: sectionLayout.top + bodyTop + row.top,
              height: row.height,
            };
          })
        : [];
      return {
        key: section.key,
        folderId: section.folderId,
        top: sectionLayout.top,
        height: sectionLayout.height,
        collapsed: section.collapsed,
        rows,
      };
    });

    return {
      sections: sectionGeometry,
      folderCards: sectionGeometry
        .filter((section) => section.folderId !== null)
        .map((section) => ({
          id: section.folderId as string,
          top: section.top,
          height: section.height,
        })),
    };
  };

  const updateDropState = (next: DropTargetState | null) => {
    setDropTarget((current) => (sameDropTarget(current, next) ? current : next));
  };

  const routineTarget = (templateId: string, contentY: number): DropTargetState | null => {
    const geometry = getGeometry();
    const target = resolveRoutineDropTarget(geometry.sections, contentY, templateId);
    return target
      ? { kind: 'routine', key: target.folderId ?? NO_FOLDER_KEY, index: target.index }
      : null;
  };

  const beginRoutineDrag = (templateId: string, contentY: number) => {
    const geometry = getGeometry();
    const section = geometry.sections.find((candidate) =>
      candidate.rows.some((row) => row.id === templateId)
    );
    const row = section?.rows.find((candidate) => candidate.id === templateId);
    if (!section || !row) {
      return;
    }

    const template = templates.find((candidate) => candidate.id === templateId);
    setDrag({
      kind: 'routine',
      templateId,
      name: template?.name ?? '',
      overlayTop: row.top,
    });
    updateDropState(routineTarget(templateId, contentY));
  };

  const updateRoutinePointer = (templateId: string, contentY: number) => {
    updateDropState(routineTarget(templateId, contentY));
  };

  const endRoutineDrag = (templateId: string, contentY: number) => {
    setDrag(null);
    setDropTarget(null);
    const target = routineTarget(templateId, contentY);
    if (!target || target.kind !== 'routine') {
      return;
    }

    const geometry = getGeometry();
    const section = geometry.sections.find((candidate) => candidate.key === target.key);
    const meta = sections.find((candidate) => candidate.key === target.key);
    if (!section || !meta) {
      return;
    }

    const visibleIds = section.rows.map((row) => row.id);
    const fullIds = fullIdsByKey[target.key] ?? [];
    const targetIndex = anchorIndexInTargetFolder(fullIds, visibleIds, templateId, target.index);
    onMoveRoutine(templateId, section.folderId, targetIndex);
    if (section.folderId && meta.collapsed) {
      onToggleFolder(section.folderId);
    }
  };

  const beginFolderDrag = (folderId: string, contentY: number) => {
    const geometry = getGeometry();
    const section = geometry.sections.find((candidate) => candidate.folderId === folderId);
    if (!section) {
      return;
    }

    const folder = folders.find((candidate) => candidate.id === folderId);
    setDrag({
      kind: 'folder',
      folderId,
      name: folder?.name ?? '',
      overlayTop: section.top,
    });
    updateDropState({
      kind: 'folder',
      index: resolveFolderDropIndex(geometry.folderCards, contentY, folderId),
    });
  };

  const updateFolderPointer = (folderId: string, contentY: number) => {
    const geometry = getGeometry();
    updateDropState({
      kind: 'folder',
      index: resolveFolderDropIndex(geometry.folderCards, contentY, folderId),
    });
  };

  const endFolderDrag = (folderId: string, contentY: number) => {
    setDrag(null);
    setDropTarget(null);
    const geometry = getGeometry();
    onMoveFolder(folderId, resolveFolderDropIndex(geometry.folderCards, contentY, folderId));
  };

  const makePan = (longPress: boolean) =>
    longPress ? Gesture.Pan().activateAfterLongPress(LONG_PRESS_MS) : Gesture.Pan().minDistance(0);

  const bindDragPan = (
    pan: ReturnType<typeof Gesture.Pan>,
    kind: 'routine' | 'folder',
    id: string
  ) =>
    pan
      .onStart((event) => {
        if (dragActive.value) {
          return;
        }

        const measured = measure(listRef);
        const pageY = measured ? measured.pageY : 0;
        dragActive.value = true;
        dragStartPointer.value = event.absoluteY;
        dragTranslate.value = 0;
        pointerY.value = event.absoluteY;
        listTop.value = pageY;
        scheduleOnRN(lightImpactHaptic);
        const contentY = event.absoluteY - pageY;
        if (kind === 'routine') {
          scheduleOnRN(beginRoutineDrag, id, contentY);
        } else {
          scheduleOnRN(beginFolderDrag, id, contentY);
        }
      })
      .onUpdate((event) => {
        if (!dragActive.value) {
          return;
        }

        dragTranslate.value = event.absoluteY - dragStartPointer.value;
        pointerY.value = event.absoluteY;
        const contentY = event.absoluteY - listTop.value;
        if (kind === 'routine') {
          scheduleOnRN(updateRoutinePointer, id, contentY);
        } else {
          scheduleOnRN(updateFolderPointer, id, contentY);
        }
      })
      .onFinalize(() => {
        if (!dragActive.value) {
          return;
        }

        dragActive.value = false;
        const contentY = pointerY.value - listTop.value;
        if (kind === 'routine') {
          scheduleOnRN(endRoutineDrag, id, contentY);
        } else {
          scheduleOnRN(endFolderDrag, id, contentY);
        }
      });

  const overlayStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: dragTranslate.value }],
  }));

  const moveFolderByStep = (folderId: string, step: -1 | 1) => {
    const ordered = folders
      .map((folder, index) => ({ folder, index }))
      .sort(
        (left, right) =>
          left.folder.orderIndex - right.folder.orderIndex || left.index - right.index
      )
      .map(({ folder }) => folder.id);
    const from = ordered.indexOf(folderId);
    if (from < 0) {
      return;
    }

    const targetIndex = from + step;
    if (targetIndex < 0 || targetIndex > ordered.length - 1) {
      return;
    }

    onMoveFolder(folderId, targetIndex);
  };

  const moveRoutineByStep = (templateId: string, step: -1 | 1) => {
    const section = sections.find((candidate) =>
      candidate.rows.some((row) => row.id === templateId)
    );
    if (!section) {
      return;
    }

    const visibleIds = section.rows.map((row) => row.id);
    const from = visibleIds.indexOf(templateId);
    const targetIndex = from + step;
    if (targetIndex < 0 || targetIndex > visibleIds.length - 1) {
      return;
    }

    const fullIds = fullIdsByKey[section.key] ?? [];
    const fullIndex = anchorIndexInTargetFolder(fullIds, visibleIds, templateId, targetIndex);
    onMoveRoutine(templateId, section.folderId, fullIndex);
  };

  const routineKeyboardProps = (templateId: string): object =>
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
            moveRoutineByStep(templateId, event.key === 'ArrowUp' ? -1 : 1);
            requestAnimationFrame(() => event.target.focus?.());
          },
        }
      : {};

  const folderKeyboardProps = (folderId: string): object =>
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
            moveFolderByStep(folderId, event.key === 'ArrowUp' ? -1 : 1);
            requestAnimationFrame(() => event.target.focus?.());
          },
        }
      : {};

  const handleSectionLayout = (key: string, event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    setLayout((current) => {
      const previous = current.sectionLayout[key];
      if (previous && previous.top === y && previous.height === height) {
        return current;
      }

      return {
        ...current,
        sectionLayout: { ...current.sectionLayout, [key]: { top: y, height } },
      };
    });
  };

  const handleBodyLayout = (key: string, event: LayoutChangeEvent) => {
    const y = event.nativeEvent.layout.y;
    setLayout((current) => {
      if (current.bodyTop[key] === y) {
        return current;
      }

      return { ...current, bodyTop: { ...current.bodyTop, [key]: y } };
    });
  };

  const handleRowLayout = (templateId: string, event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    setLayout((current) => {
      const previous = current.rowLayout[templateId];
      if (previous && previous.top === y && previous.height === height) {
        return current;
      }

      return {
        ...current,
        rowLayout: { ...current.rowLayout, [templateId]: { top: y, height } },
      };
    });
  };

  const folderCardIds = sections
    .filter((section) => section.folderId !== null)
    .map((section) => section.folderId as string);
  const hasUnfiledSection = sections.some((section) => section.folderId === null);
  const folderDropIndex = dropTarget?.kind === 'folder' ? dropTarget.index : -1;
  const remainingFolderIds =
    drag?.kind === 'folder' ? folderCardIds.filter((id) => id !== drag.folderId) : [];
  const folderGapBeforeId =
    folderDropIndex >= 0 && folderDropIndex < remainingFolderIds.length
      ? remainingFolderIds[folderDropIndex]
      : null;
  const showsGapAfterFolders =
    drag?.kind === 'folder' &&
    dropTarget?.kind === 'folder' &&
    dropTarget.index >= remainingFolderIds.length;

  return (
    <Animated.View
      ref={listRef}
      style={{ position: 'relative', gap: theme.spacing.gap.base }}
      testID="routine-folders"
    >
      {/* eslint-disable-next-line react-hooks/refs */}
      {sections.map((section) => {
        const isFolder = section.folderId !== null;
        const routineDropIndex =
          dropTarget?.kind === 'routine' && dropTarget.key === section.key ? dropTarget.index : -1;
        const isRoutineDrop = routineDropIndex >= 0;
        const routineDropLine = isRoutineDrop
          ? routineDropLinePlacement(
              section.rows.map((row) => row.id),
              drag?.kind === 'routine' ? drag.templateId : null,
              routineDropIndex
            )
          : null;
        const showFolderGapBefore =
          drag?.kind === 'folder' &&
          dropTarget?.kind === 'folder' &&
          ((isFolder && section.folderId === folderGapBeforeId) ||
            (!isFolder && showsGapAfterFolders));
        const folderDragPan = isFolder
          ? bindDragPan(makePan(true), 'folder', section.folderId as string)
          : null;
        const isDraggingFolder = drag?.kind === 'folder' && drag.folderId === section.folderId;
        const isDraggingRow = (templateId: string) =>
          drag?.kind === 'routine' && drag.templateId === templateId;
        const toggleButton = isFolder ? (
          <Pressable
            className="flex-row items-center gap-3 px-4 py-4 active:opacity-70"
            onPress={() => onToggleFolder(section.folderId as string)}
            accessibilityRole="button"
            accessibilityLabel={section.name}
            accessibilityState={{ expanded: section.isOpen }}
            accessibilityActions={
              allowFolderDrag
                ? [
                    { name: 'moveUp', label: t('common.a11y.moveUp') },
                    { name: 'moveDown', label: t('common.a11y.moveDown') },
                  ]
                : undefined
            }
            onAccessibilityAction={
              allowFolderDrag
                ? (event: AccessibilityActionEvent) => {
                    const { actionName } = event.nativeEvent;
                    if (actionName === 'moveUp') {
                      moveFolderByStep(section.folderId as string, -1);
                    } else if (actionName === 'moveDown') {
                      moveFolderByStep(section.folderId as string, 1);
                    }
                  }
                : undefined
            }
            testID={`folder-toggle-${section.folderId}`}
          >
            <Folder size={theme.iconSize.md} color={theme.colors.text.secondary} />
            <Text
              className="min-w-0 flex-1 text-base font-semibold text-text-primary"
              style={displayFont}
              numberOfLines={1}
            >
              {section.name}
            </Text>
            {section.isOpen ? (
              <ChevronDown size={theme.iconSize.md} color={theme.colors.text.tertiary} />
            ) : (
              <ChevronRight size={theme.iconSize.md} color={theme.colors.text.tertiary} />
            )}
          </Pressable>
        ) : (
          <View className="px-4 pb-2 pt-4">
            <Text className="text-base font-semibold text-text-primary" style={displayFont}>
              {t('workouts.folders.noFolder')}
            </Text>
          </View>
        );

        return (
          <Fragment key={section.key}>
            {showFolderGapBefore ? <DropLine testID="folder-drop-line" /> : null}
            <View
              onLayout={(event) => handleSectionLayout(section.key, event)}
              style={isDraggingFolder ? { opacity: 0.35 } : undefined}
              testID={isFolder ? `folder-card-${section.folderId}` : 'folder-no-folder'}
            >
              <GenericCard variant="flat" selected={isRoutineDrop}>
                {isFolder ? (
                  <View className="flex-row items-center gap-1 pr-2">
                    <View className="min-w-0 flex-1">
                      {allowFolderDrag && folderDragPan ? (
                        <GestureDetector gesture={folderDragPan} userSelect="none">
                          <View
                            testID={`folder-header-${section.folderId}`}
                            {...folderKeyboardProps(section.folderId as string)}
                          >
                            {toggleButton}
                          </View>
                        </GestureDetector>
                      ) : (
                        <View testID={`folder-header-${section.folderId}`}>{toggleButton}</View>
                      )}
                    </View>
                    <MenuButton
                      accessibilityLabel={t('common.a11y.moreOptions')}
                      onPress={() => onOpenFolderMenu(section.folderId as string)}
                      size="sm"
                      testID={`folder-menu-${section.folderId}`}
                    />
                  </View>
                ) : (
                  toggleButton
                )}
                {section.isOpen ? (
                  <View onLayout={(event) => handleBodyLayout(section.key, event)}>
                    {section.rows.length === 0 ? (
                      <Text
                        className="px-4 pb-4 text-sm text-text-secondary"
                        testID={isFolder ? `folder-empty-${section.folderId}` : 'folder-empty'}
                      >
                        {t('workouts.folders.emptyFolder')}
                      </Text>
                    ) : null}
                    {section.rows.map((template, rowIndex) => {
                      const showLineBefore =
                        routineDropLine?.kind === 'before' &&
                        routineDropLine.templateId === template.id;
                      const isLastRow = rowIndex === section.rows.length - 1;
                      const rowPan = bindDragPan(makePan(true), 'routine', template.id);
                      const handlePan = bindDragPan(makePan(false), 'routine', template.id);
                      return (
                        <Fragment key={template.id}>
                          {showLineBefore ? (
                            <DropLine testID={`routine-drop-line-${section.key}`} />
                          ) : null}
                          <View
                            onLayout={(event) => handleRowLayout(template.id, event)}
                            style={isDraggingRow(template.id) ? { opacity: 0.35 } : undefined}
                            testID={`folder-routine-${template.id}`}
                          >
                            <GestureDetector gesture={rowPan} touchAction="pan-y" userSelect="none">
                              <View className="flex-row items-center gap-2 px-4 py-2">
                                <GestureDetector gesture={handlePan} userSelect="none">
                                  <View
                                    className="h-11 w-9 items-center justify-center"
                                    accessible
                                    accessibilityRole="button"
                                    accessibilityLabel={t('reorderExercises.handle', {
                                      name: template.name,
                                    })}
                                    accessibilityActions={[
                                      { name: 'moveUp', label: t('common.a11y.moveUp') },
                                      { name: 'moveDown', label: t('common.a11y.moveDown') },
                                    ]}
                                    onAccessibilityAction={(event: AccessibilityActionEvent) => {
                                      const { actionName } = event.nativeEvent;
                                      if (actionName === 'moveUp') {
                                        moveRoutineByStep(template.id, -1);
                                      } else if (actionName === 'moveDown') {
                                        moveRoutineByStep(template.id, 1);
                                      }
                                    }}
                                    testID={`routine-handle-${template.id}`}
                                    {...routineKeyboardProps(template.id)}
                                  >
                                    <Menu
                                      size={theme.iconSize.md}
                                      color={theme.colors.text.secondary}
                                    />
                                  </View>
                                </GestureDetector>
                                <Pressable
                                  className="min-w-0 flex-1 py-2 active:opacity-70"
                                  onPress={() => onPreviewWorkout(template.id)}
                                  accessibilityRole="button"
                                  accessibilityLabel={t('workouts.previewWorkout', {
                                    name: template.name,
                                  })}
                                  testID={`routine-open-${template.id}`}
                                >
                                  <Text
                                    className="text-base font-medium text-text-primary"
                                    numberOfLines={1}
                                  >
                                    {template.name}
                                  </Text>
                                </Pressable>
                                <MenuButton
                                  accessibilityLabel={t('common.a11y.moreOptions')}
                                  onPress={() => onOpenWorkoutMenu(template.id, template.name)}
                                  size="sm"
                                  testID={`routine-menu-${template.id}`}
                                />
                              </View>
                            </GestureDetector>
                          </View>
                          {isLastRow ? null : (
                            <View
                              testID={`folder-routine-divider-${template.id}`}
                              style={{
                                height: StyleSheet.hairlineWidth,
                                marginHorizontal: theme.spacing.padding.base,
                                backgroundColor: theme.colors.background.ink10,
                              }}
                            />
                          )}
                        </Fragment>
                      );
                    })}
                    {routineDropLine?.kind === 'after' ? (
                      <DropLine testID={`routine-drop-line-${section.key}`} />
                    ) : null}
                  </View>
                ) : null}
              </GenericCard>
            </View>
          </Fragment>
        );
      })}
      {showsGapAfterFolders && !hasUnfiledSection ? <DropLine testID="folder-drop-line" /> : null}
      <ListAddButton
        label={t('workouts.manageFolderData.createFolder')}
        icon={Folder}
        onPress={onCreateFolder}
        testID="folders-new-folder"
      />
      {drag ? (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              left: 0,
              right: 0,
              top: drag.overlayTop,
              zIndex: 30,
              elevation: 8,
            },
            overlayStyle,
          ]}
          testID="folder-drag-overlay"
        >
          <GenericCard variant="raised">
            {drag.kind === 'routine' ? (
              <View className="flex-row items-center gap-2 px-4 py-3">
                <Menu size={theme.iconSize.md} color={theme.colors.text.secondary} />
                <Text
                  className="min-w-0 flex-1 text-base font-medium text-text-primary"
                  numberOfLines={1}
                >
                  {drag.name}
                </Text>
                <MoreVertical size={theme.iconSize.sm} color={theme.colors.text.secondary} />
              </View>
            ) : (
              <View className="flex-row items-center gap-3 px-4 py-4">
                <Folder size={theme.iconSize.md} color={theme.colors.text.secondary} />
                <Text
                  className="min-w-0 flex-1 text-base font-semibold text-text-primary"
                  style={displayFont}
                  numberOfLines={1}
                >
                  {drag.name}
                </Text>
                <ChevronDown size={theme.iconSize.md} color={theme.colors.text.tertiary} />
              </View>
            )}
          </GenericCard>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}
