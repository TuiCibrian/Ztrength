import { redirectSystemPath } from '../../app/+native-intent';
import { isOnboardingCompleted } from '../onboardingService';
import { setPendingOpenLink, takePendingOpenLink } from '../openLinkInbox';
import {
  clearPendingWidgetWorkoutStart,
  takePendingWidgetWorkoutStart,
} from '../widgetWorkoutStart';

jest.mock('../onboardingService', () => ({ isOnboardingCompleted: jest.fn() }));

const PAYLOAD = '{"schema":"musclog-workout-plan"}';
const link = (kind: string, base = 'https://musclog.app/open') =>
  `${base}#${kind}=${encodeURIComponent(PAYLOAD)}`;

beforeEach(() => {
  jest.clearAllMocks();
  delete (global as any).__PENDING_WIDGET_ACTION;
  setPendingOpenLink(null);
  clearPendingWidgetWorkoutStart();
  (isOnboardingCompleted as jest.Mock).mockResolvedValue(true);
});

describe('open links', () => {
  it.each([true, false])(
    'routes a workout link to the workouts screen (initial=%s)',
    async (initial) => {
      await expect(redirectSystemPath({ path: link('workout'), initial })).resolves.toBe(
        '/app/workout/workouts'
      );
    }
  );

  it.each([true, false])('routes a food link to the food diary (initial=%s)', async (initial) => {
    await expect(redirectSystemPath({ path: link('food'), initial })).resolves.toBe(
      '/app/nutrition/food'
    );
  });

  it.each([
    ['https://musclog.app/open', true],
    ['com.ztrength.app://open', false],
  ] as const)('routes meal plans from %s to a separate inbox', async (base, initial) => {
    const path = link('meal-plan', base);
    await expect(redirectSystemPath({ path, initial })).resolves.toBe('/app/nutrition/food');
    expect(takePendingOpenLink('food')).toBeNull();
    expect(takePendingOpenLink('meal-plan')).toEqual({ kind: 'meal-plan', payload: PAYLOAD });
  });

  it('treats the custom-scheme twin the same way', async () => {
    await expect(
      redirectSystemPath({ path: link('food', 'com.ztrength.app://open'), initial: true })
    ).resolves.toBe('/app/nutrition/food');
  });

  it('keeps the payload for the screen it routed to', async () => {
    await redirectSystemPath({ path: link('workout'), initial: true });

    expect(takePendingOpenLink('food')).toBeNull();
    expect(takePendingOpenLink('workout')).toEqual({ kind: 'workout', payload: PAYLOAD });
  });

  it.each([
    'https://musclog.app/open',
    'https://musclog.app/open#cycle=%7B%7D',
    'https://musclog.app/open#workout=',
  ])('only opens the app for %s', async (path) => {
    await expect(redirectSystemPath({ path, initial: true })).resolves.toBe('/app');
    expect(takePendingOpenLink('workout')).toBeNull();
    expect(takePendingOpenLink('food')).toBeNull();
  });

  it('stays inert, and drops the payload, before onboarding completes', async () => {
    (isOnboardingCompleted as jest.Mock).mockResolvedValue(false);

    await expect(redirectSystemPath({ path: link('workout'), initial: true })).resolves.toBeNull();
    expect(takePendingOpenLink('workout')).toBeNull();
  });

  it('never lets payload text reach the widget action branch', async () => {
    const path = `https://musclog.app/open#food=${encodeURIComponent('action=open-camera')}`;

    await expect(redirectSystemPath({ path, initial: true })).resolves.toBe('/app/nutrition/food');
    expect((global as any).__PENDING_WIDGET_ACTION).toBeUndefined();
    expect(takePendingOpenLink('food')).toEqual({ kind: 'food', payload: 'action=open-camera' });
  });

  it.each([
    'https://musclog.app/download#workout=1',
    'https://evil.example/open#workout=1',
    '/app/progress',
  ])('leaves %s alone', async (path) => {
    await expect(redirectSystemPath({ path, initial: true })).resolves.toBe(path);
    expect(takePendingOpenLink('workout')).toBeNull();
    expect(isOnboardingCompleted).not.toHaveBeenCalled();
  });
});

describe('share links', () => {
  it.each([true, false])('routes a share link to the food diary (initial=%s)', async (initial) => {
    await expect(redirectSystemPath({ path: link('share'), initial })).resolves.toBe(
      '/app/nutrition/food'
    );
  });

  it('keeps the share payload pending for the food diary', async () => {
    await redirectSystemPath({ path: link('share'), initial: true });

    expect(takePendingOpenLink('share')).toEqual({ kind: 'share', payload: PAYLOAD });
  });
});

describe('workout widget actions', () => {
  it.each([
    ['com.ztrength.app://?action=open-workouts', '/app/workout/workouts'],
    ['com.ztrength.app://?action=open-calendar', '/app/workout/calendar'],
  ])('routes %s to its screen', async (path, expected) => {
    await expect(redirectSystemPath({ path, initial: true })).resolves.toBe(expected);
    await expect(redirectSystemPath({ path, initial: false })).resolves.toBe(expected);
  });

  it('stashes a start request and opens the app on a cold start', async () => {
    const path = 'com.ztrength.app://?action=start-workout&templateId=t%2F1&planId=plan%201';
    await expect(redirectSystemPath({ path, initial: true })).resolves.toBe('/app');
    expect(takePendingWidgetWorkoutStart()).toEqual({
      templateId: 't/1',
      planId: 'plan 1',
    });
  });

  it('stashes a start request without navigating on a warm link', async () => {
    const path = 'com.ztrength.app://?action=start-workout&templateId=t1';
    await expect(redirectSystemPath({ path, initial: false })).resolves.toBe('');
    expect(takePendingWidgetWorkoutStart()).toEqual({ templateId: 't1' });
  });

  it('ignores a start action without a usable template id', async () => {
    await expect(
      redirectSystemPath({ path: 'com.ztrength.app://?action=start-workout', initial: true })
    ).resolves.toBe('/app');
    expect(takePendingWidgetWorkoutStart()).toBeNull();

    await expect(
      redirectSystemPath({
        path: 'com.ztrength.app://?action=start-workout&templateId=%20%20',
        initial: false,
      })
    ).resolves.toBe('');
    expect(takePendingWidgetWorkoutStart()).toBeNull();
  });

  it('never lets a payload reach the start summary branch', async () => {
    const path = `https://musclog.app/open#food=${encodeURIComponent('action=start-workout')}`;
    await expect(redirectSystemPath({ path, initial: true })).resolves.toBe('/app/nutrition/food');
    expect(takePendingWidgetWorkoutStart()).toBeNull();
  });
});
