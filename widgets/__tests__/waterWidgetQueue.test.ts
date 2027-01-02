import { WaterContainerService } from '@/database/services/WaterContainerService';

import {
  clearWaterWidgetQueue,
  drainWaterWidgetQueue,
  parseWaterWidgetTap,
  WATER_WIDGET_TAPS_DIRECTORY,
} from '../waterWidgetQueue';

const mockLogs = new Map<string, Record<string, unknown>>();
const mockCreate = jest.fn();
const mockFind = jest.fn();
const mockWrite = jest.fn();

jest.mock('expo-file-system', () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = parts
        .map((part) => (typeof part === 'string' ? part : (part as { uri: string }).uri))
        .join('/');
    }
    get name() {
      return this.uri.split('/').pop() ?? '';
    }
    get exists() {
      return files.has(this.uri);
    }
    async text() {
      const value = files.get(this.uri);
      if (value === undefined) {
        throw new Error('missing file');
      }
      return value;
    }
    delete() {
      files.delete(this.uri);
    }
  }
  class Directory {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = parts
        .map((part) => (typeof part === 'string' ? part : (part as { uri: string }).uri))
        .join('/');
    }
    get exists() {
      for (const key of files.keys()) {
        if (key.startsWith(`${this.uri}/`)) {
          return true;
        }
      }
      return false;
    }
    list() {
      return [...files.keys()]
        .filter(
          (key) => key.startsWith(`${this.uri}/`) && !key.slice(this.uri.length + 1).includes('/')
        )
        .map((key) => new File(key));
    }
    delete() {
      for (const key of [...files.keys()]) {
        if (key.startsWith(`${this.uri}/`)) {
          files.delete(key);
        }
      }
    }
  }
  return { Directory, File, __files: files };
});

jest.mock('@/database/database-instance', () => ({
  database: {
    write: (work: () => Promise<unknown>) => mockWrite(work),
    get: () => ({
      find: (...args: unknown[]) => mockFind(...args),
      create: (...args: unknown[]) => mockCreate(...args),
    }),
  },
}));
jest.mock('@/database/services/WaterContainerService', () => ({
  WaterContainerService: { getById: jest.fn() },
}));

const root = 'file:///widgets';
const tapsDirectory = `${root}/${WATER_WIDGET_TAPS_DIRECTORY}`;

const fakeFiles = () =>
  (jest.requireMock('expo-file-system') as { __files: Map<string, string> }).__files;

function writeTap(name: string, content: string) {
  fakeFiles().set(`${tapsDirectory}/${name}`, content);
}

function tapContent(id: string, loggedAt: number) {
  return JSON.stringify({ id, loggedAt });
}

beforeEach(() => {
  jest.clearAllMocks();
  fakeFiles().clear();
  mockLogs.clear();
  mockWrite.mockImplementation(async (work: () => Promise<unknown>) => work());
  mockFind.mockImplementation(async (id: string) => {
    const existing = mockLogs.get(id);
    if (!existing) {
      throw new Error('not found');
    }
    return existing;
  });
  mockCreate.mockImplementation(async (build: (record: Record<string, unknown>) => void) => {
    const record: Record<string, unknown> = { _raw: {} };
    build(record);
    const raw = record._raw as { id: string };
    mockLogs.set(raw.id, record);
    return record;
  });
  (WaterContainerService.getById as jest.Mock).mockResolvedValue({
    id: 'builtin-glass',
    builtinKey: 'glass',
    name: 'Mine',
    drawing: 'glass',
    amountMl: 300,
    order: 0,
  });
});

describe('parseWaterWidgetTap', () => {
  it('accepts a tap with an id and exact time', () => {
    expect(parseWaterWidgetTap(tapContent('abc-123', 1760000000123.9))).toEqual({
      id: 'abc-123',
      loggedAt: 1760000000123,
    });
    expect(parseWaterWidgetTap('{"id":"a","loggedAt":0}')).toEqual({ id: 'a', loggedAt: 0 });
  });

  it.each([
    'not json',
    '[]',
    '{"loggedAt":1}',
    '{"id":"","loggedAt":1}',
    '{"id":"bad id","loggedAt":1}',
    '{"id":"a"}',
    '{"id":"a","loggedAt":"1"}',
    '{"id":"a","loggedAt":-1}',
    '{"id":"a","loggedAt":null}',
  ])('ignores malformed payload %s', (raw) => {
    expect(parseWaterWidgetTap(raw)).toBeNull();
  });
});

describe('drainWaterWidgetQueue', () => {
  it('stores every tap once in time order with its own offset and glass', async () => {
    const beforeMidnight = new Date(2026, 9, 17, 23, 59, 0).getTime();
    const afterMidnight = new Date(2026, 9, 18, 0, 1, 0).getTime();
    writeTap('z.json', tapContent('late', afterMidnight));
    writeTap('b.json', tapContent('early', beforeMidnight));
    writeTap('broken.json', '{oops');

    await expect(drainWaterWidgetQueue(root)).resolves.toBe(2);

    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect([...mockLogs.keys()]).toEqual(['water-widget-early', 'water-widget-late']);
    expect(mockLogs.get('water-widget-early')).toMatchObject({
      amountMl: 300,
      loggedAt: beforeMidnight,
      containerName: 'Mine',
      containerDrawing: 'glass',
      timezone: expect.stringMatching(/^[+-]\d{2}:\d{2}$/),
    });
    expect(mockLogs.get('water-widget-late')).toMatchObject({
      amountMl: 300,
      loggedAt: afterMidnight,
    });
    expect(fakeFiles().size).toBe(0);

    await expect(drainWaterWidgetQueue(root)).resolves.toBe(0);
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  it('coalesces concurrent drains so a tap is stored exactly once', async () => {
    writeTap('a.json', tapContent('one', 1000));
    let release!: () => void;
    let started!: () => void;
    const startedPromise = new Promise<void>((resolve) => {
      started = resolve;
    });
    mockCreate.mockImplementationOnce((build: (record: Record<string, unknown>) => void) => {
      started();
      return new Promise((resolve) => {
        release = () => {
          const record: Record<string, unknown> = { _raw: {} };
          build(record);
          mockLogs.set((record._raw as { id: string }).id, record);
          resolve(record);
        };
      });
    });

    const first = drainWaterWidgetQueue(root);
    const second = drainWaterWidgetQueue(root);
    expect(second).toBe(first);
    await startedPromise;
    release();
    await expect(first).resolves.toBe(1);
    await expect(second).resolves.toBe(1);
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(fakeFiles().size).toBe(0);
  });

  it('drops a tap whose log already exists instead of storing it twice', async () => {
    mockLogs.set('water-widget-same', { _raw: { id: 'water-widget-same' } });
    writeTap('a.json', tapContent('same', 5000));

    await expect(drainWaterWidgetQueue(root)).resolves.toBe(1);
    expect(mockCreate).not.toHaveBeenCalled();
    expect(fakeFiles().size).toBe(0);
  });

  it('picks up taps that arrive while a drain is running', async () => {
    writeTap('a.json', tapContent('first', 1000));
    let release!: () => void;
    let started!: () => void;
    const startedPromise = new Promise<void>((resolve) => {
      started = resolve;
    });
    mockCreate.mockImplementationOnce((build: (record: Record<string, unknown>) => void) => {
      started();
      return new Promise((resolve) => {
        release = () => {
          const record: Record<string, unknown> = { _raw: {} };
          build(record);
          mockLogs.set((record._raw as { id: string }).id, record);
          resolve(record);
        };
      });
    });

    const draining = drainWaterWidgetQueue(root);
    await startedPromise;
    writeTap('b.json', tapContent('second', 2000));
    release();

    await expect(draining).resolves.toBe(2);
    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect([...mockLogs.keys()]).toEqual(['water-widget-first', 'water-widget-second']);
    expect(fakeFiles().size).toBe(0);
  });

  it('does nothing without a widget directory', async () => {
    await expect(drainWaterWidgetQueue('')).resolves.toBe(0);
    expect(mockCreate).not.toHaveBeenCalled();
  });
});

describe('clearWaterWidgetQueue', () => {
  it('drops pending taps and stops a drain that is already running', async () => {
    writeTap('a.json', tapContent('first', 1000));
    writeTap('b.json', tapContent('second', 2000));
    let release!: () => void;
    let started!: () => void;
    const startedPromise = new Promise<void>((resolve) => {
      started = resolve;
    });
    mockCreate.mockImplementationOnce((build: (record: Record<string, unknown>) => void) => {
      started();
      return new Promise((resolve) => {
        release = () => {
          const record: Record<string, unknown> = { _raw: {} };
          build(record);
          mockLogs.set((record._raw as { id: string }).id, record);
          resolve(record);
        };
      });
    });

    const draining = drainWaterWidgetQueue(root);
    await startedPromise;
    clearWaterWidgetQueue(root);
    release();

    await expect(draining).resolves.toBe(1);
    expect([...mockLogs.keys()]).toEqual(['water-widget-first']);
    expect(fakeFiles().size).toBe(0);
    await expect(drainWaterWidgetQueue(root)).resolves.toBe(0);
  });

  it('deletes queued files and tolerates a missing directory', () => {
    writeTap('a.json', tapContent('a', 1000));
    clearWaterWidgetQueue(root);
    expect(fakeFiles().size).toBe(0);
    expect(() => clearWaterWidgetQueue(root)).not.toThrow();
    expect(() => clearWaterWidgetQueue('')).not.toThrow();
  });
});
