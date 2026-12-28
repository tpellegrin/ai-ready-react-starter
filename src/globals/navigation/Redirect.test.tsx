/** @vitest-environment jsdom */
import { act, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

import { Redirect } from './Redirect';

const open = (to: string, isLoaded: Promise<void> = Promise.resolve()) => {
  const router = createMemoryRouter([
    { path: '/', element: <p>start</p> },
    { path: '/old', element: <Redirect to={to} /> },
    {
      path: '/new',
      lazy: async () => {
        await isLoaded;
        return { Component: () => <p>new page</p> };
      },
    },
  ]);
  render(<RouterProvider router={router} />);
  return router;
};

describe('Redirect', () => {
  it('takes the place of the old address: Back does not return to it', async () => {
    const router = open('/new');
    await act(() => router.navigate('/old'));
    expect(await screen.findByText('new page')).toBeInTheDocument();

    await act(() => router.navigate(-1));
    expect(await screen.findByText('start')).toBeInTheDocument();
  });

  it('goes again when somebody asks twice while the next page loads', async () => {
    let finishLoading = () => {};
    const router = open(
      '/new',
      new Promise((resolve) => {
        finishLoading = resolve;
      }),
    );
    await act(() => router.navigate('/old'));
    await act(() => router.navigate('/old'));
    finishLoading();

    expect(await screen.findByText('new page')).toBeInTheDocument();
  });

  it('does not run in circles when it leads to where it is', async () => {
    const router = open('/old?tab=a');
    let navigations = 0;
    router.subscribe(() => {
      navigations += 1;
      if (navigations > 5) router.dispose(); // A failure, not a test that hangs.
    });
    await act(() => router.navigate('/old?tab=a'));

    expect(navigations).toBe(1);
  });
});
