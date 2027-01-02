export const RECIPE_ROUTE = '/app/nutrition/recipe';
export const RECIPE_COOK_ROUTE = '/app/nutrition/recipe-cook';

export const recipeRoute = (id: string) => `${RECIPE_ROUTE}?id=${encodeURIComponent(id)}` as const;

export const recipeCookRoute = (id: string, servings?: number, step?: number) => {
  const params = [`id=${encodeURIComponent(id)}`];
  if (servings !== undefined && Number.isFinite(servings) && servings > 0) {
    params.push(`servings=${encodeURIComponent(String(servings))}`);
  }

  if (step !== undefined && Number.isInteger(step) && step > 0) {
    params.push(`step=${encodeURIComponent(String(step))}`);
  }

  return `${RECIPE_COOK_ROUTE}?${params.join('&')}` as const;
};
