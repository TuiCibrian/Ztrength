/**
 * @jest-environment jsdom
 */
import { render, screen } from '@testing-library/react';
import React from 'react';

import { ProfileFeedCard } from '@/components/profile/ProfileFeedCard';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (k: string, o?: { count?: number; name?: string }) =>
      o?.count === undefined ? k : `${k}:${o.count}:${o.name ?? ''}`,
  }),
}));
jest.mock('lucide-react-native', () => {
  const icon = () => null;
  return new Proxy(
    { __esModule: true },
    { get: (target, name) => (name in target ? target[name as keyof typeof target] : icon) }
  );
});
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: { accent: { primary: '#000', primary10: '#eee' } },
    iconSize: { md: 18 },
  }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('@/hooks/useDurationLabel', () => ({ useDurationLabel: () => () => '52 min' }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (v: number) => String(v), locale: 'en-US' }),
}));
jest.mock('@/hooks/useKeyedAsync', () => ({ useKeyedAsync: () => ({ value: 2 }) }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/utils/calendarDate', () => ({
  wallClockDateInTimezone: (ms: number) => new Date(ms),
}));
jest.mock('@/utils/cardioFormat', () => ({ formatDistance: () => '3 km' }));
jest.mock('@/database/services/WorkoutAnalytics', () => ({ WorkoutAnalytics: {} }));
jest.mock('@/components/profile/ProfileAvatar', () => ({ ProfileAvatar: () => null }));
jest.mock('@/components/theme/IconButton', () => ({ IconButton: () => null }));
jest.mock('@/components/workout/session/ExerciseHeader', () => ({
  ExerciseThumbnail: () => null,
}));

const startedAt = new Date(2026, 11, 30, 18, 40).getTime();
const today = new Date(2026, 11, 31).getTime();

const card = (log: object, exercises: number, volumeKg = 6840) => (
  <ProfileFeedCard
    item={{
      log: { id: 'w', workoutName: 'Day 1', startedAt, completedAt: startedAt, ...log } as never,
      volumeKg,
      exercises: Array.from({ length: exercises }, (_, index) => ({
        key: String(index),
        sets: 4,
        exercise: { name: `Exercise ${index}` } as never,
      })),
    }}
    user={null}
    today={today}
    onOpen={jest.fn()}
    onMenu={jest.fn()}
  />
);

it('shows date, the shown volume, records and three exercises with the rest counted', () => {
  render(card({ totalVolume: 999 }, 5));

  expect(screen.getByText(/common\.yesterday, 6:40/)).toBeTruthy();
  expect(screen.getByText(/6840/)).toBeTruthy();
  expect(screen.queryByText('999')).toBeNull();
  expect(screen.getByText('2')).toBeTruthy();
  expect(screen.getByText('profileHome.setsLine:4:Exercise 2')).toBeTruthy();
  expect(screen.queryByText('profileHome.setsLine:4:Exercise 3')).toBeNull();
  expect(screen.getByText('profileHome.moreExercises:2:')).toBeTruthy();
});

it('shows the distance of a walk instead of volume or records', () => {
  render(card({ type: 'cardio', activity: 'walk', distanceM: 3000 }, 0, 0));

  expect(screen.getByText('3 km')).toBeTruthy();
  expect(screen.queryByText('profileHome.volume')).toBeNull();
  expect(screen.queryByText('profileHome.records')).toBeNull();
});
