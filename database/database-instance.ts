import { Database } from '@nozbe/watermelondb';

import adapter from './adapter';
import AiCustomPrompt from './models/AiCustomPrompt';
import BleDevice from './models/BleDevice';
import ChatMessage from './models/ChatMessage';
import CustomActivity from './models/CustomActivity';
import CycleContext from './models/CycleContext';
import CycleDayLog from './models/CycleDayLog';
import CyclePeriod from './models/CyclePeriod';
import DebugDump from './models/DebugDump';
import Exercise from './models/Exercise';
import ExerciseAlias from './models/ExerciseAlias';
import ExerciseGoal from './models/ExerciseGoal';
import ExerciseMuscle from './models/ExerciseMuscle';
import ExerciseRestriction from './models/ExerciseRestriction';
import ExerciseUserSettings from './models/ExerciseUserSettings';
import Fast from './models/Fast';
import FastedDay from './models/FastedDay';
import Food from './models/Food';
import FoodAlias from './models/FoodAlias';
import FoodFoodPortion from './models/FoodFoodPortion';
import FoodPortion from './models/FoodPortion';
import Gym from './models/Gym';
import HealthActivityDecision from './models/HealthActivityDecision';
import HealthReading from './models/HealthReading';
import Meal from './models/Meal';
import MealFood from './models/MealFood';
import MealFoodPortion from './models/MealFoodPortion';
import MealPrepRecord from './models/MealPrepRecord';
import MealStep from './models/MealStep';
import MealSubrecipe from './models/MealSubrecipe';
import MenstrualCycle from './models/MenstrualCycle';
import Muscle from './models/Muscle';
import Note from './models/Note';
import NutritionCheckin from './models/NutritionCheckin';
import NutritionGoal from './models/NutritionGoal';
import NutritionHealthOwnership from './models/NutritionHealthOwnership';
import NutritionLog from './models/NutritionLog';
import NutritionTargetPeriod from './models/NutritionTargetPeriod';
import PeriodLog from './models/PeriodLog';
import ProgressPhoto from './models/ProgressPhoto';
import RestDay from './models/RestDay';
import RoutineFolder from './models/RoutineFolder';
import SavedForLaterGroup from './models/SavedForLaterGroup';
import SavedForLaterItem from './models/SavedForLaterItem';
import ScaleReading from './models/ScaleReading';
import Schedule from './models/Schedule';
import Setting from './models/Setting';
import Supplement from './models/Supplement';
import User from './models/User';
import UserMetric from './models/UserMetric';
import UserMetricsNote from './models/UserMetricsNote';
import WaterContainer from './models/WaterContainer';
import WaterLog from './models/WaterLog';
import WeeklyReview from './models/WeeklyReview';
import WorkoutLog from './models/WorkoutLog';
import WorkoutLogExercise from './models/WorkoutLogExercise';
import WorkoutLogSet from './models/WorkoutLogSet';
import WorkoutPlan from './models/WorkoutPlan';
import WorkoutPlanTemplate from './models/WorkoutPlanTemplate';
import WorkoutTemplate from './models/WorkoutTemplate';
import WorkoutTemplateExercise from './models/WorkoutTemplateExercise';
import WorkoutTemplateSet from './models/WorkoutTemplateSet';

export const database = new Database({
  adapter,
  modelClasses: [
    AiCustomPrompt,
    BleDevice,
    Exercise,
    ExerciseGoal,
    ExerciseAlias,
    ExerciseMuscle,
    ExerciseRestriction,
    ExerciseUserSettings,
    Fast,
    FastedDay,
    Gym,
    Note,
    UserMetric,
    UserMetricsNote,
    User,
    MenstrualCycle,
    PeriodLog,
    CyclePeriod,
    CycleDayLog,
    CycleContext,
    CustomActivity,
    HealthActivityDecision,
    HealthReading,
    RestDay,
    RoutineFolder,
    Setting,
    WaterContainer,
    WaterLog,
    WorkoutTemplate,
    WorkoutPlan,
    WorkoutPlanTemplate,
    WorkoutTemplateExercise,
    Schedule,
    WorkoutTemplateSet,
    WorkoutLog,
    WorkoutLogExercise,
    WorkoutLogSet,
    NutritionGoal,
    NutritionHealthOwnership,
    NutritionTargetPeriod,
    WeeklyReview,
    NutritionCheckin,
    Food,
    FoodAlias,
    MealSubrecipe,
    FoodPortion,
    FoodFoodPortion,
    Meal,
    MealFood,
    MealFoodPortion,
    MealPrepRecord,
    MealStep,
    Muscle,
    NutritionLog,
    SavedForLaterGroup,
    SavedForLaterItem,
    ScaleReading,
    ChatMessage,
    DebugDump,
    Supplement,
    ProgressPhoto,
  ],
});
