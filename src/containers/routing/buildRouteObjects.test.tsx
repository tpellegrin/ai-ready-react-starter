/** @vitest-environment jsdom */
import { act, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

import type { RouteType } from 'globals/types';
import { renderWithProviders } from 'test/utils';

import { buildRouteObjects } from './buildRouteObjects';

window.HTMLElement.prototype.scrollTo = vi.fn();

const page = (path: string, title: string): RouteType => ({
  path,
  element: <h1>{title}</h1>,
});
const steps = [
  page('/flow/order/size', 'Which size?'),
  page('/flow/order/color', 'Which color?'),
];

const open = (
  pages: RouteType[],
  path: string,
  unknownRoute: ReactNode = <h1>Not found</h1>,
) => {
  const router = createMemoryRouter(buildRouteObjects(pages, unknownRoute), {
    initialEntries: [path],
  });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
};

describe('buildRouteObjects', () => {
  it('opens pages, steps and, for the rest, the unknown route', async () => {
    const router = open(
      [page('/', 'Start'), ...steps],
      steps[1]?.path ?? 'missing',
    );
    expect(await screen.findByRole('heading')).toHaveTextContent(
      'Which color?',
    );
    await act(() => router.navigate('/'));
    expect(
      await screen.findByRole('heading', { name: 'Start' }),
    ).toBeInTheDocument();
    await act(() => router.navigate('/elsewhere'));
    expect(
      await screen.findByRole('heading', { name: 'Not found' }),
    ).toBeInTheDocument();
  });

  it('without a page at "/", starts with the first step of the flow', async () => {
    const router = open([page('/help', 'Help'), ...steps], '/');
    expect(
      await screen.findByRole('heading', { name: 'Which size?' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/flow/order/size');
  });

  it('with neither, "/" is an unknown address, not an empty page', async () => {
    open([page('/help', 'Help')], '/');
    expect(
      await screen.findByRole('heading', { name: 'Not found' }),
    ).toBeInTheDocument();
  });

  it('leaves "/" alone when another router takes over there', async () => {
    const router = open(steps, '/flow/order/size', null);
    expect(
      await screen.findByRole('heading', { name: 'Which size?' }),
    ).toBeInTheDocument();
    await act(() => router.navigate('/'));
    expect(router.state.location.pathname).toBe('/');
  });
});
