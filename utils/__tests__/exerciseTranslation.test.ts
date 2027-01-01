import {
  getExerciseTypeTranslationKey,
  getMechanicTypeTranslationKey,
  getMuscleGroupTranslationKey,
  getTrackingTypeDescriptionKey,
  getTrackingTypeTranslationKey,
} from '@/utils/exerciseTranslation';
import { EXERCISE_TRACKING_TYPES } from '@/utils/exerciseTracking';

describe('getMuscleGroupTranslationKey', () => {
  it('buckets raw DB muscle groups into the five UI buckets', () => {
    expect(getMuscleGroupTranslationKey('chest')).toBe('workout.muscleGroups.chest');
    expect(getMuscleGroupTranslationKey('back')).toBe('workout.muscleGroups.back');
    expect(getMuscleGroupTranslationKey('legs')).toBe('workout.muscleGroups.legs');
    expect(getMuscleGroupTranslationKey('arms')).toBe('workout.muscleGroups.arms');
    expect(getMuscleGroupTranslationKey('cardio')).toBe('workout.muscleGroups.other');
  });

  it('matches on substrings, so target muscles fold into their parent bucket', () => {
    expect(getMuscleGroupTranslationKey('pectoralis_major_chest')).toBe(
      'workout.muscleGroups.chest'
    );
    expect(getMuscleGroupTranslationKey('lats')).toBe('workout.muscleGroups.back');
    expect(getMuscleGroupTranslationKey('upper_back')).toBe('workout.muscleGroups.back');
    expect(getMuscleGroupTranslationKey('hamstrings')).toBe('workout.muscleGroups.legs');
    expect(getMuscleGroupTranslationKey('glutes')).toBe('workout.muscleGroups.legs');
    expect(getMuscleGroupTranslationKey('quadriceps')).toBe('workout.muscleGroups.legs');
    expect(getMuscleGroupTranslationKey('biceps')).toBe('workout.muscleGroups.arms');
    expect(getMuscleGroupTranslationKey('triceps')).toBe('workout.muscleGroups.arms');
  });

  it('folds shoulders/deltoids into the arms bucket (there is no shoulders key)', () => {
    expect(getMuscleGroupTranslationKey('shoulders')).toBe('workout.muscleGroups.arms');
    expect(getMuscleGroupTranslationKey('anterior_deltoid')).toBe('workout.muscleGroups.arms');
  });

  it('normalizes case before matching', () => {
    expect(getMuscleGroupTranslationKey('CHEST')).toBe('workout.muscleGroups.chest');
    expect(getMuscleGroupTranslationKey('Upper Back')).toBe('workout.muscleGroups.back');
    expect(getMuscleGroupTranslationKey('Legs')).toBe('workout.muscleGroups.legs');
  });

  it('recognizes deltoids before matching the shorter "lat" back keyword', () => {
    expect(getMuscleGroupTranslationKey('lateral_deltoid')).toBe('workout.muscleGroups.arms');
  });

  it('falls back to the other bucket for unknown or empty values instead of throwing', () => {
    expect(getMuscleGroupTranslationKey('')).toBe('workout.muscleGroups.other');
    expect(getMuscleGroupTranslationKey('neck')).toBe('workout.muscleGroups.other');
    expect(getMuscleGroupTranslationKey('full_body')).toBe('workout.muscleGroups.other');
    expect(getMuscleGroupTranslationKey(undefined)).toBe('workout.muscleGroups.other');
    expect(getMuscleGroupTranslationKey(null)).toBe('workout.muscleGroups.other');
  });

  it('recognizes both singular and plural calf spellings as legs', () => {
    expect(getMuscleGroupTranslationKey('calves')).toBe('workout.muscleGroups.legs');
    expect(getMuscleGroupTranslationKey('calf')).toBe('workout.muscleGroups.legs');
  });
});

describe('getExerciseTypeTranslationKey / getMechanicTypeTranslationKey', () => {
  it('lowercases the raw DB value into the shared exerciseTypes namespace', () => {
    expect(getExerciseTypeTranslationKey('Barbell')).toBe('workout.exerciseTypes.barbell');
    expect(getExerciseTypeTranslationKey('BODYWEIGHT')).toBe('workout.exerciseTypes.bodyweight');
    expect(getMechanicTypeTranslationKey('Compound')).toBe('workout.exerciseTypes.compound');
    expect(getMechanicTypeTranslationKey('ISOLATION')).toBe('workout.exerciseTypes.isolation');
  });

  it('shares one namespace, so equipment and mechanic values must not collide', () => {
    expect(getExerciseTypeTranslationKey('cable')).toBe(getMechanicTypeTranslationKey('Cable'));
  });

  it('passes the value through verbatim apart from casing (no space/whitespace handling)', () => {
    expect(getExerciseTypeTranslationKey('Smith Machine')).toBe(
      'workout.exerciseTypes.smith machine'
    );
    expect(getExerciseTypeTranslationKey('')).toBe('workout.exerciseTypes.other');
  });

  it('falls back to other for missing equipment and mechanic values', () => {
    expect(getExerciseTypeTranslationKey(undefined)).toBe('workout.exerciseTypes.other');
    expect(getExerciseTypeTranslationKey(null)).toBe('workout.exerciseTypes.other');
    expect(getMechanicTypeTranslationKey(undefined)).toBe('workout.exerciseTypes.other');
    expect(getMechanicTypeTranslationKey(null)).toBe('workout.exerciseTypes.other');
  });
});

describe('exercise type labels', () => {
  const catalogue = require('@/data/exercisesData.json') as {
    equipmentType?: string | null;
    mechanicType?: string | null;
  }[];
  const locales = ['en-us', 'es-es', 'nl-nl', 'pt-br', 'ru-ru'];

  it.each(locales)('%s labels every catalogue equipment and mechanic type', (locale) => {
    const { workout } = require(`@/lang/locales/${locale}/workout.json`) as {
      workout: { exerciseTypes: Record<string, string> };
    };
    const values = new Set<string>();
    for (const exercise of catalogue) {
      if (exercise.equipmentType) values.add(exercise.equipmentType);
      if (exercise.mechanicType) values.add(exercise.mechanicType);
    }

    const missing = [...values].filter((value) => {
      const key = getExerciseTypeTranslationKey(value).replace('workout.exerciseTypes.', '');
      return !workout.exerciseTypes[key];
    });

    expect(missing).toEqual([]);
  });
});

describe('tracking type labels', () => {
  type TrackingCopy = {
    weight_reps: string;
    reps_only: string;
    bodyweight_weighted: string;
    bodyweight_assisted: string;
    duration: string;
    duration_weight: string;
    distance_duration: string;
    distance_weight: string;
    descriptions: Record<string, string>;
  };

  const LOCALES = [
    'de-de',
    'en-us',
    'es-es',
    'fr-fr',
    'it-it',
    'nl-nl',
    'pl-pl',
    'pt-br',
    'ru-ru',
    'tr-tr',
  ];

  it('falls back to weight_reps for null, unknown and missing values', () => {
    expect(getTrackingTypeTranslationKey(null)).toBe('exercises.trackingTypes.weight_reps');
    expect(getTrackingTypeTranslationKey(undefined)).toBe('exercises.trackingTypes.weight_reps');
    expect(getTrackingTypeTranslationKey('unknown')).toBe('exercises.trackingTypes.weight_reps');
    expect(getTrackingTypeDescriptionKey(null)).toBe(
      'exercises.trackingTypes.descriptions.weight_reps'
    );
    expect(getTrackingTypeDescriptionKey('unknown')).toBe(
      'exercises.trackingTypes.descriptions.weight_reps'
    );
  });

  it.each(EXERCISE_TRACKING_TYPES)('maps %s to its label and example keys', (trackingType) => {
    expect(getTrackingTypeTranslationKey(trackingType)).toBe(
      `exercises.trackingTypes.${trackingType}`
    );
    expect(getTrackingTypeDescriptionKey(trackingType)).toBe(
      `exercises.trackingTypes.descriptions.${trackingType}`
    );
  });

  it.each(LOCALES)('translates every type, example and change prompt in %s', (locale) => {
    const { exercises } = require(`@/lang/locales/${locale}/exercises.json`) as {
      exercises: {
        trackingTypes: Record<string, unknown> & { descriptions: Record<string, unknown> };
        typeChange: Record<string, unknown>;
      };
    };

    expect(typeof exercises.trackingTypes.title).toBe('string');
    expect(exercises.trackingTypes.title).not.toBe('');
    for (const trackingType of EXERCISE_TRACKING_TYPES) {
      expect(typeof exercises.trackingTypes[trackingType]).toBe('string');
      expect(exercises.trackingTypes[trackingType]).not.toBe('');
      expect(typeof exercises.trackingTypes.descriptions[trackingType]).toBe('string');
      expect(exercises.trackingTypes.descriptions[trackingType]).not.toBe('');
    }
    for (const key of ['title', 'message', 'confirm']) {
      expect(typeof exercises.typeChange[key]).toBe('string');
      expect(exercises.typeChange[key]).not.toBe('');
    }
  });

  it('uses the examples from the approved sketch in Spanish', () => {
    const { exercises } = require('@/lang/locales/es-es/exercises.json') as {
      exercises: { trackingTypes: TrackingCopy };
    };

    expect(exercises.trackingTypes.weight_reps).toBe('Peso y repeticiones');
    expect(exercises.trackingTypes.reps_only).toBe('Solo repeticiones');
    expect(exercises.trackingTypes.bodyweight_weighted).toBe('Peso corporal con lastre');
    expect(exercises.trackingTypes.bodyweight_assisted).toBe('Peso corporal asistido');
    expect(exercises.trackingTypes.duration).toBe('Tiempo');
    expect(exercises.trackingTypes.duration_weight).toBe('Tiempo y peso');
    expect(exercises.trackingTypes.distance_duration).toBe('Distancia y tiempo');
    expect(exercises.trackingTypes.distance_weight).toBe('Distancia y peso');
    expect(exercises.trackingTypes.descriptions.weight_reps).toBe('Press de banca, curl');
    expect(exercises.trackingTypes.descriptions.reps_only).toBe('Flexiones, saltos');
    expect(exercises.trackingTypes.descriptions.bodyweight_weighted).toBe(
      'Dominadas, fondos: suma kilos'
    );
    expect(exercises.trackingTypes.descriptions.bodyweight_assisted).toBe(
      'Máquina o goma: resta kilos'
    );
    expect(exercises.trackingTypes.descriptions.duration).toBe('Plancha, estiramientos');
    expect(exercises.trackingTypes.descriptions.duration_weight).toBe('Plancha con disco');
    expect(exercises.trackingTypes.descriptions.distance_duration).toBe('Cinta, remo, bici');
    expect(exercises.trackingTypes.descriptions.distance_weight).toBe('Paseo del granjero');
  });
});
