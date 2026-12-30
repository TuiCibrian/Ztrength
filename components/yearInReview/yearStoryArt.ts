import type { PosterGroundName } from '@/constants/posterPalette';
import type { YearStoryCard } from '@/utils/yearInReview/storyCards';

type StoryArt = {
  ground: PosterGroundName;
};

export const YEAR_STORY_ART: Record<YearStoryCard['kind'], StoryArt> = {
  intro: { ground: 'yellow' },
  sessions: { ground: 'sky' },
  heatmap: { ground: 'paper' },
  streak: { ground: 'coral' },
  volume: { ground: 'ink' },
  topExercises: { ground: 'yellow' },
  records: { ground: 'sky' },
  busiestMonth: { ground: 'coral' },
  trainingTime: { ground: 'tan' },
  nutrition: { ground: 'sky' },
  foodStreak: { ground: 'coral' },
  favouriteMeal: { ground: 'yellow' },
  protein: { ground: 'ink' },
  macros: { ground: 'tan' },
  weight: { ground: 'paper' },
  outro: { ground: 'ink' },
};
