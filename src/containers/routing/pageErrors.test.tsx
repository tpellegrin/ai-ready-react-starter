/** @vitest-environment jsdom */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { RouteType } from 'globals/types';
import { renderApp } from 'test/app';

window.HTMLElement.prototype.scrollTo = vi.fn();

const crash = new Error('customers is not iterable');
const Broken = (): never => {
  throw crash;
};

describe('a page that fails', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  /** What an error-reporting service would get (utils/async). */
  const reported = () =>
    vi
      .mocked(console.error)
      .mock.calls.filter(([label]) => label === '[unexpected]')
      .map(([, error]: unknown[]) => error);

  it.each<[string, RouteType]>([
    ['crashes', { path: '/broken', Component: Broken }],
    [
      'crashes after it was loaded',
      {
        path: '/broken',
        lazy: () => Promise.resolve({ Component: Broken }),
      },
    ],
    [
      'cannot be loaded',
      { path: '/broken', lazy: () => Promise.reject(crash) },
    ],
  ])('is replaced by the error page and reported if it %s', async (_, page) => {
    renderApp({
      initialPath: '/broken',
      pages: [{ path: '/', Component: () => <h1>Start</h1> }, page],
    });
    expect(
      await screen.findByRole('heading', { name: 'Something went wrong' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(crash.message)).toBeNull();
    expect(reported()).toEqual([crash]);

    await userEvent.click(screen.getByRole('link', { name: 'Go back home' }));
    expect(
      await screen.findByRole('heading', { name: 'Start' }),
    ).toBeInTheDocument();
  });

  it.each(['/broken', '/flow/order/broken'])(
    'has one main and one h1, at %s',
    async (path) => {
      renderApp({ initialPath: path, pages: [{ path, Component: Broken }] });
      const heading = await screen.findByRole('heading', { level: 1 });
      expect(heading).toHaveTextContent('Something went wrong');
      expect(screen.getByRole('alert')).toContainElement(heading);
      expect(screen.getByRole('main')).toContainElement(heading);
    },
  );

  it('reports nothing for an address nobody has a page for', async () => {
    renderApp({
      initialPath: '/nowhere',
      pages: [{ path: '/', Component: () => <h1>Start</h1> }],
    });
    expect(
      await screen.findByRole('heading', { name: 'Page not found' }),
    ).toBeInTheDocument();
    expect(reported()).toEqual([]);
  });
});
