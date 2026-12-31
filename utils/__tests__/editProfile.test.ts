import type User from '@/database/models/User';
import { changedProfileFields, heightCmFromDisplay, profileFieldsOf } from '@/utils/editProfile';

const user = {
  fullName: 'Diego',
  dateOfBirth: null,
  gender: 'male',
  handedness: 'right',
  fitnessGoal: 'hypertrophy',
  weightGoal: 'maintain',
  activityLevel: 3,
  liftingExperience: 'intermediate',
  avatarIcon: 'person',
  avatarColor: 'blue',
} as unknown as User;

describe('profile edits', () => {
  it('keeps only the fields that differ from the stored profile', () => {
    const base = profileFieldsOf(user);

    expect(changedProfileFields(base, { fullName: 'Diego', activityLevel: 4 })).toEqual({
      activityLevel: 4,
    });
    expect(changedProfileFields(base, {})).toEqual({});
  });

  it('writes a cleared birthday as null', () => {
    const base = profileFieldsOf({ ...user, dateOfBirth: new Date(1990, 0, 1).getTime() } as User);

    expect(changedProfileFields(base, { dateOfBirth: null })).toEqual({ dateOfBirth: null });
  });

  it('keeps the exact stored height when the shown number did not change', () => {
    expect(heightCmFromDisplay(69, 'imperial', 175)).toBe(175);
    expect(heightCmFromDisplay(70, 'imperial', 175)).toBeCloseTo(177.8);
    expect(heightCmFromDisplay(180, 'metric', null)).toBe(180);
  });
});
