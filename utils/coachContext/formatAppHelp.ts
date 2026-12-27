import type { ContextText } from '@/utils/coachContext/types';

const HEADING = 'How the Ztrength app works (help text from the app):';

export function formatAppHelp(
  snippets: readonly { id: string; text: string }[],
  shortCount: number
): ContextText {
  const lines = snippets
    .map((snippet) => snippet.text.replace(/\bMusclog\b(?! Iron)/g, 'Ztrength').trim())
    .filter((text) => text.length > 0)
    .map((text) => `- ${text}`);

  return {
    short: [HEADING, ...lines.slice(0, shortCount)].join('\n'),
    long: [HEADING, ...lines].join('\n'),
  };
}
