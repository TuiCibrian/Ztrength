import type { Units } from '@/constants/settings';
import type User from '@/database/models/User';
import type {
  FitnessGoal,
  Gender,
  Handedness,
  LiftingExperience,
  UserProfileUpdate,
  WeightGoal,
} from '@/database/models/User';
import type { AvatarColor } from '@/types/AvatarColor';
import type { AvatarIcon } from '@/types/AvatarIcon';
import { asBirthday } from '@/utils/ageGate';
import { cmToDisplay, displayToCm } from '@/utils/unitConversion';

export type ProfileFields = {
  fullName: string;
  dateOfBirth: number | null;
  gender: Gender;
  handedness: Handedness;
  fitnessGoal: FitnessGoal;
  weightGoal: WeightGoal;
  activityLevel: number;
  liftingExperience: LiftingExperience;
  avatarIcon: AvatarIcon;
  avatarColor: AvatarColor;
};

export function profileFieldsOf(user: User | null): ProfileFields {
  return {
    fullName: user?.fullName ?? '',
    dateOfBirth: asBirthday(user?.dateOfBirth) ?? null,
    gender: user?.gender ?? 'other',
    handedness: user?.handedness ?? 'right',
    fitnessGoal: user?.fitnessGoal ?? 'general',
    weightGoal: user?.weightGoal ?? 'maintain',
    activityLevel: user?.activityLevel ?? 2,
    liftingExperience: user?.liftingExperience ?? 'intermediate',
    avatarIcon: user?.avatarIcon ?? 'person',
    avatarColor: user?.avatarColor ?? 'emerald',
  };
}

export function changedProfileFields(
  base: ProfileFields,
  edits: Partial<ProfileFields>
): UserProfileUpdate {
  const changed: Record<string, unknown> = {};

  for (const key of Object.keys(base) as (keyof ProfileFields)[]) {
    const value = edits[key];
    if (value !== undefined && value !== base[key]) {
      changed[key] = value;
    }
  }

  return changed as UserProfileUpdate;
}

export function heightCmFromDisplay(value: number, units: Units, currentCm: number | null): number {
  if (currentCm !== null && Math.round(cmToDisplay(currentCm, units)) === value) {
    return currentCm;
  }

  return displayToCm(value, units);
}
