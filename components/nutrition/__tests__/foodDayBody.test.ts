import { readFileSync } from 'fs';
import { join } from 'path';

import { foodDayBody } from '@/components/nutrition/foodDayBody';

const root = join(__dirname, '..', '..', '..');
const foodScreen = readFileSync(
  join(root, 'app', 'app', '(tabs)', 'nutrition', 'food.tsx'),
  'utf8'
);

describe('foodDayBody', () => {
  it('keeps the food empty state but still shows the goal summary and water on an empty day', () => {
    expect(foodDayBody({ hasNoFood: true, isFastedDay: false, hasGoal: true })).toEqual({
      fastedCard: false,
      summary: true,
      intake: false,
      water: true,
      trackedExtras: false,
      emptyFood: true,
    });
  });

  it('shows water and the food empty state on an empty day without a goal', () => {
    expect(foodDayBody({ hasNoFood: true, isFastedDay: false, hasGoal: false })).toEqual({
      fastedCard: false,
      summary: false,
      intake: false,
      water: true,
      trackedExtras: false,
      emptyFood: true,
    });
  });

  it('keeps the tracked day unchanged, with an intake card when there is no goal', () => {
    expect(foodDayBody({ hasNoFood: false, isFastedDay: false, hasGoal: true })).toEqual({
      fastedCard: false,
      summary: true,
      intake: false,
      water: true,
      trackedExtras: true,
      emptyFood: false,
    });
    expect(foodDayBody({ hasNoFood: false, isFastedDay: false, hasGoal: false })).toEqual({
      fastedCard: false,
      summary: false,
      intake: true,
      water: true,
      trackedExtras: true,
      emptyFood: false,
    });
  });

  it('shows only the fasting card on a fasted day with food history', () => {
    expect(foodDayBody({ hasNoFood: false, isFastedDay: true, hasGoal: true })).toEqual({
      fastedCard: true,
      summary: false,
      intake: false,
      water: false,
      trackedExtras: false,
      emptyFood: false,
    });
  });

  it('keeps the food empty state on a fasted first day without adding the day cards', () => {
    expect(foodDayBody({ hasNoFood: true, isFastedDay: true, hasGoal: true })).toEqual({
      fastedCard: false,
      summary: false,
      intake: false,
      water: false,
      trackedExtras: false,
      emptyFood: true,
    });
  });
});

describe('food screen empty-day order', () => {
  it('draws the summary before water and the food empty state after water', () => {
    const summaryIndex = foodScreen.indexOf('<DailySummaryCard');
    const waterIndex = foodScreen.indexOf('<WaterDiaryCard');
    const emptyIndex = foodScreen.indexOf('<EmptyStateCard');
    const reviewIndex = foodScreen.indexOf("reviewCardSlot === 'top'");

    expect(summaryIndex).toBeGreaterThan(-1);
    expect(waterIndex).toBeGreaterThan(summaryIndex);
    expect(emptyIndex).toBeGreaterThan(waterIndex);
    expect(reviewIndex).toBeGreaterThan(-1);
    expect(reviewIndex).toBeLessThan(summaryIndex);
  });

  it('keeps the weekly review slot rule', () => {
    expect(foodScreen).toContain('foodReviewCardSlot({');
    expect(foodScreen).toContain("reviewCardSlot === 'top'");
    expect(foodScreen).toContain("reviewCardSlot === 'belowSummary'");
  });
});
