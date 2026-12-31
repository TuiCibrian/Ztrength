/**
 * @jest-environment jsdom
 */
import { act, renderHook } from '@testing-library/react';

import { useRestBarState } from '../useRestBarState';

const idle = { view: 'inline', resting: false, restId: 1, autoStart: true } as const;

describe('useRestBarState', () => {
  it('stays out of the way until a rest runs or the clock is pressed', () => {
    const { result, rerender } = renderHook((props) => useRestBarState(props), {
      initialProps: idle as Parameters<typeof useRestBarState>[0],
    });
    expect(result.current.visible).toBe(false);

    act(() => result.current.pressClock());
    expect(result.current.visible).toBe(true);

    act(() => result.current.pressClock());
    expect(result.current.visible).toBe(false);

    rerender({ ...idle, resting: true, restId: 2 });
    expect(result.current.visible).toBe(true);
    expect(result.current.expanded).toBe(false);
  });

  it('opens the panel from the clock while resting, and closes it for the next rest', () => {
    const { result, rerender } = renderHook((props) => useRestBarState(props), {
      initialProps: { ...idle, resting: true } as Parameters<typeof useRestBarState>[0],
    });
    act(() => result.current.pressClock());
    expect(result.current.expanded).toBe(true);

    rerender({ ...idle, resting: true, restId: 2 });
    expect(result.current.expanded).toBe(false);
  });

  it('keeps the start button in reach when rests do not start by themselves', () => {
    const { result } = renderHook(() => useRestBarState({ ...idle, autoStart: false }));
    expect(result.current.visible).toBe(true);
  });

  it('always shows in the guided view, open while resting', () => {
    const { result } = renderHook(() =>
      useRestBarState({ ...idle, view: 'guided', resting: true })
    );
    expect(result.current).toMatchObject({ visible: true, expanded: true });
  });
});
