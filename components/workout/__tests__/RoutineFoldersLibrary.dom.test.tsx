import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { WorkoutLibraryContent } from '@/components/workout/WorkoutLibraryContent';
import type { WorkoutTemplateWithMetadata } from '@/hooks/useWorkoutTemplates';
import type { RoutineFolderAssignment, RoutineFolderInfo } from '@/utils/routineFolders';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { name?: string }) =>
      options?.name ? `${key}:${options.name}` : key,
    i18n: { language: 'en-US' },
  }),
}));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const React = require('react');

  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (component: unknown) => component },
    measure: () => null,
    useAnimatedRef: () => React.useRef(null),
    useSharedValue: (value: unknown) => React.useState(() => ({ value }))[0],
    useAnimatedStyle: () => ({}),
    useDerivedValue: () => ({ value: 0 }),
    withTiming: (value: unknown) => value,
    cancelAnimation: () => {},
  };
});
jest.mock('react-native-gesture-handler', () => {
  const { View } = require('react-native');
  const gesture = () => {
    const chain: Record<string, unknown> = {};
    for (const method of [
      'minDistance',
      'activateAfterLongPress',
      'blocksExternalGesture',
      'onBegin',
      'onStart',
      'onUpdate',
      'onFinalize',
    ]) {
      chain[method] = () => chain;
    }

    return chain;
  };

  return {
    Gesture: { Pan: gesture, Native: gesture },
    GestureDetector: ({ children }: { children: ReactNode }) => children,
    GestureHandlerRootView: View,
  };
});
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock('@/components/cards/WorkoutCard', () => {
  const { Text, View } = require('react-native');
  return {
    WorkoutCard: ({ name }: { name: string }) => (
      <View>
        <Text>{name}</Text>
      </View>
    ),
  };
});
jest.mock('@/components/theme/AnimatedContent', () => ({
  AnimatedContent: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock('@/components/theme/EmptyStateCard', () => ({
  EmptyStateCard: ({ title }: { title: string }) => <p>{title}</p>,
}));
jest.mock('@/components/theme/ListAddButton', () => {
  const { Pressable, Text } = require('react-native');
  return {
    ListAddButton: ({
      label,
      onPress,
      testID,
      icon,
    }: {
      label: string;
      onPress?: () => void;
      testID?: string;
      icon?: unknown;
    }) => (
      <Pressable accessibilityRole="button" onPress={onPress} testID={testID}>
        <span data-icon={icon ? 'custom' : 'plus'} />
        <Text>{label}</Text>
      </Pressable>
    ),
  };
});
jest.mock('@/components/theme/MenuButton', () => {
  const { Pressable } = require('react-native');
  return {
    MenuButton: ({
      accessibilityLabel,
      onPress,
      testID,
    }: {
      accessibilityLabel?: string;
      onPress?: () => void;
      testID?: string;
    }) => (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        testID={testID}
      />
    ),
  };
});
jest.mock('lucide-react-native', () => ({
  Archive: () => null,
  ArchiveRestore: () => null,
  ChevronDown: () => null,
  ChevronRight: () => null,
  Clock: () => null,
  Dumbbell: () => null,
  Folder: () => null,
  Menu: () => null,
  MoreVertical: () => null,
  Search: () => null,
  WifiOff: () => null,
}));
jest.mock('@/utils/workoutIconUtils', () => ({
  WORKOUT_ICON_MAP: { dumbbell: () => null },
}));

const folders: RoutineFolderInfo[] = [
  { id: 'winter', name: 'Winter volume', orderIndex: 0 },
  { id: 'home', name: 'At home', orderIndex: 1 },
  { id: 'old', name: 'Old', orderIndex: 2 },
];

const templates: WorkoutTemplateWithMetadata[] = [
  { id: 'push', name: 'Push A', exerciseCount: 3, type: 'strength' },
  { id: 'pull', name: 'Pull A', exerciseCount: 3, type: 'strength' },
  { id: 'run', name: 'Run', exerciseCount: 1, type: 'cardio' },
  { id: 'loose', name: 'Day 1', exerciseCount: 2, type: 'strength' },
];

const assignments: RoutineFolderAssignment[] = [
  { templateId: 'push', folderId: 'winter', folderOrder: 0 },
  { templateId: 'pull', folderId: 'winter', folderOrder: 1 },
  { templateId: 'run', folderId: 'home', folderOrder: 0 },
];

const baseProps = {
  activeFilter: 'all',
  error: null,
  isLoading: false,
  memberships: [],
  openAccordions: {},
  plans: [],
  searchQuery: '',
  templates,
  folders,
  folderAssignments: assignments,
  collapsedFolderIds: [],
  onArchiveWorkout: jest.fn().mockResolvedValue(undefined),
  onUnarchiveWorkout: jest.fn().mockResolvedValue(undefined),
  onClearSearch: jest.fn(),
  onCreateWorkout: jest.fn(),
  onToggleFolder: jest.fn(),
  onCreateFolder: jest.fn(),
  onOpenFolderMenu: jest.fn(),
  onMoveRoutine: jest.fn(),
  onMoveFolder: jest.fn(),
  onOpenPlanMenu: jest.fn(),
  onOpenWorkoutMenu: jest.fn(),
  onStartWorkout: jest.fn().mockResolvedValue(undefined),
  onPreviewWorkout: jest.fn(),
  onToggleAccordion: jest.fn(),
};

describe('WorkoutLibraryContent folders', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows folders, empty folders, No folder and the new folder button', () => {
    render(<WorkoutLibraryContent {...baseProps} />);

    expect(screen.getByText('Winter volume')).toBeTruthy();
    expect(screen.getByText('At home')).toBeTruthy();
    expect(screen.getByText('Old')).toBeTruthy();
    expect(screen.getByText('workouts.folders.noFolder')).toBeTruthy();
    expect(screen.getByText('Push A')).toBeTruthy();
    expect(screen.getByText('Pull A')).toBeTruthy();
    expect(screen.getByText('Run')).toBeTruthy();
    expect(screen.getByText('Day 1')).toBeTruthy();

    fireEvent.click(screen.getByTestId('folders-new-folder'));
    expect(baseProps.onCreateFolder).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('folder-menu-winter'));
    expect(baseProps.onOpenFolderMenu).toHaveBeenCalledWith('winter');

    fireEvent.click(screen.getByTestId('routine-menu-pull'));
    expect(baseProps.onOpenWorkoutMenu).toHaveBeenCalledWith('pull', 'Pull A');

    fireEvent.click(screen.getByTestId('routine-open-run'));
    expect(baseProps.onPreviewWorkout).toHaveBeenCalledWith('run');

    fireEvent.click(screen.getByTestId('folder-toggle-home'));
    expect(baseProps.onToggleFolder).toHaveBeenCalledWith('home');
  });

  it('hides routines inside a remembered collapsed folder', () => {
    render(<WorkoutLibraryContent {...baseProps} collapsedFolderIds={['winter']} />);

    expect(screen.queryByText('Push A')).toBeNull();
    expect(screen.queryByText('Pull A')).toBeNull();
    expect(screen.getByText('Run')).toBeTruthy();
  });

  it('filters routines in every folder and hides folders left empty by the filter', () => {
    render(<WorkoutLibraryContent {...baseProps} activeFilter="strength" />);

    expect(screen.getByText('Push A')).toBeTruthy();
    expect(screen.getByText('Day 1')).toBeTruthy();
    expect(screen.queryByText('Run')).toBeNull();
    expect(screen.queryByText('At home')).toBeNull();
    expect(screen.queryByText('Old')).toBeNull();
  });

  it('searches every folder even when it is collapsed and labels the folder of each result', () => {
    render(
      <WorkoutLibraryContent {...baseProps} searchQuery="run" collapsedFolderIds={['home']} />
    );

    expect(screen.getByText('Run')).toBeTruthy();
    expect(screen.getByText('At home')).toBeTruthy();
    expect(screen.queryByText('Push A')).toBeNull();
    expect(screen.queryByTestId('folders-new-folder')).toBeNull();
  });

  it('moves routines and folders with the keyboard actions', () => {
    render(<WorkoutLibraryContent {...baseProps} />);

    fireEvent.keyDown(screen.getByTestId('routine-handle-pull'), { key: 'ArrowUp' });
    expect(baseProps.onMoveRoutine).toHaveBeenCalledWith('pull', 'winter', 0);

    fireEvent.keyDown(screen.getByTestId('folder-header-home'), { key: 'ArrowUp' });
    expect(baseProps.onMoveFolder).toHaveBeenCalledWith('home', 0);
  });

  it('shows empty folders and the new folder button when there are no routines', () => {
    render(<WorkoutLibraryContent {...baseProps} templates={[]} />);

    expect(screen.getByText('Winter volume')).toBeTruthy();
    expect(screen.getByText('Old')).toBeTruthy();
    expect(screen.getByTestId('folders-new-folder')).toBeTruthy();
    expect(screen.getByText('emptyStates.workouts.title')).toBeTruthy();
  });

  it('looks as today when there are no folders', () => {
    render(<WorkoutLibraryContent {...baseProps} folders={[]} folderAssignments={[]} />);

    expect(screen.getByText('Push A')).toBeTruthy();
    expect(screen.queryByTestId('folders-new-folder')).toBeNull();
    expect(screen.queryByText('workouts.folders.noFolder')).toBeNull();
  });

  it('spaces the folder cards and the new folder button with the normal card gap', () => {
    render(<WorkoutLibraryContent {...baseProps} />);

    const list = screen.getByTestId('routine-folders');
    expect(list.style.gap).toBe('16px');
  });

  it('gives the new folder button the folder icon', () => {
    render(<WorkoutLibraryContent {...baseProps} />);

    const button = screen.getByTestId('folders-new-folder');
    expect(button.querySelector('[data-icon="custom"]')).toBeTruthy();
  });

  it('insets the hairline between routines inside a folder card', () => {
    render(<WorkoutLibraryContent {...baseProps} />);

    const divider = screen.getByTestId('folder-routine-divider-push');
    expect(divider.style.marginLeft).toBe('16px');
    expect(divider.style.marginRight).toBe('16px');
    expect(divider.style.height).toBe('1px');
    expect(screen.queryByTestId('folder-routine-divider-pull')).toBeNull();
  });

  it('passes the sole active program to folder preview and menu actions', () => {
    const plan = { id: 'p1', name: 'Plan 1', cycleType: 'weekly' as const, isArchived: false };
    render(
      <WorkoutLibraryContent
        {...baseProps}
        plans={[plan]}
        memberships={[
          { planId: 'p1', templateId: 'push', position: 0 },
          { planId: 'p1', templateId: 'pull', position: 1 },
        ]}
      />
    );

    fireEvent.click(screen.getByTestId('routine-open-push'));
    expect(baseProps.onPreviewWorkout).toHaveBeenCalledWith('push', 'p1');

    fireEvent.click(screen.getByTestId('routine-menu-pull'));
    expect(baseProps.onOpenWorkoutMenu).toHaveBeenCalledWith('pull', 'Pull A', 'p1');

    fireEvent.click(screen.getByTestId('routine-open-run'));
    expect(baseProps.onPreviewWorkout).toHaveBeenCalledWith('run');
  });

  it('keeps the folders and reaches every program when several are active', () => {
    const p1 = { id: 'p1', name: 'Plan 1', cycleType: 'weekly' as const, isArchived: false };
    const p2 = { id: 'p2', name: 'Plan 2', cycleType: 'rotating' as const, isArchived: false };
    render(
      <WorkoutLibraryContent
        {...baseProps}
        plans={[p1, p2]}
        memberships={[
          { planId: 'p1', templateId: 'push', position: 0 },
          { planId: 'p2', templateId: 'push', position: 0 },
          { planId: 'p2', templateId: 'pull', position: 1 },
        ]}
      />
    );

    expect(screen.getByTestId('routine-folders')).toBeTruthy();
    expect(screen.getByTestId('plan-card-p1')).toBeTruthy();
    expect(screen.getByTestId('plan-card-p2')).toBeTruthy();

    fireEvent.click(screen.getByTestId('routine-open-pull'));
    expect(baseProps.onPreviewWorkout).toHaveBeenCalledWith('pull', 'p2');
    fireEvent.click(screen.getByTestId('routine-open-push'));
    expect(baseProps.onPreviewWorkout).toHaveBeenCalledWith('push');
  });

  it('says an open empty folder is empty and hides the hint when it is collapsed', () => {
    const { rerender } = render(<WorkoutLibraryContent {...baseProps} />);

    expect(screen.getByTestId('folder-empty-old').textContent).toBe('workouts.folders.emptyFolder');
    expect(screen.queryByTestId('folder-empty-winter')).toBeNull();

    rerender(<WorkoutLibraryContent {...baseProps} collapsedFolderIds={['old']} />);
    expect(screen.queryByTestId('folder-empty-old')).toBeNull();
  });
});
