/** @vitest-environment jsdom */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { server } from 'mocks/node';
import { renderApp } from 'test/app';

window.HTMLElement.prototype.scrollTo = vi.fn();

describe('lazy routes', () => {
  it('renders a lazy route on a deep link (first render)', async () => {
    renderApp({
      initialPath: '/lazy',
      pages: [
        {
          path: '/lazy',
          lazy: () => Promise.resolve({ Component: () => <h1>Loaded</h1> }),
        },
      ],
    });
    expect(
      await screen.findByRole('heading', { name: 'Loaded' }),
    ).toBeInTheDocument();
  });

  describe('when a chunk fails to load (e.g. after a deploy)', () => {
    const reload = vi.fn();
    beforeEach(() => {
      reload.mockClear();
      vi.stubGlobal('location', { ...window.location, reload });
    });
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    const openPage = async () => {
      renderApp({
        initialPath: '/lazy',
        pages: [
          {
            path: '/lazy',
            lazy: () =>
              Promise.reject(
                new TypeError(
                  'Failed to fetch dynamically imported module: /assets/index-old.js',
                ),
              ),
          },
        ],
      });
      expect(
        await screen.findByRole('heading', {
          name: 'This page could not be loaded',
        }),
      ).toBeInTheDocument();
      return screen.getByRole('button', { name: 'Reload page' });
    };
    const answerWith = (answer: () => Response) => {
      server.use(http.get(window.location.origin, answer));
    };

    it('offers a reload', async () => {
      answerWith(() => new HttpResponse('<!doctype html>'));
      await userEvent.click(await openPage());
      await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    });

    it('stays if nobody answers, and reloads if asked again', async () => {
      answerWith(() => HttpResponse.error());
      const button = await openPage();
      await userEvent.click(button);
      expect(
        await screen.findByText(/We couldn't reach the server/),
      ).toBeInTheDocument();
      expect(reload).not.toHaveBeenCalled();

      await userEvent.click(button);
      await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    });
  });

  it('keeps the generic error page for other route errors', async () => {
    renderApp({
      initialPath: '/lazy',
      pages: [{ path: '/lazy', lazy: () => Promise.reject(new Error('boom')) }],
    });
    expect(
      await screen.findByRole('heading', { name: 'Something went wrong' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reload page' })).toBeNull();
  });
});
