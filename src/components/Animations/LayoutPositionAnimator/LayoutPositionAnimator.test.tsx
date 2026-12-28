/** @vitest-environment jsdom */
import { act, render, screen } from '@testing-library/react';

import { LayoutPositionAnimator } from './index';

const ROW = 40;

describe('LayoutPositionAnimator', () => {
  const matchMedia = window.matchMedia;
  const list = (names: string[], props: { lockAxis?: 'x' | 'y' } = {}) => (
    <LayoutPositionAnimator as="ul" durationMs={200} {...props}>
      {names.map((name) => (
        <li key={name}>{name}</li>
      ))}
    </LayoutPositionAnimator>
  );
  const row = (name: string) => screen.getByText(name);
  const ends = (element: HTMLElement) =>
    act(() => {
      // jsdom has no TransitionEvent.
      const end = new Event('transitionend');
      element.dispatchEvent(Object.assign(end, { propertyName: 'transform' }));
    });

  beforeEach(() => {
    vi.useFakeTimers();
    // jsdom has no layout: one row below the other, in document order.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        const index = Array.from(this.parentElement?.children ?? []).indexOf(
          this,
        );
        return { left: 0, top: index * ROW } as DOMRect;
      },
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    window.matchMedia = matchMedia;
  });

  it('slides what changed its place, and leaves no trace afterwards', () => {
    const { rerender } = render(list(['a', 'b', 'c']));
    expect(row('a')).not.toHaveAttribute('style');

    rerender(list(['b', 'a', 'c']));
    for (const name of ['a', 'b']) {
      expect(row(name).style.transform).toBe('translate3d(0, 0, 0)');
      expect(row(name).style.transition).toContain('transform');
    }
    expect(row('c').style.transform).toBe('');

    ends(row('a'));
    expect(row('b').style.transition).toContain('transform');
    ends(row('b'));
    for (const name of ['a', 'b']) {
      expect(row(name).style.cssText).toBe('');
      expect(row(name)).not.toHaveAttribute('data-allow-motion');
    }
  });

  it('cleans up even when the browser never reports the end', () => {
    const { rerender } = render(list(['a', 'b']));
    rerender(list(['b', 'a']));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(row('a').style.cssText).toBe('');
  });

  it('keeps to its axis', () => {
    const { rerender } = render(list(['a', 'b'], { lockAxis: 'x' }));
    rerender(list(['b', 'a'], { lockAxis: 'x' }));
    expect(row('a').style.transform).toBe('');
  });

  it('does not move anything for people who prefer less motion', () => {
    window.matchMedia = (query: string) =>
      ({ matches: query.includes('reduced-motion') }) as MediaQueryList;
    const { rerender } = render(list(['a', 'b']));
    rerender(list(['b', 'a']));
    expect(row('a').style.transform).toBe('');
  });
});
