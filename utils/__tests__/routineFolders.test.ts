import {
  anchorIndexInTargetFolder,
  computeFolderMove,
  computeRoutineMove,
  type DropSectionGeometry,
  groupTemplatesByFolder,
  parseCollapsedFolderIds,
  resolveFolderDropIndex,
  resolveRoutineDropTarget,
  routineDropLinePlacement,
  routineIdsInFolder,
  type RoutineFolderInfo,
  type RoutineFolderTemplate,
} from '@/utils/routineFolders';

const folders: RoutineFolderInfo[] = [
  { id: 'home', name: 'Home', orderIndex: 1 },
  { id: 'winter', name: 'Winter', orderIndex: 0 },
];

type Item = RoutineFolderTemplate & { name: string };

const templates: Item[] = [
  { id: 'a', name: 'A', folderId: 'winter', folderOrder: 1 },
  { id: 'b', name: 'B', folderId: 'winter', folderOrder: 0 },
  { id: 'c', name: 'C', folderId: 'home' },
  { id: 'd', name: 'D' },
  { id: 'e', name: 'E', folderId: 'missing', folderOrder: 0 },
];

describe('groupTemplatesByFolder', () => {
  it('orders folders by their order and routines by folder order with unset last', () => {
    const { sections, unfiled } = groupTemplatesByFolder(folders, [
      ...templates,
      { id: 'c2', name: 'C2', folderId: 'home', folderOrder: 0 },
    ]);

    expect(sections.map((section) => section.folder.id)).toEqual(['winter', 'home']);
    expect(sections[0].templates.map((item) => item.id)).toEqual(['b', 'a']);
    expect(sections[1].templates.map((item) => item.id)).toEqual(['c2', 'c']);
    expect(unfiled.map((item) => item.id)).toEqual(['e', 'd']);
  });

  it('keeps empty folders as sections and sends a dangling folder to No folder', () => {
    const { sections, unfiled } = groupTemplatesByFolder(folders, [templates[4]]);

    expect(sections.map((section) => section.templates)).toEqual([[], []]);
    expect(unfiled.map((item) => item.id)).toEqual(['e']);
  });

  it('lists routine ids in a folder without one excluded routine', () => {
    expect(routineIdsInFolder(folders, templates, 'winter')).toEqual(['b', 'a']);
    expect(routineIdsInFolder(folders, templates, 'winter', 'b')).toEqual(['a']);
    expect(routineIdsInFolder(folders, templates, null)).toEqual(['e', 'd']);
    expect(routineIdsInFolder(folders, templates, 'home', 'c')).toEqual([]);
  });
});

describe('computeRoutineMove', () => {
  it('reorders inside one folder and renumbers only that folder', () => {
    const updates = computeRoutineMove(folders, templates, 'a', 'winter', 0);

    expect(updates).toEqual([
      { templateId: 'a', folderId: 'winter', folderOrder: 0 },
      { templateId: 'b', folderId: 'winter', folderOrder: 1 },
    ]);
  });

  it('moves between two folders, renumbering both', () => {
    const updates = computeRoutineMove(folders, templates, 'b', 'home', 0);

    expect(updates).toEqual([
      { templateId: 'a', folderId: 'winter', folderOrder: 0 },
      { templateId: 'b', folderId: 'home', folderOrder: 0 },
      { templateId: 'c', folderId: 'home', folderOrder: 1 },
    ]);
  });

  it('moves to No folder and appends beyond the end', () => {
    const updates = computeRoutineMove(folders, templates, 'c', null, Number.MAX_SAFE_INTEGER);

    expect(updates).toEqual([
      { templateId: 'e', folderId: null, folderOrder: 0 },
      { templateId: 'd', folderId: null, folderOrder: 1 },
      { templateId: 'c', folderId: null, folderOrder: 2 },
    ]);
  });

  it('clamps a negative index and treats an unknown folder as No folder', () => {
    const updates = computeRoutineMove(folders, templates, 'a', 'deleted', -5);

    expect(updates).toEqual([
      { templateId: 'b', folderId: 'winter', folderOrder: 0 },
      { templateId: 'a', folderId: null, folderOrder: 0 },
      { templateId: 'e', folderId: null, folderOrder: 1 },
      { templateId: 'd', folderId: null, folderOrder: 2 },
    ]);
  });

  it('ignores an unknown routine', () => {
    expect(computeRoutineMove(folders, templates, 'missing', 'home', 0)).toEqual([]);
  });
});

describe('computeFolderMove', () => {
  it('moves a folder to the requested index among the remaining folders', () => {
    expect(computeFolderMove(folders, 'winter', 1)).toEqual(['home', 'winter']);
    expect(computeFolderMove(folders, 'home', 0)).toEqual(['home', 'winter']);
    expect(computeFolderMove(folders, 'winter', 0)).toEqual(['winter', 'home']);
  });

  it('clamps out of range indexes and ignores an unknown folder', () => {
    expect(computeFolderMove(folders, 'home', Number.MAX_SAFE_INTEGER)).toEqual(['winter', 'home']);
    expect(computeFolderMove(folders, 'home', -1)).toEqual(['home', 'winter']);
    expect(computeFolderMove(folders, 'missing', 0)).toEqual(['winter', 'home']);
  });
});

describe('anchorIndexInTargetFolder', () => {
  const full = ['a', 'b', 'c', 'd'];

  it('places the routine before the anchor routine even with hidden routines', () => {
    expect(anchorIndexInTargetFolder(full, ['a', 'c'], 'x', 0)).toBe(0);
    expect(anchorIndexInTargetFolder(full, ['a', 'c'], 'x', 1)).toBe(2);
    expect(anchorIndexInTargetFolder(full, ['a', 'c'], 'x', 2)).toBe(4);
  });

  it('excludes the dragged routine from both lists', () => {
    expect(anchorIndexInTargetFolder(full, ['a', 'c', 'd'], 'a', 0)).toBe(1);
    expect(anchorIndexInTargetFolder(full, ['a', 'c', 'd'], 'a', 1)).toBe(2);
  });
});

const sectionGeometry: DropSectionGeometry[] = [
  {
    key: 'winter',
    folderId: 'winter',
    top: 0,
    height: 200,
    collapsed: false,
    rows: [
      { id: 'a', top: 50, height: 40 },
      { id: 'b', top: 90, height: 40 },
    ],
  },
  { key: 'home', folderId: 'home', top: 220, height: 120, collapsed: true, rows: [] },
  {
    key: '__no_folder__',
    folderId: null,
    top: 360,
    height: 100,
    collapsed: false,
    rows: [{ id: 'c', top: 400, height: 40 }],
  },
];

describe('resolveRoutineDropTarget', () => {
  it('picks the insertion index by row centers inside an open folder', () => {
    expect(resolveRoutineDropTarget(sectionGeometry, 55, 'c')).toEqual({
      folderId: 'winter',
      index: 0,
    });
    expect(resolveRoutineDropTarget(sectionGeometry, 120, 'c')).toEqual({
      folderId: 'winter',
      index: 2,
    });
  });

  it('ignores the dragged row when measuring its own folder', () => {
    expect(resolveRoutineDropTarget(sectionGeometry, 95, 'a')).toEqual({
      folderId: 'winter',
      index: 0,
    });
    expect(resolveRoutineDropTarget(sectionGeometry, 130, 'a')).toEqual({
      folderId: 'winter',
      index: 1,
    });
  });

  it('targets a collapsed folder as its end and No folder as its insertion point', () => {
    expect(resolveRoutineDropTarget(sectionGeometry, 260, 'c')).toEqual({
      folderId: 'home',
      index: 0,
    });
    expect(resolveRoutineDropTarget(sectionGeometry, 410, 'a')).toEqual({
      folderId: null,
      index: 0,
    });
    expect(resolveRoutineDropTarget(sectionGeometry, 450, 'a')).toEqual({
      folderId: null,
      index: 1,
    });
  });

  it('chooses the nearest section in a gap and returns null without geometry', () => {
    expect(resolveRoutineDropTarget(sectionGeometry, 215, 'c')).toEqual({
      folderId: 'home',
      index: 0,
    });
    expect(resolveRoutineDropTarget([], 100, 'a')).toBeNull();
  });
});

describe('routineDropLinePlacement', () => {
  it('places the line at the gap among the remaining rows when dragging down in one folder', () => {
    const ids = ['a', 'b', 'c'];
    expect(routineDropLinePlacement(ids, 'a', 1)).toEqual({ kind: 'before', templateId: 'c' });
    expect(routineDropLinePlacement(ids, 'a', 2)).toEqual({ kind: 'after' });
    expect(routineDropLinePlacement(ids, 'b', 1)).toEqual({ kind: 'before', templateId: 'c' });
    expect(routineDropLinePlacement(ids, 'c', 0)).toEqual({ kind: 'before', templateId: 'a' });
  });

  it('keeps the same row order for another folder and hides the line without an index', () => {
    const ids = ['a', 'b', 'c'];
    expect(routineDropLinePlacement(ids, 'x', 0)).toEqual({ kind: 'before', templateId: 'a' });
    expect(routineDropLinePlacement(ids, 'x', 3)).toEqual({ kind: 'after' });
    expect(routineDropLinePlacement(['a'], 'a', 0)).toEqual({ kind: 'after' });
    expect(routineDropLinePlacement(ids, 'a', -1)).toBeNull();
  });
});

describe('resolveFolderDropIndex', () => {
  const cards = [
    { id: 'winter', top: 0, height: 100 },
    { id: 'home', top: 120, height: 100 },
    { id: 'other', top: 240, height: 100 },
  ];

  it('counts remaining folder centers above the pointer', () => {
    expect(resolveFolderDropIndex(cards, 140, 'home')).toBe(1);
    expect(resolveFolderDropIndex(cards, 300, 'home')).toBe(2);
    expect(resolveFolderDropIndex(cards, 20, 'home')).toBe(0);
  });

  it('excludes the dragged folder from the result', () => {
    expect(resolveFolderDropIndex(cards, 250, 'winter')).toBe(1);
    expect(resolveFolderDropIndex(cards, 350, 'winter')).toBe(2);
  });
});

describe('parseCollapsedFolderIds', () => {
  it('keeps unique string ids and tolerates broken stored data', () => {
    expect(parseCollapsedFolderIds('["a","b","a",2,null]')).toEqual(['a', 'b']);
    expect(parseCollapsedFolderIds('not-json')).toEqual([]);
    expect(parseCollapsedFolderIds('{"a":1}')).toEqual([]);
    expect(parseCollapsedFolderIds(null)).toEqual([]);
  });
});
