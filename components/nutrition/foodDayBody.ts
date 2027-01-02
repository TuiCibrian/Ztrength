export type FoodDayBodySlots = {
  fastedCard: boolean;
  summary: boolean;
  intake: boolean;
  water: boolean;
  trackedExtras: boolean;
  emptyFood: boolean;
};

export function foodDayBody({
  hasNoFood,
  isFastedDay,
  hasGoal,
}: {
  hasNoFood: boolean;
  isFastedDay: boolean;
  hasGoal: boolean;
}): FoodDayBodySlots {
  if (isFastedDay) {
    return {
      fastedCard: !hasNoFood,
      summary: false,
      intake: false,
      water: false,
      trackedExtras: false,
      emptyFood: hasNoFood,
    };
  }

  if (hasNoFood) {
    return {
      fastedCard: false,
      summary: hasGoal,
      intake: false,
      water: true,
      trackedExtras: false,
      emptyFood: true,
    };
  }

  return {
    fastedCard: false,
    summary: hasGoal,
    intake: !hasGoal,
    water: true,
    trackedExtras: true,
    emptyFood: false,
  };
}
