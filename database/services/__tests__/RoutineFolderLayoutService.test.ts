import { database } from '@/database/database-instance';
import { RoutineFolderService } from '@/database/services/RoutineFolderService';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, value: unknown) => ({ field, value })),
    eq: jest.fn((value: unknown) => value),
    oneOf: jest.fn((value: unknown) => value),
    sortBy: jest.fn((field: string, direction: string) => ({ field, direction })),
    asc: 'asc',
    desc: 'desc',
  },
}));

jest.mock('@/database/database-instance', () => ({
  database: {
    get: jest.fn(),
    write: jest.fn(async (callback: (writer: unknown) => Promise<unknown>) =>
      callback({ callWriter: async (run: () => Promise<unknown>) => run() })
    ),
    batch: jest.fn(async () => undefined),
  },
}));

function prepareRecord<T extends Record<string, any>>(record: T) {
  const prepared = { ...record };
  const prepareUpdate = jest.fn((callback: (draft: T) => void) => {
    callback(prepared);
    return prepared;
  });
  return Object.assign(record, { prepareUpdate });
}

const mockDatabase = database as jest.Mocked<typeof database>;

let templateRows: any[] = [];
let folderRows: any[] = [];
let folderById: Record<string, any> = {};

function mockCollections() {
  mockDatabase.get.mockImplementation((table: string) => {
    if (table === 'routine_folders') {
      return {
        query: jest.fn(() => ({ fetch: jest.fn(async () => folderRows) })),
        find: jest.fn(async (id: string) => {
          if (folderById[id]) {
            return folderById[id];
          }
          throw new Error('not found');
        }),
      } as any;
    }

    if (table === 'workout_templates') {
      return {
        query: jest.fn(() => ({ fetch: jest.fn(async () => templateRows) })),
      } as any;
    }

    throw new Error(`Unexpected table ${table}`);
  });
}

describe('RoutineFolderService layout operations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    templateRows = [];
    folderRows = [];
    folderById = {};
    mockCollections();
  });

  it('saves folder assignment and order updates in one batch', async () => {
    const first = prepareRecord({
      id: 't1',
      folderId: 'old',
      folderOrder: 1,
      updatedAt: 0,
    });
    const second = prepareRecord({
      id: 't2',
      folderId: undefined,
      folderOrder: 0,
      updatedAt: 0,
    });
    templateRows = [first, second];

    await RoutineFolderService.saveFolderLayout([
      { templateId: 't1', folderId: null, folderOrder: 3 },
      { templateId: 't2', folderId: 'f1', folderOrder: 0 },
      { templateId: 'unknown', folderId: 'f1', folderOrder: 1 },
    ]);

    expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    const prepared = jest.mocked(mockDatabase.batch).mock.calls[0];
    expect(prepared).toHaveLength(2);
    expect(prepared[0]).toMatchObject({ id: 't1', folderId: undefined, folderOrder: 3 });
    expect(prepared[1]).toMatchObject({ id: 't2', folderId: 'f1', folderOrder: 0 });
    expect(prepared[0].updatedAt).toEqual(expect.any(Number));
  });

  it('does nothing for an empty layout update', async () => {
    await RoutineFolderService.saveFolderLayout([]);

    expect(mockDatabase.write).not.toHaveBeenCalled();
    expect(mockDatabase.batch).not.toHaveBeenCalled();
  });

  it('renumbers folders in the given order and appends omitted folders', async () => {
    const first = prepareRecord({ id: 'a', orderIndex: 2, updatedAt: 0 });
    const second = prepareRecord({ id: 'b', orderIndex: 0, updatedAt: 0 });
    const third = prepareRecord({ id: 'c', orderIndex: 1, updatedAt: 0 });
    folderRows = [first, second, third];

    await RoutineFolderService.saveFolderOrder(['c', 'a', 'missing']);

    const prepared = jest.mocked(mockDatabase.batch).mock.calls[0];
    expect(prepared.map((record: any) => [record.id, record.orderIndex])).toEqual([
      ['c', 0],
      ['a', 1],
      ['b', 2],
    ]);
  });

  it('snapshots a folder with the routines it holds and returns null when missing', async () => {
    folderById = { f1: { id: 'f1', name: 'Winter', orderIndex: 1, deletedAt: undefined } };
    templateRows = [
      { id: 't1', folderOrder: 0 },
      { id: 't2', folderOrder: undefined },
    ];

    await expect(RoutineFolderService.getFolderSnapshot('f1')).resolves.toEqual({
      id: 'f1',
      name: 'Winter',
      orderIndex: 1,
      templates: [
        { templateId: 't1', folderOrder: 0 },
        { templateId: 't2', folderOrder: undefined },
      ],
    });
    await expect(RoutineFolderService.getFolderSnapshot('missing')).resolves.toBeNull();
  });

  it('restores a deleted folder and only the routines that are still unfiled and alive', async () => {
    const folder = prepareRecord({
      id: 'f1',
      name: 'Winter',
      orderIndex: 1,
      deletedAt: 123,
      updatedAt: 123,
    });
    folderById = { f1: folder };
    const first = prepareRecord({
      id: 't1',
      folderId: undefined,
      folderOrder: undefined,
      deletedAt: undefined,
      updatedAt: 0,
    });
    const movedAway = prepareRecord({
      id: 't2',
      folderId: 'other',
      folderOrder: 0,
      deletedAt: undefined,
      updatedAt: 0,
    });
    const deleted = prepareRecord({
      id: 't3',
      folderId: undefined,
      folderOrder: undefined,
      deletedAt: 99,
      updatedAt: 0,
    });
    templateRows = [first, movedAway, deleted];

    await RoutineFolderService.restoreFolder({
      id: 'f1',
      name: 'Winter',
      orderIndex: 1,
      templates: [
        { templateId: 't1', folderOrder: 2 },
        { templateId: 't2', folderOrder: 0 },
        { templateId: 't3', folderOrder: 1 },
      ],
    });

    const prepared = jest.mocked(mockDatabase.batch).mock.calls[0];
    expect(prepared).toHaveLength(2);
    expect(prepared[0]).toMatchObject({
      id: 'f1',
      name: 'Winter',
      orderIndex: 1,
      deletedAt: undefined,
    });
    expect(prepared[1]).toMatchObject({ id: 't1', folderId: 'f1', folderOrder: 2 });
    expect(movedAway.prepareUpdate).not.toHaveBeenCalled();
    expect(deleted.prepareUpdate).not.toHaveBeenCalled();
  });

  it('does not reattach a routine that moved to another folder and back to no folder', async () => {
    const folder = prepareRecord({
      id: 'f1',
      name: 'Winter',
      orderIndex: 1,
      deletedAt: 123,
      updatedAt: 123,
    });
    folderById = { f1: folder };
    const movedBack = prepareRecord({
      id: 't1',
      folderId: undefined,
      folderOrder: 0,
      deletedAt: undefined,
      updatedAt: 456,
    });
    const neverMoved = prepareRecord({
      id: 't2',
      folderId: undefined,
      folderOrder: undefined,
      deletedAt: undefined,
      updatedAt: 123,
    });
    templateRows = [movedBack, neverMoved];

    await RoutineFolderService.restoreFolder({
      id: 'f1',
      name: 'Winter',
      orderIndex: 1,
      templates: [
        { templateId: 't1', folderOrder: 2 },
        { templateId: 't2', folderOrder: 1 },
      ],
    });

    const prepared = jest.mocked(mockDatabase.batch).mock.calls[0];
    expect(prepared).toHaveLength(2);
    expect(movedBack.prepareUpdate).not.toHaveBeenCalled();
    expect(prepared[1]).toMatchObject({ id: 't2', folderId: 'f1', folderOrder: 1 });
  });

  it('does not reattach a routine moved back through the plain folder setter', async () => {
    const folder = prepareRecord({
      id: 'f1',
      name: 'Winter',
      orderIndex: 1,
      deletedAt: 123,
      updatedAt: 123,
    });
    folderById = { f1: folder };
    const movedBack = prepareRecord({
      id: 't1',
      folderId: undefined,
      folderOrder: undefined,
      deletedAt: undefined,
      updatedAt: 456,
    });
    templateRows = [movedBack];

    await RoutineFolderService.restoreFolder({
      id: 'f1',
      name: 'Winter',
      orderIndex: 1,
      templates: [{ templateId: 't1', folderOrder: 2 }],
    });

    const prepared = jest.mocked(mockDatabase.batch).mock.calls[0];
    expect(prepared).toHaveLength(1);
    expect(movedBack.prepareUpdate).not.toHaveBeenCalled();
  });

  it('fails to restore a folder that no longer exists', async () => {
    await expect(
      RoutineFolderService.restoreFolder({
        id: 'missing',
        name: 'Winter',
        orderIndex: 0,
        templates: [],
      })
    ).rejects.toThrow('Routine folder not found');
  });
});
