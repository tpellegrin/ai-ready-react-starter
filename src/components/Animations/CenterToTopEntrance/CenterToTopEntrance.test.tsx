/** @vitest-environment jsdom */
import { act, render, screen } from '@testing-library/react';

import { OverlayRoleContext } from 'utils/transitions/overlayRole';

import { CenterToTopEntrance } from './index';

describe('CenterToTopEntrance', () => {
  const matchMedia = window.matchMedia;
  const onDone = vi.fn();
  const ui = (props: { skipHold?: boolean } = {}) => (
    <CenterToTopEntrance
      delayMs={1000}
      durationMs={400}
      onDone={onDone}
      {...props}
    >
      <h1>Welcome</h1>
    </CenterToTopEntrance>
  );

  beforeEach(() => {
    vi.useFakeTimers();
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
  /** What is on the page for good (the other copy is in the center). */
  const inPlace = () =>
    document.querySelector('[data-static-hero]') as HTMLElement;

  it('holds the content in the center, then moves it to its place', async () => {
    render(ui());
    // One heading for screen readers, although it is there twice.
    expect(screen.getAllByRole('heading')).toHaveLength(1);
    expect(inPlace()).not.toBeVisible();
    await pass(1100);
    expect(onDone).not.toHaveBeenCalled();
    const moving = document.querySelector<HTMLElement>('[data-allow-motion]');
    expect(moving?.style.transition).toContain('400ms');

    // jsdom has no TransitionEvent.
    const end = Object.assign(new Event('transitionend', { bubbles: true }), {
      propertyName: 'transform',
    });
    act(() => {
      moving?.dispatchEvent(end);
    });
    await pass(0);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('heading')).toHaveLength(1);
    expect(inPlace()).toBeVisible();
    await pass(2000);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('arrives even when the browser never reports the end of the move', async () => {
    render(ui());
    await pass(1000 + 400 + 300);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(inPlace()).toBeVisible();
  });

  it('starts in its place for people who prefer less motion', async () => {
    window.matchMedia = (query: string) =>
      ({ matches: query.includes('reduced-motion') }) as MediaQueryList;
    render(ui());
    expect(inPlace()).toBeVisible();
    await pass(0);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('and when it should not hold, or its page is leaving', async () => {
    const { unmount } = render(ui({ skipHold: true }));
    expect(inPlace()).toBeVisible();
    unmount();
    onDone.mockClear();
    render(
      <OverlayRoleContext.Provider value="exit">
        {ui()}
      </OverlayRoleContext.Provider>,
    );
    expect(inPlace()).toBeVisible();
    await pass(2000);
    expect(onDone).not.toHaveBeenCalled();
  });
});
