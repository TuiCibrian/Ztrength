import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import HealthActivityDecision, {
  type HealthActivityDecisionType,
} from '@/database/models/HealthActivityDecision';
import { fetchByIds } from '@/database/queryByIds';

export type RecordHealthActivityDecisionInput = {
  sourceRecordId: string;
  decision: HealthActivityDecisionType;
  workoutId?: string | null;
};

function assertDecision(value: unknown): HealthActivityDecisionType {
  if (value !== 'added' && value !== 'dismissed') {
    throw new Error('Invalid health activity decision');
  }

  return value;
}

function normalizeSourceRecordId(value: string): string {
  const id = value.trim();
  if (!id) {
    throw new Error('A health activity decision needs a source record id');
  }

  return id;
}

export class HealthActivityDecisionService {
  static async findLive(sourceRecordId: string): Promise<HealthActivityDecision | null> {
    const [row] = await database
      .get<HealthActivityDecision>('health_activity_decisions')
      .query(
        Q.where('source_record_id', sourceRecordId),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('created_at', Q.asc)
      )
      .fetch();
    return row ?? null;
  }

  static async findLiveBySourceIds(
    sourceRecordIds: readonly string[]
  ): Promise<HealthActivityDecision[]> {
    if (sourceRecordIds.length === 0) {
      return [];
    }

    const rows = await fetchByIds<HealthActivityDecision>(
      'health_activity_decisions',
      'source_record_id',
      sourceRecordIds,
      Q.where('deleted_at', Q.eq(null)),
      Q.sortBy('created_at', Q.asc)
    );

    return rows.sort((a, b) => a.createdAt - b.createdAt);
  }

  static async listLive(): Promise<HealthActivityDecision[]> {
    return database
      .get<HealthActivityDecision>('health_activity_decisions')
      .query(Q.where('deleted_at', Q.eq(null)), Q.sortBy('created_at', Q.asc))
      .fetch();
  }

  static async record(input: RecordHealthActivityDecisionInput): Promise<HealthActivityDecision> {
    const sourceRecordId = normalizeSourceRecordId(input.sourceRecordId);
    const decision = assertDecision(input.decision);
    const workoutId = decision === 'added' && input.workoutId ? input.workoutId : undefined;

    return database.write(async (writer) => {
      const rows = await database
        .get<HealthActivityDecision>('health_activity_decisions')
        .query(Q.where('source_record_id', sourceRecordId), Q.sortBy('created_at', Q.asc))
        .fetch();
      const [existing, ...duplicates] = rows;
      const now = Date.now();

      if (existing) {
        await existing.update((record) => {
          record.decision = decision;
          record.workoutId = workoutId;
          record.deletedAt = undefined;
          record.updatedAt = now;
        });

        for (const duplicate of duplicates) {
          if (!duplicate.deletedAt) {
            await writer.callWriter(() => duplicate.markAsDeleted());
          }
        }

        return existing;
      }

      return database.get<HealthActivityDecision>('health_activity_decisions').create((record) => {
        record.sourceRecordId = sourceRecordId;
        record.decision = decision;
        record.workoutId = workoutId;
        record.createdAt = now;
        record.updatedAt = now;
      });
    });
  }
}
