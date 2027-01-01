/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';

import { PosterScope } from '@/components/yearInReview/posterKit';
import { VolumePoster } from '@/components/yearInReview/trainingPosters';
import { YearShareCard } from '@/components/yearInReview/YearShareCard';
import { buildYearStoryCards } from '@/utils/yearInReview/storyCards';
import { selectShareFields } from '@/utils/yearInReview/shareFields';
import type { YearInReview } from '@/utils/yearInReview/types';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatGroupedInteger: (value: number) => Math.round(value).toLocaleString('en-US'),
    formatDecimal: (value: number) => String(value),
  }),
}));

const review: YearInReview = {
  year: 2026,
  sessions: 2,
  activeDays: 2,
  workoutDays: [{ day: '2026-06-01', value: 2 }],
  longestWeeklyStreak: 1,
  totalVolumeKg: 1395,
  trainingSeconds: 3600,
  topExercises: [],
  personalRecords: null,
  busiestMonth: { month: 5, sessions: 2 },
  favouriteTrainingTime: null,
  trainingTimeCounts: null,
  mealsLogged: null,
  nutritionDaysLogged: null,
  nutritionDays: [],
  longestFoodStreakDays: null,
  mealTypeDays: null,
  favouriteMealType: null,
  macroGrams: null,
  weightChangeKg: null,
  hasContent: true,
};

describe('year in review volume displays', () => {
  it('shows 1395 kg on the share card and the volume poster', () => {
    const fields = selectShareFields(review, { includeWeight: false, includeNutrition: false });
    const share = render(
      <YearShareCard captureRef={{ current: null }} fields={fields} units="metric" />
    );
    expect(share.container.textContent).toContain('1,395');
    share.unmount();

    const card = buildYearStoryCards(review, { showWeight: false }).find(
      (entry) => entry.kind === 'volume'
    );
    if (!card || card.kind !== 'volume') {
      throw new Error('Expected a volume story card');
    }
    render(
      <PosterScope kind="volume" size={{ width: 330, height: 587 }}>
        <VolumePoster card={card} review={review} units="metric" locale="en-US" />
      </PosterScope>
    );

    expect(screen.getByText('1,395')).toBeTruthy();
  });
});
