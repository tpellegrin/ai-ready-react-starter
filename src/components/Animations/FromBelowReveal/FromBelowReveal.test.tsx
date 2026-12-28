/** @vitest-environment jsdom */
import { act, render, screen } from '@testing-library/react';

import { OverlayRoleContext } from 'utils/transitions/overlayRole';

import { FromBelowReveal } from './index';

/** jsdom has no matchMedia: without one, motion is welcome. */
const preferReducedMotion = () => {
  window.matchMedia = (query: string) =>
    ({ matches: query.includes('reduced-motion') }) as MediaQueryList;
};

describe('FromBelowReveal', () => {
  const matchMedia = window.matchMedia;
  const onReveal = vi.fn();
  const onDone = vi.fn();
  const ui = (props: { in?: boolean } = {}) => (
    <FromBelowReveal
      delayMs={100}
      durationMs={200}
      onReveal={onReveal}
      onDone={onDone}
      {...props}
    >
      <p>Hello</p>
    </FromBelowReveal>
  );

  beforeEach(() => {
    vi.useFakeTimers();
    onReveal.mockClear();
    onDone.mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
    window.matchMedia = matchMedia;
  });
  /** Time in small portions, so that React can render in between. */
  const pass = async (ms: number) => {
    for (let left = ms; left >= 0; left -= 50) {
      await act(() => vi.advanceTimersByTimeAsync(Math.min(left, 50)));
    }
  };

  it('reveals once, and is done after its delay and duration', async () => {
    const { rerender } = render(ui());
    expect(onReveal).not.toHaveBeenCalled();
    await pass(50);
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
    rerender(ui());
    await pass(300);
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('is hidden from everyone until it should show, and can do it again', async () => {
    const { rerender } = render(ui({ in: false }));
    await pass(500);
    expect(screen.getByText('Hello').closest('[aria-hidden="true"]')).not.toBe(
      null,
    );
    expect(onReveal).not.toHaveBeenCalled();
    for (const times of [1, 2]) {
      rerender(ui({ in: true }));
      await pass(500);
      expect(screen.getByText('Hello').closest('[aria-hidden="true"]')).toBe(
        null,
      );
      expect(onDone).toHaveBeenCalledTimes(times);
      rerender(ui({ in: false }));
    }
  });

  it('says nothing after it is gone', async () => {
    const { unmount } = render(ui());
    await pass(50);
    unmount();
    await pass(500);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('does not make people wait who prefer less motion', async () => {
    preferReducedMotion();
    render(ui());
    expect(onReveal).toHaveBeenCalledTimes(1);
    await pass(0);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('is simply there on a page that is leaving', async () => {
    render(
      <OverlayRoleContext.Provider value="exit">
        {ui()}
      </OverlayRoleContext.Provider>,
    );
    expect(screen.getByText('Hello')).toBeInTheDocument();
    await pass(500);
    expect(onReveal).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });
});
