jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
jest.mock('@/services/notificationReplan', () => ({
  replanTrainingNotifications: jest.fn(),
}));
import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import CustomActivity from '@/database/models/CustomActivity';
import HealthActivityDecision from '@/database/models/HealthActivityDecision';
import UserMetric from '@/database/models/UserMetric';
import WaterContainer from '@/database/models/WaterContainer';
import WaterLog from '@/database/models/WaterLog';
import WorkoutLog from '@/database/models/WorkoutLog';
import { CustomActivityService } from '@/database/services/CustomActivityService';
import { HealthActivityDecisionService } from '@/database/services/HealthActivityDecisionService';
import { WaterContainerService } from '@/database/services/WaterContainerService';
import { WaterService } from '@/database/services/WaterService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { localDayStartMs } from '@/utils/calendarDate';
import { getTimezoneAt } from '@/utils/timezone';
import { BUILT_IN_CONTAINER_IDS, builtInContainerId } from '@/utils/water/rules';

const DAY_ONE = new Date(2026, 5, 10, 9, 0, 0);
const DAY_TWO = new Date(2026, 5, 11, 9, 0, 0);

const containerRows = () => database.get<WaterContainer>('water_containers').query().fetch();
const waterRows = () => database.get<WaterLog>('water_logs').query().fetch();

describe('built-in water containers', () => {
  it('lists the three built-ins without writing rows', async () => {
    const containers = await WaterContainerService.list();

    expect(containers).toEqual([
      {
        id: BUILT_IN_CONTAINER_IDS.glass,
        builtinKey: 'glass',
        name: null,
        drawing: 'glass',
        amountMl: 250,
        order: 0,
      },
      {
        id: BUILT_IN_CONTAINER_IDS.bottle,
        builtinKey: 'bottle',
        name: null,
        drawing: 'bottle',
        amountMl: 500,
        order: 1,
      },
      {
        id: BUILT_IN_CONTAINER_IDS.flask,
        builtinKey: 'flask',
        name: null,
        drawing: 'flask',
        amountMl: 750,
        order: 2,
      },
    ]);
    await expect(containerRows()).resolves.toHaveLength(0);
  });

  it('writes a row only once a built-in is changed and restores its original on reset', async () => {
    const updated = await WaterContainerService.update(builtInContainerId('flask'), {
      name: ' My thermos ',
      drawing: 'bottle',
      amountMl: 900,
    });

    expect(updated).toMatchObject({
      id: builtInContainerId('flask'),
      builtinKey: 'flask',
      name: 'My thermos',
      drawing: 'bottle',
      amountMl: 900,
    });
    expect(await containerRows()).toHaveLength(1);
    expect((await containerRows())[0].id).toBe(builtInContainerId('flask'));

    const afterReset = await WaterContainerService.reset(builtInContainerId('flask'));
    expect(afterReset).toMatchObject({
      id: builtInContainerId('flask'),
      builtinKey: 'flask',
      name: null,
      drawing: 'flask',
      amountMl: 750,
    });
    const listed = await WaterContainerService.list();
    expect(listed.find(({ id }) => id === builtInContainerId('flask'))).toMatchObject({
      name: null,
      drawing: 'flask',
      amountMl: 750,
    });
    expect((await containerRows())[0].deletedAt).toBeTruthy();

    await WaterContainerService.update('flask', { amountMl: 1000 });
    expect(await containerRows()).toHaveLength(1);
    expect((await WaterContainerService.getById('flask'))?.amountMl).toBe(1000);
  });

  it('starts a reset built-in from its defaults when it is changed again', async () => {
    await WaterContainerService.update(builtInContainerId('glass'), {
      name: 'Big glass',
      drawing: 'bottle',
      amountMl: 300,
    });
    await WaterContainerService.reset(builtInContainerId('glass'));

    const renamed = await WaterContainerService.update(builtInContainerId('glass'), {
      name: 'Mine',
    });
    expect(renamed).toMatchObject({
      id: builtInContainerId('glass'),
      builtinKey: 'glass',
      name: 'Mine',
      drawing: 'glass',
      amountMl: 250,
    });
    expect(
      (await WaterContainerService.list()).find(({ id }) => id === builtInContainerId('glass'))
    ).toMatchObject({ name: 'Mine', drawing: 'glass', amountMl: 250 });

    await WaterContainerService.reset(builtInContainerId('glass'));
    const resized = await WaterContainerService.update(builtInContainerId('glass'), {
      amountMl: 400,
    });
    expect(resized).toMatchObject({ name: null, drawing: 'glass', amountMl: 400 });
  });

  it('creates, edits and soft-deletes custom containers within the limits', async () => {
    const created = await WaterContainerService.create({
      name: '  Jug  ',
      drawing: 'bottle',
      amountMl: 1200,
    });
    expect(created).toMatchObject({
      builtinKey: null,
      name: 'Jug',
      drawing: 'bottle',
      amountMl: 1200,
    });
    expect(created.order).toBe(3);

    const updated = await WaterContainerService.update(created.id, {
      name: 'Big jug',
      drawing: 'flask',
      amountMl: 1500,
      order: 5,
    });
    expect(updated).toMatchObject({ name: 'Big jug', drawing: 'flask', amountMl: 1500, order: 5 });

    await WaterContainerService.delete(created.id);
    expect((await containerRows()).find((row) => row.id === created.id)?.deletedAt).toBeTruthy();
    expect((await WaterContainerService.list()).some(({ id }) => id === created.id)).toBe(false);
    await expect(
      WaterContainerService.create({ name: 'Bad', drawing: 'cup' as never, amountMl: 300 })
    ).rejects.toThrow();
    await expect(
      WaterContainerService.create({ name: 'Bad', drawing: 'glass', amountMl: 10 })
    ).rejects.toThrow();
  });
});

describe('water logs', () => {
  it('logs from a container and never rewrites history when the container changes', async () => {
    await WaterContainerService.update(builtInContainerId('glass'), {
      name: 'Mine',
      drawing: 'bottle',
      amountMl: 300,
    });
    const first = await WaterService.addFromContainer('glass', {
      loggedAt: DAY_ONE.getTime(),
      timezone: '+02:00',
    });
    expect(first).toMatchObject({
      amountMl: 300,
      containerName: 'Mine',
      containerDrawing: 'bottle',
      timezone: '+02:00',
    });

    await WaterContainerService.update(builtInContainerId('glass'), {
      name: 'Other',
      drawing: 'flask',
      amountMl: 450,
    });
    const second = await WaterService.addGlass({ loggedAt: DAY_ONE.getTime() + 60_000 });

    expect(second).toMatchObject({
      amountMl: 450,
      containerName: 'Other',
      containerDrawing: 'flask',
    });
    const storedFirst = await database.get<WaterLog>('water_logs').find(first.id);
    expect(storedFirst).toMatchObject({
      amountMl: 300,
      containerName: 'Mine',
      containerDrawing: 'bottle',
    });
  });

  it('adds, edits, removes the last entry of a day and restores a deletion', async () => {
    const offset = getTimezoneAt(DAY_ONE.getTime());
    const morning = await WaterService.add({
      amountMl: 250,
      loggedAt: DAY_ONE.getTime(),
      timezone: offset,
      containerName: 'Glass',
      containerDrawing: 'glass',
    });
    const noon = await WaterService.add({
      amountMl: 500,
      loggedAt: DAY_ONE.getTime() + 3 * 60 * 60 * 1000,
      timezone: offset,
      containerName: null,
      containerDrawing: null,
    });
    const otherDay = await WaterService.add({
      amountMl: 750,
      loggedAt: DAY_TWO.getTime(),
      timezone: getTimezoneAt(DAY_TWO.getTime()),
    });

    const dayLogs = await WaterService.getLogsForDay(DAY_ONE);
    expect(dayLogs.map(({ id }) => id)).toEqual([noon.id, morning.id]);
    expect(await WaterService.getTotalForDayMl(DAY_ONE)).toBe(750);
    expect(await WaterService.getTotalForRangeMl(DAY_ONE, DAY_TWO)).toBe(1500);

    const edited = await WaterService.edit(morning.id, {
      amountMl: 300,
      containerName: 'Small glass',
    });
    expect(edited).toMatchObject({ amountMl: 300, containerName: 'Small glass' });
    await expect(WaterService.edit(morning.id, { amountMl: 1 })).rejects.toThrow();

    const removed = await WaterService.removeLast({ day: DAY_ONE });
    expect(removed).toMatchObject({ id: noon.id, amountMl: 500 });
    expect((await WaterService.getLogsForDay(DAY_ONE)).map(({ id }) => id)).toEqual([morning.id]);
    expect((await WaterService.getLogsForDay(DAY_TWO)).map(({ id }) => id)).toEqual([otherDay.id]);

    const deleted = await WaterService.delete(morning.id);
    expect(deleted).toMatchObject({ id: morning.id, amountMl: 300 });
    expect(await WaterService.getLogsForDay(DAY_ONE)).toHaveLength(0);

    const restored = await WaterService.undoDelete(morning.id);
    expect(restored).toMatchObject({ id: morning.id, amountMl: 300 });
    expect((await WaterService.getLogsForDay(DAY_ONE)).map(({ id }) => id)).toEqual([morning.id]);
  });

  it('groups a moment by its stored offset instead of the device day', async () => {
    const lateMoment = Date.UTC(2026, 5, 10, 22, 30);
    const log = await WaterService.add({
      amountMl: 250,
      loggedAt: lateMoment,
      timezone: '+02:00',
    });

    expect((await WaterService.getLogsForDay(new Date(2026, 5, 11))).map(({ id }) => id)).toEqual([
      log.id,
    ]);
    expect(await WaterService.getLogsForDay(new Date(2026, 5, 10))).toHaveLength(0);
    expect(log.timezone).toBe('+02:00');
  });

  it('leaves the old yes/no water metrics untouched and never reads them as millilitres', async () => {
    await database.write(async () => {
      await database.get<UserMetric>('user_metrics').create((metric) => {
        metric.type = 'water';
        metric.valueRaw = '1';
        metric.date = localDayStartMs(DAY_ONE);
        metric.timezone = '+02:00';
        metric.createdAt = DAY_ONE.getTime();
        metric.updatedAt = DAY_ONE.getTime();
      });
    });

    expect(await WaterService.getTotalForDayMl(DAY_ONE)).toBe(0);
    const old = await database
      .get<UserMetric>('user_metrics')
      .query(Q.where('type', 'water'))
      .fetch();
    expect(old).toHaveLength(1);
    expect(old[0].valueRaw).toBe('1');
  });
});

describe('custom activities', () => {
  it('creates, updates and soft-deletes custom activities', async () => {
    const created = await CustomActivityService.create({
      name: '  Climbing  ',
      drawing: 'climbing',
      intensity: 'hard',
    });
    expect(created).toMatchObject({ name: 'Climbing', drawing: 'climbing', intensity: 'hard' });
    expect((await CustomActivityService.list()).map(({ id }) => id)).toEqual([created.id]);

    const updated = await CustomActivityService.update(created.id, {
      name: 'Bouldering',
      drawing: 'climbing',
      intensity: 'normal',
    });
    expect(updated).toMatchObject({ name: 'Bouldering', intensity: 'normal' });
    expect(await CustomActivityService.getPaginated(10, 0)).toHaveLength(1);
    expect(await CustomActivityService.getById(created.id)).toMatchObject({ name: 'Bouldering' });

    await CustomActivityService.delete(created.id);
    expect(await CustomActivityService.list()).toHaveLength(0);
    expect(await CustomActivityService.getById(created.id)).toBeNull();
    const stored = await database.get<CustomActivity>('custom_activities').find(created.id);
    expect(stored.deletedAt).toBeTruthy();
  });

  it('rejects an empty name, unknown drawing and unknown intensity', async () => {
    await expect(
      CustomActivityService.create({ name: ' ', drawing: 'run', intensity: 'normal' })
    ).rejects.toThrow();
    await expect(
      CustomActivityService.create({ name: 'Surf', drawing: 'surfing', intensity: 'normal' })
    ).rejects.toThrow();
    await expect(
      CustomActivityService.create({ name: 'Surf', drawing: 'run', intensity: 'medium' as never })
    ).rejects.toThrow();
  });
});

describe('health activity decisions', () => {
  it('keeps one row per source record and remembers its workout', async () => {
    const added = await HealthActivityDecisionService.record({
      sourceRecordId: 'rec-1',
      decision: 'added',
      workoutId: 'workout-1',
    });
    expect(added).toMatchObject({
      sourceRecordId: 'rec-1',
      decision: 'added',
      workoutId: 'workout-1',
    });

    const dismissed = await HealthActivityDecisionService.record({
      sourceRecordId: 'rec-1',
      decision: 'dismissed',
      workoutId: 'workout-1',
    });
    expect(dismissed.id).toBe(added.id);
    expect(dismissed.decision).toBe('dismissed');
    expect(dismissed.workoutId ?? undefined).toBeUndefined();
    const rows = await database
      .get<HealthActivityDecision>('health_activity_decisions')
      .query()
      .fetch();
    expect(rows).toHaveLength(1);

    await expect(HealthActivityDecisionService.findLive('rec-1')).resolves.toMatchObject({
      decision: 'dismissed',
    });
    await expect(
      HealthActivityDecisionService.findLiveBySourceIds(['rec-1', 'missing'])
    ).resolves.toHaveLength(1);
    await expect(HealthActivityDecisionService.listLive()).resolves.toHaveLength(1);
  });
});

describe('workout effort', () => {
  it('stores, clears and validates the optional effort of a workout log', async () => {
    const log = await database.write(() =>
      database.get<WorkoutLog>('workout_logs').create((record) => {
        record.templateId = '';
        record.workoutName = 'Padel';
        record.startedAt = DAY_ONE.getTime();
        record.completedAt = DAY_ONE.getTime() + 3_600_000;
        record.exhaustionLevel = 0;
        record.workoutScore = 0;
        record.createdAt = DAY_ONE.getTime();
        record.updatedAt = DAY_ONE.getTime();
      })
    );

    await WorkoutService.updateWorkoutMetadata(log.id, { effort: 'hard' });
    expect((await database.get<WorkoutLog>('workout_logs').find(log.id)).effort).toBe('hard');

    await WorkoutService.updateWorkoutMetadata(log.id, { effort: null });
    expect((await database.get<WorkoutLog>('workout_logs').find(log.id)).effort ?? null).toBeNull();

    await expect(
      WorkoutService.updateWorkoutMetadata(log.id, { effort: 'medium' as never })
    ).rejects.toThrow();
  });
});
