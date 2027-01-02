import { Dumbbell, Search, WifiOff } from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { WorkoutCard } from '@/components/cards/WorkoutCard';
import { Accordion } from '@/components/theme/Accordion';
import { AnimatedContent } from '@/components/theme/AnimatedContent';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { ListAddButton } from '@/components/theme/ListAddButton';
import { MenuButton } from '@/components/theme/MenuButton';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useTheme } from '@/hooks/useTheme';
import type { WorkoutTemplateWithMetadata } from '@/hooks/useWorkoutTemplates';
import {
  type RoutineFolderAssignment,
  type RoutineFolderInfo,
  type RoutineFolderTemplate,
} from '@/utils/routineFolders';
import {
  filterWorkoutPlans,
  groupTemplatesByPlan,
  type PlanMembershipSummary,
  type WorkoutPlanSummary,
} from '@/utils/workoutPlanGrouping';

import { RoutineFolderList } from './RoutineFolderList';
import { WorkoutLibrarySkeleton } from './WorkoutLibrarySkeleton';
import { WorkoutPlanSection } from './WorkoutPlanSection';

type FolderWorkoutTemplate = WorkoutTemplateWithMetadata & RoutineFolderTemplate;

interface WorkoutLibraryContentProps {
  activeFilter: string;
  error: string | null;
  isLoading: boolean;
  memberships: PlanMembershipSummary[];
  openAccordions: Record<string, boolean>;
  plans: WorkoutPlanSummary[];
  searchQuery: string;
  templates: WorkoutTemplateWithMetadata[];
  folders?: readonly RoutineFolderInfo[];
  folderAssignments?: readonly RoutineFolderAssignment[];
  collapsedFolderIds?: readonly string[];
  onArchiveWorkout: (templateId: string) => Promise<void>;
  onUnarchiveWorkout: (templateId: string) => Promise<void>;
  onClearSearch: () => void;
  onCreateWorkout: () => void;
  onToggleFolder?: (folderId: string) => void;
  onCreateFolder?: () => void;
  onOpenFolderMenu?: (folderId: string) => void;
  onMoveRoutine?: (templateId: string, targetFolderId: string | null, targetIndex: number) => void;
  onMoveFolder?: (folderId: string, targetIndex: number) => void;
  onOpenPlanMenu: (planId: string) => void;
  onOpenWorkoutMenu: (templateId: string, workoutName: string, planId?: string) => void;
  onStartWorkout: (templateId: string, planId?: string) => Promise<void>;
  onPreviewWorkout: (templateId: string, planId?: string) => void;
  onToggleAccordion: (id: string) => void;
}

const NOOP = () => {};

export function WorkoutLibraryContent({
  activeFilter,
  error,
  isLoading,
  memberships,
  openAccordions,
  plans,
  searchQuery,
  templates,
  folders = [],
  folderAssignments = [],
  collapsedFolderIds = [],
  onArchiveWorkout,
  onUnarchiveWorkout,
  onClearSearch,
  onCreateWorkout,
  onToggleFolder = NOOP,
  onCreateFolder = NOOP,
  onOpenFolderMenu = NOOP,
  onMoveRoutine = NOOP,
  onMoveFolder = NOOP,
  onOpenPlanMenu,
  onOpenWorkoutMenu,
  onStartWorkout,
  onPreviewWorkout,
  onToggleAccordion,
}: WorkoutLibraryContentProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const hasSearchQuery = Boolean(searchQuery.trim());
  const isArchived = activeFilter === 'archived';
  const activePlans = useMemo(() => filterWorkoutPlans(plans, 'active'), [plans]);
  const hasFolders = !isArchived && folders.length > 0;
  const visiblePlans = useMemo(
    () =>
      filterWorkoutPlans(plans, isArchived ? 'archived' : 'active', isArchived ? searchQuery : ''),
    [isArchived, plans, searchQuery]
  );
  const showPlanSections = !isArchived && !hasFolders && visiblePlans.length > 0;
  const folderPlanIdByTemplate = useMemo(() => {
    const map = new Map<string, string>();
    if (!hasFolders) {
      return map;
    }

    const activePlanIds = new Set(activePlans.map((plan) => plan.id));
    const shared = new Set<string>();
    for (const { planId, templateId } of memberships) {
      if (!activePlanIds.has(planId)) {
        continue;
      }

      if (map.has(templateId) && map.get(templateId) !== planId) {
        shared.add(templateId);
      }

      map.set(templateId, planId);
    }

    shared.forEach((templateId) => map.delete(templateId));
    return map;
  }, [activePlans, hasFolders, memberships]);
  const folderTemplates = useMemo<FolderWorkoutTemplate[]>(() => {
    if (!hasFolders) {
      return [...templates];
    }

    const assignmentById = new Map(
      folderAssignments.map((assignment) => [assignment.templateId, assignment])
    );
    return templates.map((template) => {
      const assignment = assignmentById.get(template.id);
      return {
        ...template,
        folderId: assignment?.folderId,
        folderOrder: assignment?.folderOrder,
      };
    });
  }, [folderAssignments, hasFolders, templates]);

  const { sections, unplanned } = useMemo(
    () =>
      groupTemplatesByPlan(
        showPlanSections ? visiblePlans : [],
        memberships,
        folderTemplates.filter(
          (template) => activeFilter === 'all' || isArchived || template.type === activeFilter
        ),
        searchQuery
      ),
    [
      activeFilter,
      folderTemplates,
      isArchived,
      memberships,
      searchQuery,
      showPlanSections,
      visiblePlans,
    ]
  );

  const searchResults = useMemo(
    () => [
      ...sections.flatMap((section) =>
        section.workouts.map(({ template }) => ({ plan: section.plan, template }))
      ),
      ...unplanned.map((template) => ({ plan: undefined, template })),
    ],
    [sections, unplanned]
  );
  const folderNames = useMemo(
    () => new Map(folders.map((folder) => [folder.id, folder.name])),
    [folders]
  );
  const folderLabel = (template: { folderId?: string }) =>
    template.folderId && folderNames.has(template.folderId)
      ? (folderNames.get(template.folderId) as string)
      : t('workouts.folders.noFolder');
  const archivedPlans = isArchived ? visiblePlans : [];
  const resultCount = searchResults.length + archivedPlans.length;
  const createWorkoutButton =
    templates.length > 0 ? (
      <ListAddButton label={t('workouts.createTemplate.title')} onPress={onCreateWorkout} />
    ) : null;
  const renderPlanCard = (plan: WorkoutPlanSummary) => (
    <GenericCard key={plan.id} variant="flat">
      <View className="flex-row items-center gap-3 p-4" testID={`plan-card-${plan.id}`}>
        <View className="min-w-0 flex-1">
          <Text
            className="text-base font-semibold text-text-primary"
            style={displayFont}
            numberOfLines={1}
          >
            {plan.name}
          </Text>
          <Text className="mt-1 text-xs text-text-secondary" numberOfLines={1}>
            {t('common.joinDot', {
              first: t('workouts.plans.title'),
              second: t(`workouts.plans.cycleType.${plan.cycleType}`),
            })}
          </Text>
        </View>
        <MenuButton
          accessibilityLabel={t('common.a11y.moreOptions')}
          onPress={() => onOpenPlanMenu(plan.id)}
          size="sm"
        />
      </View>
    </GenericCard>
  );
  const renderFolderList = () => {
    const visibleTemplateIds = new Set(
      folderTemplates
        .filter(
          (template) => activeFilter === 'all' || isArchived || template.type === activeFilter
        )
        .map((template) => template.id)
    );
    const folderPlanIdFor = (templateId: string) => folderPlanIdByTemplate.get(templateId);
    return (
      <RoutineFolderList
        folders={folders}
        templates={folderTemplates}
        visibleTemplateIds={visibleTemplateIds}
        showEmptyFolders={activeFilter === 'all'}
        allowFolderDrag={activeFilter === 'all'}
        collapsedFolderIds={collapsedFolderIds}
        onToggleFolder={onToggleFolder}
        onOpenFolderMenu={onOpenFolderMenu}
        onPreviewWorkout={(templateId) => {
          const planId = folderPlanIdFor(templateId);
          if (planId) {
            onPreviewWorkout(templateId, planId);
          } else {
            onPreviewWorkout(templateId);
          }
        }}
        onOpenWorkoutMenu={(templateId, workoutName) => {
          const planId = folderPlanIdFor(templateId);
          if (planId) {
            onOpenWorkoutMenu(templateId, workoutName, planId);
          } else {
            onOpenWorkoutMenu(templateId, workoutName);
          }
        }}
        onMoveRoutine={onMoveRoutine}
        onMoveFolder={onMoveFolder}
        onCreateFolder={onCreateFolder}
      />
    );
  };

  if (error) {
    return (
      <ErrorStateCard
        icon={WifiOff}
        title={t('errors.connectionTimeout.title')}
        description={t('errors.connectionTimeout.description')}
        buttonLabel={t('errors.connectionTimeout.tryAgain')}
        onButtonPress={() => {}}
      />
    );
  }

  if (isLoading) {
    return <WorkoutLibrarySkeleton />;
  }

  if (resultCount === 0) {
    if (hasFolders && activeFilter === 'all' && !hasSearchQuery) {
      return (
        <>
          {renderFolderList()}
          <EmptyStateCard
            icon={Dumbbell}
            bare
            title={t('emptyStates.workouts.title')}
            description={t('emptyStates.workouts.description')}
            buttonLabel={t('emptyStates.workouts.buttonLabel')}
            buttonVariant="gradientCta"
            onButtonPress={onCreateWorkout}
          />
          {createWorkoutButton}
        </>
      );
    }

    return (
      <>
        {hasSearchQuery ? (
          <EmptyStateCard
            icon={Search}
            title={t('workouts.noSearchResults')}
            description={t('workouts.noSearchResultsDescription', { query: searchQuery })}
            buttonLabel={t('workouts.noSearchResultsButtonLabel')}
            onButtonPress={onClearSearch}
          />
        ) : (
          <EmptyStateCard
            icon={Dumbbell}
            bare
            title={t('emptyStates.workouts.title')}
            description={t('emptyStates.workouts.description')}
            buttonLabel={t('emptyStates.workouts.buttonLabel')}
            buttonVariant="gradientCta"
            onButtonPress={onCreateWorkout}
          />
        )}
        {createWorkoutButton}
      </>
    );
  }

  if (hasFolders && !hasSearchQuery) {
    return (
      <>
        {renderFolderList()}
        {activePlans.length > 0 ? (
          <View style={{ gap: theme.spacing.gap.base }}>{activePlans.map(renderPlanCard)}</View>
        ) : null}
        {createWorkoutButton}
      </>
    );
  }

  if (!showPlanSections || hasSearchQuery) {
    return (
      <>
        <AnimatedContent style={{ gap: theme.spacing.gap.base }}>
          {archivedPlans.map(renderPlanCard)}
          {searchResults.map(({ template, plan }) => {
            const planId = plan?.id ?? folderPlanIdByTemplate.get(template.id);
            return (
              <View key={`${plan?.id ?? 'unplanned'}:${template.id}`} className="gap-2">
                {hasSearchQuery && showPlanSections ? (
                  <Text className="self-start rounded-tag bg-accent-primary/10 px-2 py-1 text-xs font-medium text-text-accent">
                    {plan?.name ?? t('workouts.plans.unplanned')}
                  </Text>
                ) : null}
                {hasSearchQuery && hasFolders ? (
                  <Text className="self-start rounded-tag bg-accent-primary/10 px-2 py-1 text-xs font-medium text-text-accent">
                    {folderLabel(template)}
                  </Text>
                ) : null}
                <WorkoutCard
                  name={template.name}
                  lastCompleted={template.lastCompleted}
                  lastCompletedTimestamp={template.lastCompletedTimestamp}
                  exerciseCount={template.exerciseCount}
                  duration={template.duration}
                  icon={template.icon}
                  variant="standard"
                  onStart={() => onStartWorkout(template.id, planId)}
                  onPress={() => onPreviewWorkout(template.id, planId)}
                  onArchive={
                    activeFilter === 'archived' ? undefined : () => onArchiveWorkout(template.id)
                  }
                  onUnarchive={
                    activeFilter === 'archived' ? () => onUnarchiveWorkout(template.id) : undefined
                  }
                  onMore={() => onOpenWorkoutMenu(template.id, template.name, planId)}
                />
              </View>
            );
          })}
        </AnimatedContent>
        {createWorkoutButton}
      </>
    );
  }

  return (
    <>
      <AnimatedContent style={{ gap: theme.spacing.gap.base }}>
        {sections.map((section) => (
          <WorkoutPlanSection
            key={section.plan.id}
            section={section}
            isOpen={openAccordions[section.plan.id] ?? true}
            onToggle={() => onToggleAccordion(section.plan.id)}
            onPlanMenu={() => onOpenPlanMenu(section.plan.id)}
            onStartWorkout={(templateId, planId) => onStartWorkout(templateId, planId)}
            onPreviewWorkout={onPreviewWorkout}
            onWorkoutMenu={onOpenWorkoutMenu}
          />
        ))}
        {unplanned.length > 0 ? (
          <Accordion
            title={t('workouts.plans.unplanned')}
            count={unplanned.length}
            isOpen={openAccordions.unplanned ?? true}
            onToggle={() => onToggleAccordion('unplanned')}
            maxHeight={Math.max(480, unplanned.length * 240 + 80)}
          >
            <View className="gap-4 p-4">
              {unplanned.map((template) => (
                <WorkoutCard
                  key={template.id}
                  name={template.name}
                  lastCompleted={template.lastCompleted}
                  lastCompletedTimestamp={template.lastCompletedTimestamp}
                  exerciseCount={template.exerciseCount}
                  duration={template.duration}
                  icon={template.icon}
                  variant="standard"
                  onStart={() => onStartWorkout(template.id)}
                  onPress={() => onPreviewWorkout(template.id)}
                  onMore={() => onOpenWorkoutMenu(template.id, template.name)}
                />
              ))}
            </View>
          </Accordion>
        ) : null}
      </AnimatedContent>

      {createWorkoutButton}
    </>
  );
}
