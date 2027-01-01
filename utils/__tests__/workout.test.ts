import { Dumbbell, User } from 'lucide-react-native';

import Exercise from '@/database/models/Exercise';
import Schedule, { type DayOfWeek } from '@/database/models/Schedule';
import type { ExerciseInWorkout } from '@/database/services/WorkoutTemplateService';
import { darkTheme as theme } from '@/theme';
import { WEEKDAY_NAMES } from '@/utils/weekdays';
import {
  extractExerciseMetadata,
  formatExerciseDescription,
  getExerciseIconConfig,
  getWeekdayLabels,
  isBodyweightExercise,
  splitDurationLabel,
  transformScheduleDays,
  validateWorkoutTitle,
} from '@/utils/workout';

const createMockExercise = (overrides: Partial<Exercise> = {}): Partial<Exercise> => ({
  id: 'ex-1',
  name: 'Push Up',
  equipmentType: 'bodyweight',
  ...overrides,
});

const createMockSchedule = (dayOfWeek: string): Partial<Schedule> => ({
  dayOfWeek: dayOfWeek as DayOfWeek,
});

const createMockExerciseInWorkout = (
  overrides: Partial<ExerciseInWorkout> = {}
): ExerciseInWorkout => ({
  id: 'ex-1',
  label: 'Push Up',
  description: '3 sets × 10 reps',
  icon: User,
  iconBgColor: theme.colors.background.ink5,
  iconColor: theme.colors.text.secondary,
  groupId: 'group-1',
  sets: 3,
  reps: 10,
  weight: 0,
  isBodyweight: true,
  ...overrides,
});

const createMockSelectorOption = (
  overrides: Partial<SelectorOption<string>> = {}
): SelectorOption<string> => ({
  id: 'ex-1',
  label: 'Push Up',
  description: '3 sets × 10 reps',
  icon: User,
  iconBgColor: theme.colors.background.ink5,
  iconColor: theme.colors.text.secondary,
  groupId: 'group-1',
  ...overrides,
});

jest.mock('lucide-react-native', () => ({
  User: jest.fn(() => 'User'),
  Dumbbell: jest.fn(() => 'Dumbbell'),
}));

describe('utils/workout', () => {
  describe('Day Mapping Utilities', () => {
    describe('getWeekdayLabels', () => {
      it('should return 7 elements', () => {
        expect(getWeekdayLabels()).toHaveLength(7);
      });

      it('should return correct values for the default en-US locale', () => {
        expect(getWeekdayLabels()).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
      });
    });
  });

  describe('Exercise UI Helpers', () => {
    describe('isBodyweightExercise', () => {
      it('should return true for bodyweight variations', () => {
        expect(isBodyweightExercise('bodyweight')).toBe(true);
        expect(isBodyweightExercise('Bodyweight')).toBe(true);
        expect(isBodyweightExercise('BODYWEIGHT')).toBe(true);
        expect(isBodyweightExercise('BoDyWeIgHt')).toBe(true);
      });

      it('should return true for two-word variations', () => {
        expect(isBodyweightExercise('body weight')).toBe(true);
        expect(isBodyweightExercise('Body Weight')).toBe(true);
        expect(isBodyweightExercise('BODY WEIGHT')).toBe(true);
      });

      it('should return true when bodyweight appears in context', () => {
        expect(isBodyweightExercise('Bodyweight Exercise')).toBe(true);
        expect(isBodyweightExercise('Some bodyweight equipment')).toBe(true);
      });

      it('should return false for non-bodyweight equipment', () => {
        expect(isBodyweightExercise('dumbbell')).toBe(false);
        expect(isBodyweightExercise('barbell')).toBe(false);
        expect(isBodyweightExercise('machine')).toBe(false);
        expect(isBodyweightExercise('cable')).toBe(false);
      });

      it('should return false for undefined', () => {
        expect(isBodyweightExercise(undefined)).toBe(false);
      });

      it('should return false for empty string', () => {
        expect(isBodyweightExercise('')).toBe(false);
      });
    });

    describe('getExerciseIconConfig', () => {
      it('should return User icon and correct colors for bodyweight exercises', () => {
        const config = getExerciseIconConfig(theme, true);
        expect(config.icon).toBe(User);
        expect(config.iconBgColor).toBe(theme.colors.background.ink5);
        expect(config.iconColor).toBe(theme.colors.text.secondary);
      });

      it('should return Dumbbell icon and correct colors for non-bodyweight exercises', () => {
        const config = getExerciseIconConfig(theme, false);
        expect(config.icon).toBe(Dumbbell);
        expect(config.iconBgColor).toBe(theme.colors.accent.primary10);
        expect(config.iconColor).toBe(theme.colors.accent.primary);
      });

      it('should return correct icon types', () => {
        const bodyweightConfig = getExerciseIconConfig(theme, true);
        const nonBodyweightConfig = getExerciseIconConfig(theme, false);
        expect(bodyweightConfig.icon).toBe(User);
        expect(nonBodyweightConfig.icon).toBe(Dumbbell);
      });
    });

    describe('formatExerciseDescription', () => {
      it('should format normal values correctly', () => {
        expect(formatExerciseDescription(3, 10)).toBe('3 sets × 10 reps');
        expect(formatExerciseDescription(5, 20)).toBe('5 sets × 20 reps');
      });

      it('should format single values correctly', () => {
        expect(formatExerciseDescription(1, 1)).toBe('1 sets × 1 reps');
      });

      it('should format zero values correctly', () => {
        expect(formatExerciseDescription(0, 0)).toBe('0 sets × 0 reps');
      });

      it('should format decimal values correctly', () => {
        expect(formatExerciseDescription(3.5, 10.5)).toBe('3.5 sets × 10.5 reps');
      });

      it('should include weight for non-bodyweight exercises', () => {
        expect(formatExerciseDescription(3, 10, 60, false, 'metric', 'en-US')).toBe(
          '3 sets × 10 reps @ 60kg'
        );
        expect(formatExerciseDescription(4, 8, 22.5, false, 'metric', 'en-US')).toBe(
          '4 sets × 8 reps @ 22.5kg'
        );
      });

      it('should not include weight for bodyweight exercises', () => {
        expect(formatExerciseDescription(3, 10, 60, true)).toBe('3 sets × 10 reps');
        expect(formatExerciseDescription(4, 8, 0, false)).toBe('4 sets × 8 reps');
      });

      it('should not include weight when weight is undefined', () => {
        expect(formatExerciseDescription(3, 10, undefined, false)).toBe('3 sets × 10 reps');
      });
    });
  });

  describe('Exercise Metadata Management', () => {
    describe('extractExerciseMetadata', () => {
      it('should extract all metadata fields', () => {
        const exercise = createMockExerciseInWorkout({
          sets: 4,
          reps: 12,
          weight: 50,
          isBodyweight: false,
          groupId: 'group-123',
        });

        const result = extractExerciseMetadata(exercise);
        expect(result).toEqual({
          sets: 4,
          reps: 12,
          weight: 50,
          isBodyweight: false,
          trackingType: null,
          groupId: 'group-123',
        });
      });

      it('should handle undefined groupId', () => {
        const exercise = createMockExerciseInWorkout({ groupId: undefined });
        const result = extractExerciseMetadata(exercise);
        expect(result.groupId).toBeUndefined();
      });

      it('should exclude UI fields', () => {
        const exercise = createMockExerciseInWorkout();
        const result = extractExerciseMetadata(exercise);
        expect(result).not.toHaveProperty('id');
        expect(result).not.toHaveProperty('label');
        expect(result).not.toHaveProperty('description');
        expect(result).not.toHaveProperty('icon');
        expect(result).not.toHaveProperty('iconBgColor');
        expect(result).not.toHaveProperty('iconColor');
      });

      it('should extract zero values correctly', () => {
        const exercise = createMockExerciseInWorkout({
          sets: 0,
          reps: 0,
          weight: 0,
        });
        const result = extractExerciseMetadata(exercise);
        expect(result.sets).toBe(0);
        expect(result.reps).toBe(0);
        expect(result.weight).toBe(0);
      });

      it('carries the per-set rows', () => {
        const setRows = [{ reps: 8, weightKg: 60, setType: 'normal' }];

        expect(extractExerciseMetadata(createMockExerciseInWorkout({ setRows })).setRows).toBe(
          setRows
        );
      });
    });
  });

  describe('Template Data Transformation', () => {
    describe('transformScheduleDays', () => {
      it('should transform valid schedule to indices', () => {
        const schedule: Partial<Schedule>[] = [
          createMockSchedule('Monday'),
          createMockSchedule('Wednesday'),
          createMockSchedule('Friday'),
        ];

        const result = transformScheduleDays(schedule as Schedule[]);
        expect(result).toEqual([0, 2, 4]);
      });

      it('should transform all 7 days', () => {
        const schedule: Partial<Schedule>[] = WEEKDAY_NAMES.map((day) => createMockSchedule(day));

        const result = transformScheduleDays(schedule as Schedule[]);
        expect(result).toEqual([0, 1, 2, 3, 4, 5, 6]);
      });

      it('should return empty array for empty schedule', () => {
        const result = transformScheduleDays([]);
        expect(result).toEqual([]);
      });

      it('should filter out invalid day names', () => {
        const schedule: Partial<Schedule>[] = [
          createMockSchedule('Monday'),
          createMockSchedule('InvalidDay'),
          createMockSchedule('Friday'),
        ];

        const result = transformScheduleDays(schedule as Schedule[]);
        expect(result).toEqual([0, 4]);
      });

      it('should handle mixed valid and invalid day names', () => {
        const schedule: Partial<Schedule>[] = [
          createMockSchedule('Monday'),
          createMockSchedule('NotADay'),
          createMockSchedule('Wednesday'),
          createMockSchedule(''),
          createMockSchedule('Sunday'),
        ];

        const result = transformScheduleDays(schedule as Schedule[]);
        expect(result).toEqual([0, 2, 6]);
      });
    });
  });

  describe('Validation Utilities', () => {
    describe('validateWorkoutTitle', () => {
      it('should return valid for normal title', () => {
        const result = validateWorkoutTitle('My Workout');
        expect(result).toEqual({ valid: true });
      });

      it('should return valid for title with spaces', () => {
        const result = validateWorkoutTitle('  My Workout  ');
        expect(result).toEqual({ valid: true });
      });

      it('should return invalid for empty string', () => {
        const result = validateWorkoutTitle('');
        expect(result).toEqual({ valid: false, error: 'titleRequired' });
      });

      it('should return invalid for whitespace only', () => {
        const result = validateWorkoutTitle('   ');
        expect(result).toEqual({ valid: false, error: 'titleRequired' });
      });

      it('should return invalid for newline and whitespace', () => {
        const result = validateWorkoutTitle('\n\t  \n');
        expect(result).toEqual({ valid: false, error: 'titleRequired' });
      });

      it('should return valid for single character', () => {
        const result = validateWorkoutTitle('A');
        expect(result).toEqual({ valid: true });
      });

      it('should return valid for long title', () => {
        const longTitle = 'A'.repeat(1000);
        const result = validateWorkoutTitle(longTitle);
        expect(result).toEqual({ valid: true });
      });

      it('should return valid for special characters', () => {
        const result = validateWorkoutTitle('Workout #1 @Gym!');
        expect(result).toEqual({ valid: true });
      });

      it('should return valid for unicode characters', () => {
        const result = validateWorkoutTitle('Workout 🏋️');
        expect(result).toEqual({ valid: true });
      });
    });
  });
});

describe('splitDurationLabel', () => {
  it('splits a duration into its number and unit in any language', () => {
    expect(splitDurationLabel('0 min')).toEqual({ value: '0', suffix: 'min' });
    expect(splitDurationLabel('45 мин')).toEqual({ value: '45', suffix: 'мин' });
  });

  it('keeps an hours:minutes label whole', () => {
    expect(splitDurationLabel('1:03')).toEqual({ value: '1:03' });
  });
});
