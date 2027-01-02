jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import type Fast from '@/database/models/Fast';
import { FastingService } from '@/database/services/FastingService';

const START = new Date(2026, 5, 10, 21, 0, 0).getTime();

describe('FastingService', () => {
  it('keeps at most one open fast, checked inside the writer', async () => {
    const results = await Promise.allSettled([
      FastingService.start({ planId: '16_8', startedAt: START, timezone: '+02:00' }),
      FastingService.start({ planId: '14_10', startedAt: START, timezone: '+02:00' }),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    const active = await FastingService.getActive();
    expect(active).toMatchObject({
      planId: expect.stringMatching(/^(16_8|14_10)$/),
      targetMinutes: expect.any(Number),
      timezone: '+02:00',
    });
    expect(active?.endedAt ?? null).toBeNull();
    expect(await databaseLiveFastCount()).toBe(1);
    await expect(
      FastingService.start({ planId: '16_8', startedAt: START + 1, timezone: '+02:00' })
    ).rejects.toThrow('open fast');
  });

  it('finishes, corrects the start, deletes by stamping deleted_at and lists history', async () => {
    const fast = await FastingService.start({
      planId: '16_8',
      startedAt: START,
      timezone: '+02:00',
    });
    expect(fast.targetMinutes).toBe(960);

    const finished = await FastingService.finish(fast.id, START + 16 * 60 * 60 * 1000);
    expect(finished.endedAt).toBe(START + 16 * 60 * 60 * 1000);
    expect(await FastingService.getActive()).toBeNull();
    await expect(FastingService.finish(fast.id, START + 17 * 60 * 60 * 1000)).rejects.toThrow(
      'already finished'
    );

    const corrected = await FastingService.updateStart(fast.id, START - 30 * 60 * 1000, '+02:00');
    expect(corrected.startedAt).toBe(START - 30 * 60 * 1000);
    await expect(FastingService.updateStart(fast.id, START + 20 * 60 * 60 * 1000)).rejects.toThrow(
      'before it starts'
    );

    const active = await FastingService.start({
      planId: '12_12',
      startedAt: START + 24 * 60 * 60 * 1000,
      timezone: '+02:00',
    });
    const ended = await FastingService.finishActive(START + 25 * 60 * 60 * 1000);
    expect(ended.id).toBe(active.id);
    await expect(FastingService.finishActive()).rejects.toThrow('no open fast');

    await FastingService.delete(fast.id);
    expect((await FastingService.listHistory()).map((row) => row.id)).toEqual([active.id]);
    expect(await FastingService.getById(fast.id)).toBeNull();
    await expect(FastingService.delete(fast.id)).resolves.toBeUndefined();
    const raw = await databaseRawFast(fast.id);
    expect(raw.deleted_at).toBeGreaterThan(0);
  });

  it('rejects unknown plans and invalid start or target values', async () => {
    await expect(FastingService.start({ planId: 'unknown' })).rejects.toThrow('valid fasting plan');
    await expect(FastingService.start({ planId: '16_8', targetMinutes: 5 })).rejects.toThrow(
      'Invalid fast target'
    );
    await expect(FastingService.start({ planId: '16_8', startedAt: Number.NaN })).rejects.toThrow(
      'Invalid fast start time'
    );
  });

  it('refuses future times and overlaps inside the writer for starts and finishes', async () => {
    const now = Date.now();
    const base = now - 72 * 60 * 60 * 1000;

    await expect(
      FastingService.start({ planId: '16_8', startedAt: now + 60_000 })
    ).rejects.toMatchObject({ code: 'FUTURE_TIME' });

    const first = await FastingService.start({
      planId: '16_8',
      startedAt: base,
      timezone: '+00:00',
    });
    await expect(FastingService.finish(first.id, now + 60_000)).rejects.toMatchObject({
      code: 'FUTURE_TIME',
    });
    const finishedFirst = await FastingService.finish(first.id, base + 8 * 60 * 60 * 1000);
    expect(finishedFirst.endedAt).toBe(base + 8 * 60 * 60 * 1000);

    await expect(
      FastingService.start({ planId: '12_12', startedAt: base + 4 * 60 * 60 * 1000 })
    ).rejects.toMatchObject({ code: 'OVERLAP' });

    const second = await FastingService.start({
      planId: '12_12',
      startedAt: base + 9 * 60 * 60 * 1000,
      timezone: '+00:00',
    });
    await expect(FastingService.finish(second.id, now + 60_000)).rejects.toMatchObject({
      code: 'FUTURE_TIME',
    });
    await FastingService.finish(second.id, base + 11 * 60 * 60 * 1000);

    await expect(
      FastingService.updateEnd(first.id, base + 9 * 60 * 60 * 1000 + 60_000)
    ).rejects.toMatchObject({ code: 'OVERLAP' });
    await expect(
      FastingService.updateStart(second.id, base + 7 * 60 * 60 * 1000, '+00:00')
    ).rejects.toMatchObject({ code: 'OVERLAP' });
    await expect(
      FastingService.updateFinishedRange(
        first.id,
        base - 60 * 60 * 1000,
        base + 9 * 60 * 60 * 1000 + 30 * 60 * 1000
      )
    ).rejects.toMatchObject({ code: 'OVERLAP' });

    const adjacent = await FastingService.start({
      planId: '14_10',
      startedAt: base + 11 * 60 * 60 * 1000,
      timezone: '+00:00',
    });
    expect(adjacent.endedAt ?? null).toBeNull();
    await FastingService.finish(adjacent.id, base + 12 * 60 * 60 * 1000);
  });

  it('edits the end and both bounds of a finished fast, and restores a deleted fast', async () => {
    const now = Date.now();
    const base = now - 48 * 60 * 60 * 1000;
    const fast = await FastingService.start({
      planId: '16_8',
      startedAt: base,
      timezone: '+00:00',
    });

    await expect(
      FastingService.updateEnd(fast.id, base + 4 * 60 * 60 * 1000)
    ).rejects.toMatchObject({ code: 'NOT_FINISHED' });
    await expect(
      FastingService.updateFinishedRange(fast.id, base, base + 4 * 60 * 60 * 1000)
    ).rejects.toMatchObject({ code: 'NOT_FINISHED' });

    await FastingService.finish(fast.id, base + 8 * 60 * 60 * 1000);
    await expect(FastingService.updateStart(fast.id, now + 60_000, '+00:00')).rejects.toMatchObject(
      { code: 'FUTURE_TIME' }
    );
    await expect(FastingService.updateEnd(fast.id, base - 1000)).rejects.toMatchObject({
      code: 'END_BEFORE_START',
    });
    await expect(FastingService.updateEnd(fast.id, now + 60_000)).rejects.toMatchObject({
      code: 'FUTURE_TIME',
    });
    await expect(
      FastingService.updateFinishedRange(
        fast.id,
        base + 10 * 60 * 60 * 1000,
        base + 9 * 60 * 60 * 1000
      )
    ).rejects.toMatchObject({ code: 'END_BEFORE_START' });

    const ended = await FastingService.updateEnd(fast.id, base + 9 * 60 * 60 * 1000);
    expect(ended.endedAt).toBe(base + 9 * 60 * 60 * 1000);

    const ranged = await FastingService.updateFinishedRange(
      fast.id,
      base - 60 * 60 * 1000,
      base + 10 * 60 * 60 * 1000,
      '+02:00'
    );
    expect(ranged.startedAt).toBe(base - 60 * 60 * 1000);
    expect(ranged.endedAt).toBe(base + 10 * 60 * 60 * 1000);
    expect(ranged.timezone).toBe('+02:00');

    await FastingService.delete(fast.id);
    expect(await FastingService.getById(fast.id)).toBeNull();
    const restored = await FastingService.restore(fast.id);
    expect(restored.id).toBe(fast.id);
    expect((await FastingService.listHistory()).map((row) => row.id)).toEqual([fast.id]);
    await expect(
      FastingService.updateEnd(fast.id, base + 10 * 60 * 60 * 1000 + 1000)
    ).resolves.toMatchObject({ endedAt: base + 10 * 60 * 60 * 1000 + 1000 });
  });

  it('checks overlap, open fasts and targets again when restoring', async () => {
    const now = Date.now();
    const base = now - 72 * 60 * 60 * 1000;
    const hour = 60 * 60 * 1000;

    const first = await FastingService.start({
      planId: '16_8',
      startedAt: base,
      timezone: '+00:00',
    });
    await FastingService.finish(first.id, base + 8 * hour);
    await FastingService.delete(first.id);

    const overlapping = await FastingService.start({
      planId: '12_12',
      startedAt: base + 2 * hour,
      timezone: '+00:00',
    });
    await FastingService.finish(overlapping.id, base + 10 * hour);
    await expect(FastingService.restore(first.id)).rejects.toMatchObject({ code: 'OVERLAP' });
    expect(await FastingService.getById(first.id)).toBeNull();
    await FastingService.delete(overlapping.id);

    const openA = await FastingService.start({
      planId: '16_8',
      startedAt: base + 20 * hour,
      timezone: '+00:00',
    });
    await FastingService.delete(openA.id);
    const openB = await FastingService.start({
      planId: '16_8',
      startedAt: base + 26 * hour,
      timezone: '+00:00',
    });
    await expect(FastingService.restore(openA.id)).rejects.toMatchObject({ code: 'OPEN_FAST' });
    await FastingService.finish(openB.id, base + 27 * hour);

    const corrupt = await FastingService.start({
      planId: '16_8',
      startedAt: base + 40 * hour,
      timezone: '+00:00',
    });
    await FastingService.finish(corrupt.id, base + 41 * hour);
    await database.write(() =>
      corrupt.update((record) => {
        record.targetMinutes = 5;
      })
    );
    await FastingService.delete(corrupt.id);
    await expect(FastingService.restore(corrupt.id)).rejects.toMatchObject({
      code: 'INVALID_TARGET',
    });
    expect(await FastingService.getById(corrupt.id)).toBeNull();
  });
});

async function databaseLiveFastCount() {
  const rows = await (
    await import('@/database/database-instance')
  ).database
    .get<Fast>('fasts')
    .query()
    .fetch();
  return rows.length;
}

async function databaseRawFast(id: string) {
  const rows = await (
    await import('@/database/database-instance')
  ).database
    .get('fasts')
    .query()
    .unsafeFetchRaw();
  return rows.find((row: any) => row.id === id);
}
