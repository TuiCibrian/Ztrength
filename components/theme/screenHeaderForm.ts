import type { NavItemKey } from '@/constants/settings';

export type ScreenHeaderForm = 'root' | 'pushed';

export function resolveScreenHeaderForm(
  destination: NavItemKey | undefined,
  slots: Readonly<Record<1 | 2 | 3, NavItemKey>>
): ScreenHeaderForm {
  if (!destination) {
    return 'pushed';
  }

  return Object.values(slots).includes(destination) ? 'root' : 'pushed';
}

type BackRouter = {
  canGoBack: () => boolean;
  back: () => void;
  replace: (href: string) => void;
};

export function navigateBack(
  router: BackRouter,
  fallback: '/app' | '/app/workout/calendar' = '/app'
): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}
