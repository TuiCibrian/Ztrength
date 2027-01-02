jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { MAX_QUERY_IDS } from '@/database/queryByIds';
import { database } from '@/database/database-instance';
import HealthActivityDecision from '@/database/models/HealthActivityDecision';
import { HealthActivityDecisionService } from '@/database/services/HealthActivityDecisionService';

describe('HealthActivityDecisionService.findLiveBySourceIds', () => {
  it('chunks large source id lists and leaves out deleted decisions', async () => {
    const count = 5;
    await database.write(async () => {
      for (let index = 0; index < count; index += 1) {
        await database.get<HealthActivityDecision>('health_activity_decisions').create((record) => {
          record.sourceRecordId = `source-${index}`;
          record.decision = 'added';
          record.workoutId = `workout-${index}`;
          record.createdAt = index;
          record.updatedAt = index;
        });
      }
    });
    const deleted = await HealthActivityDecisionService.record({
      sourceRecordId: 'source-deleted',
      decision: 'dismissed',
    });
    await database.write(async () => {
      await deleted.update((record) => {
        record.deletedAt = Date.now();
      });
    });

    const ids = Array.from({ length: MAX_QUERY_IDS + 50 }, (_, index) =>
      index < count
        ? `source-${index}`
        : index === MAX_QUERY_IDS
          ? 'source-deleted'
          : `other-${index}`
    );
    const getSpy = jest.spyOn(database, 'get');

    const rows = await HealthActivityDecisionService.findLiveBySourceIds(ids);

    expect(rows).toHaveLength(count);
    expect(rows.map((row) => row.sourceRecordId)).toEqual([
      'source-0',
      'source-1',
      'source-2',
      'source-3',
      'source-4',
    ]);
    expect(
      getSpy.mock.calls.filter(([table]) => table === 'health_activity_decisions')
    ).toHaveLength(2);
    getSpy.mockRestore();
  });
});
