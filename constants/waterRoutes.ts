export const WATER_ROUTE = '/app/nutrition/water';
export const WATER_SETTINGS_ROUTE = '/app/nutrition/water-settings';
export const WATER_CONTAINER_ROUTE = '/app/nutrition/water-container';

export const waterDayRoute = (dateIso: string) =>
  `${WATER_ROUTE}?date=${encodeURIComponent(dateIso)}` as const;

export const waterContainerRoute = (id: string) =>
  `${WATER_CONTAINER_ROUTE}?id=${encodeURIComponent(id)}` as const;
