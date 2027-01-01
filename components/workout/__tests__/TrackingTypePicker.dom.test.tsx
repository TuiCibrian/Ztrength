import { fireEvent, render, screen } from '@testing-library/react';

import { TrackingTypePicker } from '@/components/workout/TrackingTypePicker';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({
    visible,
    title,
    items,
  }: {
    visible: boolean;
    title: string;
    items: {
      title: string;
      description?: string;
      selected?: boolean;
      testID?: string;
      onPress: () => void;
    }[];
  }) =>
    visible ? (
      <div data-testid="type-menu" data-title={title}>
        {items.map((item) => (
          <button
            key={item.testID ?? item.title}
            data-testid={item.testID}
            data-selected={item.selected ? 'true' : 'false'}
            onClick={item.onPress}
          >
            <span>{item.title}</span>
            <span>{item.description}</span>
          </button>
        ))}
      </div>
    ) : null,
}));

describe('TrackingTypePicker', () => {
  it('starts at Weight and reps with its example when the value is missing or null', () => {
    render(<TrackingTypePicker value={null} onChange={jest.fn()} />);

    expect(screen.getByText('exercises.trackingTypes.weight_reps')).toBeTruthy();
    expect(screen.getByText('exercises.trackingTypes.descriptions.weight_reps')).toBeTruthy();
  });

  it('shows the current type and example', () => {
    render(<TrackingTypePicker value="duration" onChange={jest.fn()} />);

    expect(screen.getByText('exercises.trackingTypes.duration')).toBeTruthy();
    expect(screen.getByText('exercises.trackingTypes.descriptions.duration')).toBeTruthy();
  });

  it('lists all eight types with their example and marks the selected one', () => {
    render(<TrackingTypePicker value="reps_only" onChange={jest.fn()} />);

    fireEvent.click(screen.getByTestId('tracking-type-picker'));

    expect(screen.getByTestId('type-menu').dataset.title).toBe('exercises.trackingTypes.title');
    for (const type of [
      'weight_reps',
      'reps_only',
      'bodyweight_weighted',
      'bodyweight_assisted',
      'duration',
      'duration_weight',
      'distance_duration',
      'distance_weight',
    ]) {
      const option = screen.getByTestId(`tracking-type-option-${type}`);
      expect(option.textContent).toContain(`exercises.trackingTypes.${type}`);
      expect(option.textContent).toContain(`exercises.trackingTypes.descriptions.${type}`);
    }
    expect(screen.getByTestId('tracking-type-option-reps_only').dataset.selected).toBe('true');
    expect(screen.getByTestId('tracking-type-option-duration').dataset.selected).toBe('false');
  });

  it('reports the type picked', () => {
    const onChange = jest.fn();
    render(<TrackingTypePicker value={null} onChange={onChange} />);

    fireEvent.click(screen.getByTestId('tracking-type-picker'));
    fireEvent.click(screen.getByTestId('tracking-type-option-weight_reps'));
    fireEvent.click(screen.getByTestId('tracking-type-option-distance_weight'));

    expect(onChange).toHaveBeenNthCalledWith(1, 'weight_reps');
    expect(onChange).toHaveBeenNthCalledWith(2, 'distance_weight');
  });

  it('shows a bundled exercise type without any picker control', () => {
    render(<TrackingTypePicker value="bodyweight_weighted" readOnly />);

    expect(screen.getByTestId('tracking-type-readonly')).toBeTruthy();
    expect(screen.getByText('exercises.trackingTypes.bodyweight_weighted')).toBeTruthy();
    expect(
      screen.getByText('exercises.trackingTypes.descriptions.bodyweight_weighted')
    ).toBeTruthy();
    expect(screen.queryByTestId('tracking-type-picker')).toBeNull();
    expect(screen.getByText('exercises.trackingTypes.title')).toBeTruthy();
  });
});
