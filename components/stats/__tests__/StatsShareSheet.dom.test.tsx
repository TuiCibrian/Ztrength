import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

import { StatsShareSheet } from '@/components/stats/StatsShareSheet';
import type { StatsPeriodComparison } from '@/utils/trainingStats/totals';

const mockCaptureAndShare = jest.fn();

jest.mock('react-i18next', () => {
  const flatten = (node: unknown, prefix = '', out: Record<string, string> = {}) => {
    if (typeof node === 'string') {
      out[prefix] = node;
      return out;
    }
    if (node && typeof node === 'object') {
      for (const [key, value] of Object.entries(node)) {
        flatten(value, prefix ? `${prefix}.${key}` : key, out);
      }
    }
    return out;
  };
  const flat = {
    ...flatten(require('@/lang/locales/en-us/common.json')),
    ...flatten(require('@/lang/locales/en-us/profileHome.json')),
    ...flatten(require('@/lang/locales/en-us/workoutSession.json')),
  };
  return {
    initReactI18next: { type: '3rdParty', init: () => undefined },
    useTranslation: () => ({
      i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
      t: (key: string, options?: Record<string, unknown>) => {
        let template = flat[key];
        if (template === undefined && typeof options?.count === 'number') {
          template = flat[`${key}_${options.count === 1 ? 'one' : 'other'}`];
        }
        return (template ?? key).replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
          String(options?.[name] ?? '')
        );
      },
    }),
  };
});
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    getThemePreference: jest.fn(async () => null),
    get: jest.fn(async () => null),
  },
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    visible,
    title,
    children,
    footer,
  }: {
    visible: boolean;
    title: string;
    children?: React.ReactNode;
    footer?: React.ReactNode;
  }) =>
    visible ? (
      <div>
        <h1>{title}</h1>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    testID,
    loading,
  }: {
    label: string;
    onPress: () => void;
    testID?: string;
    loading?: boolean;
  }) => (
    <button type="button" data-testid={testID} disabled={loading} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/hooks/useChartCapture', () => ({
  useChartCapture: () => {
    const { useRef } = require('react');
    return {
      captureRef: useRef(null),
      isCapturing: false,
      captureAndShare: mockCaptureAndShare,
    };
  },
}));
jest.mock('lucide-react-native', () => new Proxy({ __esModule: true }, { get: () => () => null }));
jest.mock('react-native-svg', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const element =
    (tag: string) =>
    ({ children, ...props }: Record<string, unknown>) =>
      createElement(tag, props, children as never);

  return {
    Line: element('line'),
    Polygon: element('polygon'),
    Svg: element('svg'),
    Text: element('text'),
  };
});

const comparison: StatsPeriodComparison = {
  period: '30d',
  range: {
    period: '30d',
    current: { start: 1, endExclusive: 2 },
    previous: null,
  },
  totals: {
    workouts: 2,
    durationMs: 5_400_000,
    averageDurationMs: 2_700_000,
    volumeKg: 3500,
    sets: 4,
  },
  previous: null,
  difference: null,
};

const radarData = [
  { key: 'chest', label: 'Chest', value: 3, previous: 1 },
  { key: 'back', label: 'Back', value: 0, previous: 0 },
  { key: 'shoulders', label: 'Shoulders', value: 1.5, previous: 0.5 },
  { key: 'legs', label: 'Legs', value: 1, previous: 0 },
  { key: 'arms', label: 'Arms', value: 1.5, previous: 0.5 },
  { key: 'abs', label: 'Abs', value: 0, previous: 0 },
];

describe('StatsShareSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('previews the totals and the radar without name or body data and shares it', () => {
    render(
      <StatsShareSheet
        visible
        onClose={jest.fn()}
        comparison={comparison}
        radarData={radarData}
        period="30d"
        units="metric"
      />
    );

    expect(screen.getByText('Share statistics')).toBeTruthy();
    const card = screen.getByTestId('stats-share-card');
    expect(card.textContent).toContain('Statistics');
    expect(card.textContent).toContain('30 days');
    expect(screen.getByTestId('stats-share-total-workouts').textContent).toBe('2');
    expect(screen.getByTestId('stats-share-total-duration').textContent).toBe('1 h 30 min');
    expect(screen.getByTestId('stats-share-total-volume').textContent).toBe('3,500 kg');
    expect(screen.getByTestId('stats-share-total-sets').textContent).toBe('4');
    expect(screen.getByTestId('stats-share-radar').getAttribute('role')).toBe('img');
    expect(card.textContent).not.toContain('Body and food progress');
    expect(
      screen.getByText('Shows your totals and muscle split. No name or body data.')
    ).toBeTruthy();

    fireEvent.click(screen.getByTestId('stats-share-confirm'));
    expect(mockCaptureAndShare).toHaveBeenCalledWith('statistics-30d');
  });

  it('leaves the empty radar out of the share image', () => {
    render(
      <StatsShareSheet
        visible
        onClose={jest.fn()}
        comparison={comparison}
        radarData={radarData.map((item) => ({ ...item, value: 0, previous: 0 }))}
        period="30d"
        units="metric"
      />
    );

    expect(screen.getByTestId('stats-share-card')).toBeTruthy();
    expect(screen.queryByTestId('stats-share-radar')).toBeNull();
  });

  it('renders nothing while closed', () => {
    render(
      <StatsShareSheet
        visible={false}
        onClose={jest.fn()}
        comparison={comparison}
        radarData={radarData}
        period="30d"
        units="metric"
      />
    );

    expect(screen.queryByTestId('stats-share-card')).toBeNull();
    expect(screen.queryByTestId('stats-share-confirm')).toBeNull();
  });
});
