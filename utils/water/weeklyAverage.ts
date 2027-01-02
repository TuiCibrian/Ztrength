export function sumWaterMl(amounts: readonly number[]): number {
  return amounts.reduce(
    (total, amount) => total + (Number.isFinite(amount) && amount > 0 ? amount : 0),
    0
  );
}

export function weeklyAverageMl(dailyTotals: readonly number[]): number {
  const valid = dailyTotals
    .filter((value) => Number.isFinite(value))
    .map((value) => Math.max(0, value));
  if (valid.length === 0) {
    return 0;
  }

  return valid.reduce((total, value) => total + value, 0) / valid.length;
}

export function waterTotalMl(logs: readonly { amountMl: number }[]): number {
  return sumWaterMl(logs.map(({ amountMl }) => amountMl));
}
