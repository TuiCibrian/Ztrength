import { fireEvent, render, screen } from '@testing-library/react';

import { InlineSetRow, SetTableHeader } from '../InlineSetRow';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('lucide-react-native', () => ({
  Check: () => null,
  SkipForward: () => null,
  Trophy: () => null,
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    skin: {},
    iconSize: { sm: 16, md: 18 },
    borderRadius: { tag: 4 },
    colors: {
      background: { primary: '#181818', card: '#181818', tint: '#181818' },
      accent: { primary: '#0a0' },
      status: { warning: '#f97316', info: '#3b82f6', error: '#ef4444' },
      text: { secondary: '#333', tertiary: '#000', primary: '#fff', onAccent: '#fff' },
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
jest.mock('@/components/theme/NumericTextField', () => ({
  NumericTextField: ({
    testID,
    value,
    onChangeText,
    editable,
    action,
    placeholder,
    accessibilityLabel,
    width,
  }: {
    testID?: string;
    value?: string;
    onChangeText?: (text: string) => void;
    editable?: boolean;
    placeholder?: string;
    accessibilityLabel?: string;
    action?: { accessibilityLabel: string; onPress: () => void };
    width?: number;
  }) => (
    <div>
      <input
        data-testid={testID}
        aria-label={accessibilityLabel}
        data-placeholder={placeholder ?? ''}
        data-width={width ?? ''}
        value={value ?? ''}
        readOnly={editable === false}
        onChange={(event) => onChangeText?.(event.target.value)}
      />
      {action ? (
        <button
          data-testid={`${testID}-action`}
          aria-label={action.accessibilityLabel}
          onClick={action.onPress}
        />
      ) : null}
    </div>
  ),
}));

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

function renderRow(
  completionStatus: string,
  onComplete = jest.fn(),
  onSetType = jest.fn(),
  options: {
    prescription?: any;
    previousColumn?: 'any' | 'routine';
    onEdit?: jest.Mock;
    isRecord?: boolean;
  } = {}
) {
  render(
    <InlineSetRow
      row={{ ...rowFor(completionStatus), prescription: options.prescription }}
      values={{ weight: '60', reps: '10' } as any}
      units="metric"
      weightUnit="kg"
      previousColumn={options.previousColumn ?? 'any'}
      isCurrent={false}
      busy={false}
      isRecord={options.isRecord}
      onEdit={options.onEdit ?? jest.fn()}
      onComplete={onComplete}
      onSetType={onSetType}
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

  it('opens the set type sheet from the set number', () => {
    const onSetType = jest.fn();
    renderRow('planned', jest.fn(), onSetType);
    fireEvent.click(screen.getByTestId('set-s1-details'));
    expect(onSetType).toHaveBeenCalledTimes(1);
  });

  it('shows the translated letter for drop and failure sets instead of a number', () => {
    render(
      <InlineSetRow
        row={{
          ...rowFor('planned'),
          set: { ...rowFor('planned').set, setType: 'drop_set' },
          workingNumber: null,
        }}
        values={{ weight: '60', reps: '10' } as any}
        units="metric"
        weightUnit="kg"
        isCurrent={false}
        busy={false}
        onEdit={jest.fn()}
        onComplete={jest.fn()}
        onSetType={jest.fn()}
      />
    );

    expect(screen.getByTestId('set-s1-details').textContent).toBe('trainingFlow.dropSetShort');
  });

  it('shows the cup on a record set and not on the others', () => {
    renderRow('performed', jest.fn(), jest.fn(), { isRecord: true });
    expect(screen.getByTestId('set-s1-record-cup').getAttribute('aria-label')).toBe(
      'workoutSession.record.cup'
    );
  });

  it('has no cup on a normal set', () => {
    renderRow('performed');
    expect(screen.queryByTestId('set-s1-record-cup')).toBeNull();
  });
});

describe('InlineSetRow previous column', () => {
  const prescription = {
    plan: { weightKg: 60, reps: 10 },
    recommendation: { weightKg: 60, reps: 10 },
    previous: { weightKg: 60, reps: 10 },
    routinePrevious: { weightKg: 40, reps: 8 },
  };

  it('shows and fills the last workout from any history by default', () => {
    const onEdit = jest.fn();
    renderRow('planned', jest.fn(), jest.fn(), { prescription, onEdit });
    const cell = screen.getByTestId('set-s1-previous');
    expect(cell.textContent).toContain('60 kg × 10');
    fireEvent.click(cell);
    expect(onEdit).toHaveBeenLastCalledWith(expect.objectContaining({ weight: '60', reps: '10' }));
  });

  it('shows and fills the routine previous when chosen', () => {
    const onEdit = jest.fn();
    renderRow('planned', jest.fn(), jest.fn(), {
      prescription,
      previousColumn: 'routine',
      onEdit,
    });
    const cell = screen.getByTestId('set-s1-previous');
    expect(cell.textContent).toContain('40 kg × 8');
    fireEvent.click(cell);
    expect(onEdit).toHaveBeenLastCalledWith(expect.objectContaining({ weight: '40', reps: '8' }));
  });

  it('shows a dash when the routine has no previous workout', () => {
    renderRow('planned', jest.fn(), jest.fn(), {
      prescription: { ...prescription, routinePrevious: undefined },
      previousColumn: 'routine',
    });
    expect(screen.queryByTestId('set-s1-previous')).toBeNull();
    expect(screen.getByTestId('set-s1').textContent).toContain('–');
  });
});

describe('InlineSetRow tracking fields', () => {
  it('shows only a time field with a timer action for a duration set', () => {
    const onRunTimer = jest.fn();
    render(
      <InlineSetRow
        row={
          {
            set: {
              ...baseSet,
              trackingType: 'duration',
              weight: 0,
              reps: 0,
              durationS: 45,
            },
            workingNumber: 1,
            prescription: undefined,
          } as any
        }
        values={{ weight: '0', reps: '0', duration: '0:45' } as any}
        units="metric"
        weightUnit="kg"
        previousColumn="any"
        isCurrent={false}
        busy={false}
        onEdit={jest.fn()}
        onComplete={jest.fn()}
        onSetType={jest.fn()}
        onRunTimer={onRunTimer}
      />
    );

    expect((screen.getByTestId('set-s1-duration') as HTMLInputElement).value).toBe('0:45');
    expect(screen.queryByTestId('set-s1-weight')).toBeNull();
    expect(screen.queryByTestId('set-s1-reps')).toBeNull();
    fireEvent.click(screen.getByTestId('set-s1-duration-action'));
    expect(onRunTimer).toHaveBeenCalledTimes(1);
  });

  it('shows an old performed set without time as weight x reps', () => {
    render(
      <InlineSetRow
        row={
          {
            set: {
              ...baseSet,
              trackingType: 'duration',
              completionStatus: 'performed',
              weight: 0,
              reps: 60,
            },
            workingNumber: 1,
            prescription: undefined,
          } as any
        }
        values={{ weight: '0', reps: '60' } as any}
        units="metric"
        weightUnit="kg"
        previousColumn="any"
        isCurrent={false}
        busy={false}
        onEdit={jest.fn()}
        onComplete={jest.fn()}
        onSetType={jest.fn()}
      />
    );

    expect(screen.getByText('0 kg × 60')).toBeTruthy();
    expect(screen.queryByTestId('set-s1-duration')).toBeNull();
  });

  it('shows a planned set of a timed exercise as time, not the old v8 fields', () => {
    const onEdit = jest.fn();
    render(
      <InlineSetRow
        row={
          {
            set: {
              ...baseSet,
              trackingType: 'duration',
              completionStatus: 'planned',
              weight: 12,
              reps: 60,
            },
            workingNumber: 1,
            prescription: {
              plan: { weightKg: 12, reps: 60 },
              recommendation: { weightKg: 12, reps: 60 },
              previous: { weightKg: 12, reps: 60 },
            },
          } as any
        }
        values={{ weight: '12', reps: '60' } as any}
        units="metric"
        weightUnit="kg"
        previousColumn="any"
        isCurrent
        busy={false}
        onEdit={onEdit}
        onComplete={jest.fn()}
        onSetType={jest.fn()}
      />
    );

    expect((screen.getByTestId('set-s1-duration') as HTMLInputElement).value).toBe('');
    expect(screen.queryByTestId('set-s1-weight')).toBeNull();
    expect(screen.queryByTestId('set-s1-reps')).toBeNull();
  });

  it('leaves an empty time for a projected planned set and hides its leftover reps', () => {
    render(
      <InlineSetRow
        row={
          {
            set: {
              ...baseSet,
              trackingType: 'duration',
              completionStatus: 'planned',
              weight: 0,
              reps: 14,
            },
            workingNumber: 1,
            prescription: undefined,
          } as any
        }
        values={{ weight: '0', reps: '14', duration: '' } as any}
        units="metric"
        weightUnit="kg"
        previousColumn="any"
        isCurrent
        busy={false}
        onEdit={jest.fn()}
        onComplete={jest.fn()}
        onSetType={jest.fn()}
      />
    );

    expect((screen.getByTestId('set-s1-duration') as HTMLInputElement).value).toBe('');
    expect(screen.queryByTestId('set-s1-weight')).toBeNull();
    expect(screen.queryByTestId('set-s1-reps')).toBeNull();
    expect(screen.queryByDisplayValue('14')).toBeNull();
  });

  it('hides the automatic 0 RIR under a failure letter, but shows a rating the person gave', () => {
    const failureSet = {
      ...baseSet,
      setType: 'failure',
      trackingType: null,
      prescriptionJson: JSON.stringify({
        plan: { weightKg: 60, reps: 10 },
        recommendation: { weightKg: 60, reps: 10 },
        failureRir: true,
      }),
    } as any;
    const { rerender } = render(
      <InlineSetRow
        row={{ set: failureSet, workingNumber: null, prescription: undefined } as any}
        draft={undefined}
        values={{ weight: '60', reps: '10', rir: '0' } as any}
        units="metric"
        weightUnit="kg"
        previousColumn="any"
        isCurrent={false}
        busy={false}
        onEdit={jest.fn()}
        onComplete={jest.fn()}
        onSetType={jest.fn()}
      />
    );
    expect(screen.queryByText('trainingFlow.rir')).toBeNull();

    rerender(
      <InlineSetRow
        row={{ set: failureSet, workingNumber: null, prescription: undefined } as any}
        draft={{ rir: '0' }}
        values={{ weight: '60', reps: '10', rir: '0' } as any}
        units="metric"
        weightUnit="kg"
        previousColumn="any"
        isCurrent={false}
        busy={false}
        onEdit={jest.fn()}
        onComplete={jest.fn()}
        onSetType={jest.fn()}
      />
    );
    expect(screen.getByText('trainingFlow.rir')).toBeTruthy();
  });

  it('colours the set marks from the theme status tokens', () => {
    render(
      <InlineSetRow
        row={
          {
            set: { ...baseSet, setType: 'drop_set', trackingType: null },
            workingNumber: null,
            prescription: undefined,
          } as any
        }
        values={{ weight: '60', reps: '10' } as any}
        units="metric"
        weightUnit="kg"
        previousColumn="any"
        isCurrent={false}
        busy={false}
        onEdit={jest.fn()}
        onComplete={jest.fn()}
        onSetType={jest.fn()}
      />
    );

    expect(screen.getByText('trainingFlow.dropSetShort').style.color).toBe('rgb(59, 130, 246)');
  });

  it.each([
    ['distance_duration', 'metric', 'KM'],
    ['distance_duration', 'imperial', 'MI'],
    ['distance_weight', 'metric', 'M'],
    ['distance_weight', 'imperial', 'YD'],
  ] as const)('heads %s in %s as %s', (trackingType, distanceUnits, label) => {
    render(
      <SetTableHeader weightUnit="kg" distanceUnits={distanceUnits} trackingType={trackingType} />
    );

    expect(screen.getByText(label)).toBeTruthy();
    expect(screen.queryByText('WORKOUTSESSION.DISTANCE')).toBeNull();
  });

  it('leaves room between the empty time placeholder and the timer icon', () => {
    render(
      <InlineSetRow
        row={
          {
            set: {
              ...baseSet,
              trackingType: 'duration',
              weight: 0,
              reps: 0,
              durationS: undefined,
            },
            workingNumber: 1,
            prescription: undefined,
          } as any
        }
        values={{ weight: '0', reps: '0', duration: '' } as any}
        units="metric"
        weightUnit="kg"
        previousColumn="any"
        isCurrent
        busy={false}
        onEdit={jest.fn()}
        onComplete={jest.fn()}
        onSetType={jest.fn()}
        onRunTimer={jest.fn()}
      />
    );

    const duration = screen.getByTestId('set-s1-duration');
    expect(Number(duration.getAttribute('data-width'))).toBeGreaterThanOrEqual(80);
    expect(duration.getAttribute('data-placeholder')).toBe('0:00');
    expect(screen.getByTestId('set-s1-duration-action')).toBeTruthy();
  });

  it('shows a distance placeholder and names the field with its unit', () => {
    render(
      <InlineSetRow
        row={
          {
            set: {
              ...baseSet,
              trackingType: 'distance_duration',
              weight: 0,
              reps: 0,
              distanceM: undefined,
              durationS: undefined,
            },
            workingNumber: 1,
            prescription: undefined,
          } as any
        }
        values={{ weight: '0', reps: '0', distance: '', duration: '' } as any}
        units="metric"
        weightUnit="kg"
        previousColumn="any"
        isCurrent
        busy={false}
        onEdit={jest.fn()}
        onComplete={jest.fn()}
        onSetType={jest.fn()}
      />
    );

    const distance = screen.getByTestId('set-s1-distance') as HTMLInputElement;
    const duration = screen.getByTestId('set-s1-duration') as HTMLInputElement;
    expect(distance.value).toBe('');
    expect(distance.getAttribute('data-placeholder')).toBe('0');
    expect(distance.getAttribute('aria-label')).toBe(
      'trainingFlow.setLabel, workoutSession.distance (km)'
    );
    expect(duration.value).toBe('');
    expect(duration.getAttribute('data-placeholder')).toBe('0:00');
  });

  it('keeps the skipped dash instead of the time and distance placeholders', () => {
    render(
      <InlineSetRow
        row={
          {
            set: {
              ...baseSet,
              trackingType: 'duration',
              completionStatus: 'skipped',
              weight: 0,
              reps: 0,
              durationS: undefined,
            },
            workingNumber: 1,
            prescription: undefined,
          } as any
        }
        values={{ weight: '0', reps: '0', duration: '' } as any}
        units="metric"
        weightUnit="kg"
        previousColumn="any"
        isCurrent={false}
        busy={false}
        onEdit={jest.fn()}
        onComplete={jest.fn()}
        onSetType={jest.fn()}
      />
    );

    expect(screen.getByTestId('set-s1-duration').getAttribute('data-placeholder')).toBe('–');
  });

  it('formats and fills previous distance in account units while weight keeps its override', () => {
    const onEdit = jest.fn();
    render(
      <InlineSetRow
        row={
          {
            set: {
              ...baseSet,
              trackingType: 'distance_weight',
              weight: 20,
              reps: 0,
              distanceM: 30,
            },
            workingNumber: 1,
            prescription: {
              plan: { weightKg: 20, reps: 0 },
              recommendation: { weightKg: 20, reps: 0 },
              previous: { weightKg: 20, reps: 0, distanceM: 30 },
            },
          } as any
        }
        values={{ weight: '44.09', reps: '', distance: '30' } as any}
        units="imperial"
        distanceUnits="metric"
        weightUnit="lb"
        previousColumn="any"
        isCurrent={false}
        busy={false}
        onEdit={onEdit}
        onComplete={jest.fn()}
        onSetType={jest.fn()}
      />
    );

    const cell = screen.getByTestId('set-s1-previous');
    expect(cell.textContent).toContain('30 m');
    expect(cell.textContent).toContain('44.1 lb');
    fireEvent.click(cell);
    expect(onEdit).toHaveBeenLastCalledWith(
      expect.objectContaining({ distance: '30', weight: '44.1' })
    );
  });
});
