export type FastingRecord = {
  planId?: string;
  targetMinutes: number;
  startedAt: number;
  endedAt?: number | null;
  timezone?: string | null;
};
