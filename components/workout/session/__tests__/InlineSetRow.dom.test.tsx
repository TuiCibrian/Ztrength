import { fireEvent, render, screen } from '@testing-library/react';

import { InlineSetRow } from '../InlineSetRow';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('lucide-react-native', () => ({ Check: () => null, SkipForward: () => null }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    skin: {},
    iconSize: { sm: 16, md: 18 },
    borderRadius: { tag: 4 },
    colors: {
      background: { ink10: '#eee' },
      accent: { primary: '#0a0' },
      text: { secondary: '#333', tertiary: '#000', onAccent: '#fff' },
    },
  }),
}));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number) => String(value),
  }),
}));
jest.mock('@/utils/skin', () => ({ isPlated: () => false, isRelief: () => false }));
jest.mock('@/components/theme/NumericTextField', () => ({ NumericTextField: () => null }));

const baseSet = {
  id: 's1',
  weight: 60,
  reps: 10,
  completionStatus: 'planned',
  restTimeAfter: 60,
  adjustment: null,
};

function rowFor(completionStatus: string) {
  return {
    set: { ...baseSet, completionStatus },
    workingNumber: 1,
    prescription: undefined,
  } as any;
}

function renderRow(completionStatus: string, onComplete = jest.fn(), onDetails = jest.fn()) {
  render(
    <InlineSetRow
      row={rowFor(completionStatus)}
      values={{ weight: '60', reps: '10' } as any}
      units="metric"
      weightUnit="kg"
      isCurrent={false}
      busy={false}
      onEdit={jest.fn()}
      onComplete={onComplete}
      onDetails={onDetails}
    />
  );
  return onComplete;
}

describe('InlineSetRow check button', () => {
  it('names a planned set as complete', () => {
    renderRow('planned');
    expect(screen.getByTestId('set-s1-complete').getAttribute('aria-label')).toBe(
      'trainingFlow.complete'
    );
  });

  it('names a skipped set as unskip, and still reports the tap', () => {
    const onComplete = renderRow('skipped');
    const button = screen.getByTestId('set-s1-complete');
    expect(button.getAttribute('aria-label')).toBe('trainingFlow.unskip');
    fireEvent.click(button);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('names a performed set as reopen', () => {
    renderRow('performed');
    expect(screen.getByTestId('set-s1-complete').getAttribute('aria-label')).toBe(
      'trainingFlow.reopen'
    );
  });

  it('opens the set details from the set number', () => {
    const onDetails = jest.fn();
    renderRow('planned', jest.fn(), onDetails);
    fireEvent.click(screen.getByTestId('set-s1-details'));
    expect(onDetails).toHaveBeenCalledTimes(1);
  });
});
