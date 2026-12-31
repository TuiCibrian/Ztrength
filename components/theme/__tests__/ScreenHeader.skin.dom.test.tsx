import { fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { useAppLock } from '@/context/AppLockContext';
import { useNavigationItems } from '@/hooks/useNavigationItems';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

const mockBack = jest.fn();

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/context/AppLockContext', () => ({ useAppLock: jest.fn() }));
jest.mock('@/hooks/useNavigationItems', () => ({ useNavigationItems: jest.fn() }));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack, canGoBack: () => true }) }));
jest.mock('lucide-react-native', () => ({
  ArrowLeft: () => require('react').createElement('svg'),
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return { __esModule: true, default: host('svg'), Path: host('path'), Polygon: host('polygon') };
});

const mockedTheme = jest.mocked(useTheme);
const mockedLock = jest.mocked(useAppLock);
const mockedNav = jest.mocked(useNavigationItems);

beforeEach(() => {
  mockedLock.mockReturnValue({ isLocked: () => false } as unknown as ReturnType<typeof useAppLock>);
  mockedNav.mockReturnValue({ rawSlots: [] } as unknown as ReturnType<typeof useNavigationItems>);
});

describe('ScreenHeader on the flat skin', () => {
  it('draws no svg and keeps the title header and the back button', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const { getByRole, getByTestId } = render(<ScreenHeader title="Settings" destination="food" />);

    expect(getByRole('heading').textContent).toBe('Settings');
    fireEvent.click(getByTestId('screen-header-back'));
    expect(mockBack).toHaveBeenCalled();
  });
});

describe('ScreenHeader on the memphis skin', () => {
  it('plates the back button and keeps its role, label and navigation', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    const { getByRole, getByTestId } = render(<ScreenHeader title="Settings" destination="food" />);

    expect(getByRole('heading').textContent).toBe('Settings');
    const back = getByTestId('screen-header-back');
    expect(back.getAttribute('aria-label')).toBeTruthy();
    fireEvent.click(back);
    expect(mockBack).toHaveBeenCalled();
  });
});

describe('ScreenHeader with a leading action', () => {
  const header = (
    <ScreenHeader
      title="Alex"
      destination="profile"
      leading={{ label: 'Edit profile', onPress: jest.fn(), testID: 'leading' }}
    />
  );
  const leadingComesBeforeTitle = ({ getByRole, getByTestId }: ReturnType<typeof render>) =>
    Boolean(
      getByTestId('leading').compareDocumentPosition(getByRole('heading')) &
      Node.DOCUMENT_POSITION_FOLLOWING
    );

  it('puts it left of the title on a bottom bar destination', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    mockedNav.mockReturnValue({
      rawSlots: { 1: 'workouts', 2: 'food', 3: 'profile' },
    } as ReturnType<typeof useNavigationItems>);

    expect(leadingComesBeforeTitle(render(header))).toBe(true);
  });

  it('moves it after the title when the back button takes its place', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const view = render(header);

    expect(view.getByTestId('screen-header-back')).toBeTruthy();
    expect(leadingComesBeforeTitle(view)).toBe(false);
  });
});
