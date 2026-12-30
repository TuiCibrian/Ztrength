export const POSTER_PALETTE = {
  ink: '#1b314d',
  paper: '#fcf9f4',
  teal: '#2f7e78',
  coral: '#ee8074',
  yellow: '#f5c84c',
  sky: '#8ad4ec',
  tan: '#efd9b4',
} as const;

export type PosterGround = {
  background: string;
  ink: string;
  highlight: string;
  mark: string;
  track: string;
};

export type PosterGroundName = 'yellow' | 'sky' | 'coral' | 'tan' | 'paper' | 'ink';

function withAlpha(hex: string, alpha: number): string {
  const channel = Math.round(alpha * 255)
    .toString(16)
    .padStart(2, '0');

  return `${hex}${channel}`;
}

function lightGround(background: string): PosterGround {
  return {
    background,
    ink: POSTER_PALETTE.ink,
    highlight: POSTER_PALETTE.ink,
    mark: withAlpha(POSTER_PALETTE.ink, 0.38),
    track: withAlpha(POSTER_PALETTE.ink, 0.12),
  };
}

export const POSTER_GROUNDS: Record<PosterGroundName, PosterGround> = {
  yellow: lightGround(POSTER_PALETTE.yellow),
  sky: lightGround(POSTER_PALETTE.sky),
  coral: lightGround(POSTER_PALETTE.coral),
  tan: lightGround(POSTER_PALETTE.tan),
  paper: lightGround(POSTER_PALETTE.paper),
  ink: {
    background: POSTER_PALETTE.ink,
    ink: POSTER_PALETTE.paper,
    highlight: POSTER_PALETTE.yellow,
    mark: withAlpha(POSTER_PALETTE.paper, 0.45),
    track: withAlpha(POSTER_PALETTE.paper, 0.16),
  },
};
