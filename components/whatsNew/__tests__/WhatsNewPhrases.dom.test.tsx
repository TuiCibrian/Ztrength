import { fireEvent, render, screen } from '@testing-library/react';

import { WhatsNewPhrases } from '@/components/whatsNew/WhatsNewPhrases';
import type { WhatsNewBlock } from '@/utils/whatsNew/schema';

let mockCramped = false;

jest.mock('@/components/whatsNew/WhatsNewIconBadge', () => ({
  WhatsNewIconBadge: ({ icon }: { icon: unknown }) => {
    const { whatsNewIcons } = require('@/components/whatsNew/whatsNewIcons');
    const name = Object.keys(whatsNewIcons).find((key) => whatsNewIcons[key] === icon);
    return require('react').createElement('span', { 'data-testid': 'stage-icon' }, name);
  },
}));
jest.mock('@/database/services/SettingsService', () => ({ SettingsService: {} }));
jest.mock('@/hooks/useIsCramped', () => ({ useIsCramped: () => mockCramped }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key }),
}));

const block: Extract<WhatsNewBlock, { type: 'phrases' }> = {
  id: 'phrases',
  type: 'phrases',
  titleKey: 'whatsNew.title',
  descriptionKey: 'whatsNew.description',
  items: [
    {
      id: 'meal',
      icon: 'flame',
      sayKey: 'whatsNew.meal.say',
      labelKey: 'whatsNew.meal.label',
      descriptionKey: 'whatsNew.meal.description',
    },
    {
      id: 'run',
      icon: 'activity',
      sayKey: 'whatsNew.run.say',
      labelKey: 'whatsNew.run.label',
      descriptionKey: 'whatsNew.run.description',
    },
  ],
};

beforeEach(() => {
  mockCramped = false;
});

test('opens on the first sentence, and tapping another changes the icon and the answer', () => {
  render(<WhatsNewPhrases block={block} />);

  expect(screen.getByTestId('stage-icon').textContent).toBe('flame');
  expect(screen.getByText('whatsNew.meal.description')).toBeTruthy();

  fireEvent.click(screen.getByRole('radio', { name: 'whatsNew.run.say' }));

  expect(screen.getByTestId('stage-icon').textContent).toBe('activity');
  expect(screen.getByText('whatsNew.run.description')).toBeTruthy();
  expect(screen.queryByText('whatsNew.meal.description')).toBeNull();
  expect(screen.getByRole('radio', { name: 'whatsNew.run.say' }).getAttribute('aria-checked')).toBe(
    'true'
  );
});

test('answers without the icon when the window is cramped', () => {
  mockCramped = true;
  render(<WhatsNewPhrases block={block} />);

  expect(screen.queryByTestId('stage-icon')).toBeNull();
  expect(screen.getByText('whatsNew.meal.description')).toBeTruthy();
});
