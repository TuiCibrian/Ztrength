import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import type NutritionLog from '@/database/models/NutritionLog';
import type UserMetric from '@/database/models/UserMetric';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { YearInReviewRepository } from '@/database/repositories/YearInReviewRepository';
import { buildYearInReview } from '@/utils/yearInReview/engine';
import { selectShareFields } from '@/utils/yearInReview/shareFields';
import { buildYearStoryCards } from '@/utils/yearInReview/storyCards';

jest.mock('@/database/adapter', () => {
  const Loki = jest.requireActual('@nozbe/watermelondb/adapters/lokijs').default;

  return {
    __esModule: true,
    default: new Loki({
      schema: jest.requireActual('@/database/schema').schema,
      migrations: jest.requireActual('@/database/migrations').migrations,
      useWebWorker: false,
      useIncrementalIndexedDB: false,
      extraLokiOptions: { autosave: false },
      _testLokiAdapter: new (require('lokijs').LokiMemoryAdapter)(),
    }),
  };
});

jest.mock('@/database/encryptionHelpers', () => ({
  ...jest.requireActual('@/database/encryptionHelpers'),
  decryptNumber: async (raw: string) => Number(raw),
  decryptOptionalString: async (raw?: string | null) => (raw ? raw : undefined),
}));

const NOW = Date.now();
const at = (year: number, month: number, day: number, hour = 18) =>
  new Date(year, month, day, hour).getTime();
const HOUR = 3_600_000;

async function addExercise(
  id: string,
  name: string,
  extra: { trackingType?: string | null; equipmentType?: string } = {}
) {
  await database.write(async () => {
    await database.get<Exercise>('exercises').create((record) => {
      Object.assign(record._raw, {
        id,
        name,
        equipment_type: extra.equipmentType ?? 'barbell',
        tracking_type: extra.trackingType ?? null,
        created_at: NOW,
        updated_at: NOW,
      });
    });
  });
}

async function addSession(
  id: string,
  startedAt: number,
  options: {
    exerciseId?: string;
    sets?: [number, number, string, number?][];
    type?: string | null;
    activity?: string | null;
    importSource?: string;
    completedAt?: number | null;
    deleted?: boolean;
    totalVolume?: number;
  } = {}
) {
  const exerciseId = options.exerciseId ?? 'fx-bench';
  await database.write(async () => {
    const log = await database.get<WorkoutLog>('workout_logs').create((record) => {
      Object.assign(record._raw, {
        id,
        workout_name: 'Session',
        started_at: startedAt,
        completed_at: options.completedAt === undefined ? startedAt + HOUR : options.completedAt,
        timezone: '+00:00',
        type: options.type === undefined ? 'strength' : options.type,
        activity: options.activity ?? null,
        import_source: options.importSource ?? null,
        total_volume: options.totalVolume ?? null,
        deleted_at: options.deleted ? startedAt : null,
        created_at: startedAt,
        updated_at: startedAt,
      });
    });

    const logExercise = await database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .create((record) => {
        Object.assign(record._raw, {
          workout_log_id: log.id,
          exercise_id: exerciseId,
          exercise_order: 0,
          created_at: startedAt,
          updated_at: startedAt,
        });
      });

    for (const [order, [weight, reps, setType, durationS]] of (options.sets ?? []).entries()) {
      await database.get<WorkoutLogSet>('workout_log_sets').create((record) => {
        Object.assign(record._raw, {
          log_exercise_id: logExercise.id,
          weight,
          reps,
          duration_s: durationS ?? null,
          reps_in_reserve: 0,
          rest_time_after: 60,
          completion_status: 'performed',
          set_type: setType,
          set_order: order,
          rir_recorded: false,
          created_at: startedAt,
          updated_at: startedAt,
        });
      });
    }
  });
}

async function addFood(
  date: number,
  type: string,
  macros: { protein: number; carbs: number; fat: number },
  extra: { amount?: number; deleted?: boolean } = {}
) {
  await database.write(async () => {
    await database.get<NutritionLog>('nutrition_logs').create((record) => {
      Object.assign(record._raw, {
        food_id: 'food',
        type,
        amount: extra.amount ?? 100,
        logged_calories: '100',
        logged_protein: String(macros.protein),
        logged_carbs: String(macros.carbs),
        logged_fat: String(macros.fat),
        logged_fiber: '0',
        date,
        timezone: null,
        deleted_at: extra.deleted ? date : null,
        created_at: date,
        updated_at: date,
      });
    });
  });
}

async function addWeighIn(
  date: number,
  value: number,
  extra: { deleted?: boolean; unit?: string } = {}
) {
  await database.write(async () => {
    await database.get<UserMetric>('user_metrics').create((record) => {
      Object.assign(record._raw, {
        type: 'weight',
        value: String(value),
        unit: extra.unit ?? 'kg',
        date,
        timezone: '+00:00',
        deleted_at: extra.deleted ? date : null,
        created_at: date,
        updated_at: date,
      });
    });
  });
}

beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
});

describe('YearInReviewRepository', () => {
  it('reads the year’s completed strength sessions and their working sets, leaving warm-ups and cardio out', async () => {
    await addExercise('fx-bench', 'Bench Press');
    await addSession('s1', at(2026, 1, 3), {
      sets: [
        [60, 10, 'warmup'],
        [100, 5, 'working'],
        [100, 5, 'working'],
      ],
    });
    await addSession('s2', at(2026, 2, 3), { type: 'cardio', activity: 'walk', sets: [] });
    await addSession('s3', at(2026, 2, 4), { completedAt: null });
    await addSession('s4', at(2026, 2, 5), { deleted: true });
    await addSession('s5', at(2026, 2, 6), { type: null, activity: 'run', sets: [] });

    const input = await YearInReviewRepository.load(2026);
    const review = buildYearInReview(input);

    expect(review.sessions).toBe(1);
    expect(review.workoutDays).toHaveLength(1);
    expect(review.workoutDays[0].value).toBe(1);
    const sets = input.workouts.find((w) => w.id === 's1')?.sets ?? [];
    expect(sets).toHaveLength(3);
    expect(sets.filter((set) => set.isWorkingSet)).toHaveLength(2);
    expect(input.workouts.find((w) => w.id === 's2')?.isCardio).toBe(true);
    expect(input.workouts.find((w) => w.id === 's5')?.isCardio).toBe(true);
    expect(review.totalVolumeKg).toBeGreaterThan(0);
  });

  it('leaves a cardio-only year without strength content', async () => {
    await addSession('c1', at(2026, 1, 10), { type: 'cardio', activity: 'walk', sets: [] });
    await addSession('c2', at(2026, 2, 10), { type: null, activity: 'run', sets: [] });

    const review = buildYearInReview(await YearInReviewRepository.load(2026));

    expect(review.sessions).toBeNull();
    expect(review.workoutDays).toEqual([]);
    expect(review.longestWeeklyStreak).toBeNull();
    expect(review.trainingSeconds).toBeNull();
    expect(review.busiestMonth).toBeNull();
    expect(review.hasContent).toBe(false);
  });

  it('shows 1395 kg for 90x10 and 82.5x6 in the review, share fields and volume card while stored total_volume stays 211.8', async () => {
    await addExercise('fx-bench', 'Bench Press', { trackingType: 'weight_reps' });
    await addSession('s1', at(2026, 1, 3), {
      totalVolume: 211.8,
      sets: [
        [40, 10, 'warmup'],
        [90, 10, 'normal'],
        [82.5, 6, 'normal'],
        [60, 8, 'drop_set'],
        [80, 5, 'failure'],
      ],
    });

    const review = buildYearInReview(await YearInReviewRepository.load(2026));
    const expected = 90 * 10 + 82.5 * 6 + 60 * 8 + 80 * 5;

    expect(review.totalVolumeKg).toBe(expected);
    expect(
      selectShareFields(review, { includeWeight: false, includeNutrition: false }).totalVolumeKg
    ).toBe(expected);
    expect(
      buildYearStoryCards(review, { showWeight: false }).find((card) => card.kind === 'volume')
    ).toEqual({ kind: 'volume', totalVolumeKg: expected });

    const stored = await database.get<WorkoutLog>('workout_logs').find('s1');
    expect(stored.totalVolume).toBe(211.8);
  });

  it('uses body weight and signed added and assisted weights in the review volume', async () => {
    await addExercise('fx-pullup', 'Pull-up', {
      trackingType: 'bodyweight_weighted',
      equipmentType: 'bodyweight',
    });
    await addExercise('fx-dip', 'Assisted Dip', {
      trackingType: 'bodyweight_assisted',
      equipmentType: 'bodyweight',
    });
    await addWeighIn(at(2026, 0, 2), 80);
    await addSession('s-weighted', at(2026, 1, 3), {
      exerciseId: 'fx-pullup',
      totalVolume: 80,
      sets: [
        [0, 10, 'warmup'],
        [10, 8, 'normal'],
      ],
    });
    await addSession('s-assisted', at(2026, 1, 4), {
      exerciseId: 'fx-dip',
      totalVolume: 200,
      sets: [[20, 10, 'normal']],
    });

    const review = buildYearInReview(await YearInReviewRepository.load(2026));

    expect(review.totalVolumeKg).toBe(90 * 8 + 60 * 10);
  });

  it('uses body weight for reps-only sets and gives time and distance sets no volume', async () => {
    await addExercise('fx-row', 'Inverted Row', {
      trackingType: 'reps_only',
      equipmentType: 'bodyweight',
    });
    await addExercise('fx-plank', 'Plank', {
      trackingType: 'duration',
      equipmentType: 'bodyweight',
    });
    await addWeighIn(at(2026, 0, 2), 80);
    await addSession('s-reps', at(2026, 1, 3), {
      exerciseId: 'fx-row',
      totalVolume: 0,
      sets: [[0, 10, 'normal']],
    });
    await addSession('s-time', at(2026, 1, 4), {
      exerciseId: 'fx-plank',
      totalVolume: 400,
      sets: [[40, 10, 'normal', 60]],
    });

    const review = buildYearInReview(await YearInReviewRepository.load(2026));

    expect(review.totalVolumeKg).toBe(80 * 10);
  });

  it('keeps the name of an exercise that was deleted after it was trained', async () => {
    await addExercise('fx-bench', 'Bench Press');
    await addSession('s1', at(2026, 1, 3), { sets: [[100, 5, 'working']] });
    await database.write(async () => {
      const exercise = await database.get<Exercise>('exercises').find('fx-bench');
      await exercise.update((record) => {
        record.deletedAt = NOW;
      });
    });

    const review = buildYearInReview(await YearInReviewRepository.load(2026));
    expect(review.topExercises[0]?.name).toBe('Bench Press');
  });

  it('counts a personal record only when the year beats the whole earlier history', async () => {
    await addExercise('fx-bench', 'Bench Press');
    await addSession('earlier', at(2025, 10, 1), { sets: [[100, 5, 'working']] });
    await addSession('first-2026', at(2026, 0, 10), { sets: [[100, 5, 'working']] });
    await addSession('record-2026', at(2026, 2, 10), { sets: [[110, 5, 'working']] });

    const review = buildYearInReview(await YearInReviewRepository.load(2026));

    expect(review.personalRecords).toBe(1);
  });

  it('marks an imported session with no time or no length as unknown', async () => {
    await addSession('fitnotes', at(2026, 4, 2), {
      importSource: 'fitnotes',
      completedAt: at(2026, 4, 2),
    });

    const input = await YearInReviewRepository.load(2026);
    const workout = input.workouts.find((w) => w.id === 'fitnotes');

    expect(workout?.timeKnown).toBe(false);
    expect(workout?.durationKnown).toBe(false);
  });

  it('takes the earliest and latest weigh-in of the year, and only two decrypts', async () => {
    await addWeighIn(at(2025, 11, 20), 90);
    await addWeighIn(at(2026, 0, 5), 88);
    await addWeighIn(at(2026, 6, 5), 85);
    await addWeighIn(at(2026, 8, 5), 1, { deleted: true });

    const input = await YearInReviewRepository.load(2026);

    expect(input.firstWeighIn).toEqual({ date: at(2026, 0, 5), weightKg: 88 });
    expect(input.lastWeighIn).toEqual({ date: at(2026, 6, 5), weightKg: 85 });
    expect(buildYearInReview(input).weightChangeKg).toBe(-3);
  });

  it('omits weight entirely when the caller asks it not to read it', async () => {
    await addWeighIn(at(2026, 0, 5), 88);

    const input = await YearInReviewRepository.load(2026, { includeWeight: false });

    expect(input.firstWeighIn).toBeNull();
    expect(input.lastWeighIn).toBeNull();
  });

  it('converts legacy lbs weigh-ins to kg', async () => {
    await addWeighIn(at(2026, 0, 5), 220, { unit: 'lbs' });
    await addWeighIn(at(2026, 11, 20), 90, { unit: 'kg' });

    const input = await YearInReviewRepository.load(2026);

    expect(input.firstWeighIn?.weightKg).toBeCloseTo(99.79, 2);
    expect(input.lastWeighIn?.weightKg).toBe(90);
  });

  it('answers whether a year has a completed strength session without loading the year', async () => {
    expect(await YearInReviewRepository.hasCompletedSession(2026)).toBe(false);

    await addSession('cardio', at(2026, 3, 1), { type: 'cardio', activity: 'walk', sets: [] });
    await addSession('legacy-cardio', at(2025, 3, 1), {
      type: null,
      activity: 'walk',
      sets: [],
    });
    expect(await YearInReviewRepository.hasCompletedSession(2026)).toBe(false);
    expect(await YearInReviewRepository.hasCompletedSession(2025)).toBe(false);

    await addExercise('fx-bench', 'Bench Press');
    await addSession('s1', at(2026, 3, 2), { sets: [[100, 5, 'working']] });

    expect(await YearInReviewRepository.hasCompletedSession(2026)).toBe(true);
    expect(await YearInReviewRepository.hasCompletedSession(2024)).toBe(false);
  });

  it('adds up the macro grams of the year’s live food logs', async () => {
    await addFood(
      at(2026, 0, 5, 8),
      'breakfast',
      { protein: 20, carbs: 50, fat: 10 },
      { amount: 200 }
    );
    await addFood(at(2026, 0, 5, 13), 'lunch', { protein: 10, carbs: 5, fat: 2 });
    await addFood(
      at(2026, 5, 5, 13),
      'snack',
      { protein: 100, carbs: 0, fat: 0 },
      { deleted: true }
    );
    await addFood(at(2025, 11, 31, 13), 'dinner', { protein: 500, carbs: 0, fat: 0 });

    const input = await YearInReviewRepository.load(2026);

    expect(input.nutritionTotals).toEqual({ proteinG: 50, carbsG: 105, fatG: 22 });
    expect(buildYearInReview(input).macroGrams).toEqual({ protein: 50, carbs: 105, fat: 22 });
  });

  it('derives the days and meal types from the same logs', async () => {
    await addFood(at(2026, 0, 5, 8), 'breakfast', { protein: 1, carbs: 1, fat: 1 });
    await addFood(at(2026, 0, 5, 9), 'breakfast', { protein: 1, carbs: 1, fat: 1 });
    await addFood(at(2026, 0, 6, 20), 'snack', { protein: 1, carbs: 1, fat: 1 });

    const input = await YearInReviewRepository.load(2026);
    const review = buildYearInReview(input);

    expect(input.nutritionDays).toEqual([
      { day: '2026-01-05', meals: 1 },
      { day: '2026-01-06', meals: 1 },
    ]);
    expect(review.longestFoodStreakDays).toBe(2);
    expect(review.mealTypeDays).toMatchObject({ breakfast: 1, snack: 1 });
  });

  it('has no totals for a year without food logs', async () => {
    const input = await YearInReviewRepository.load(2026);

    expect(input.nutritionTotals).toBeNull();
    expect(input.mealEntries).toEqual([]);
  });
});
