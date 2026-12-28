/** @vitest-environment jsdom */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import { appConfig } from 'config';
import { __entity__Db, __entity__Handlers } from 'features/__feature_path__/mocks';
import { paths } from 'globals/paths';
import { server } from 'mocks/node';
import { renderApp } from 'test/app';
// gen:user-start
import { createFakeAuthAdapter, testUser } from 'test/auth';
// gen:user-end

window.HTMLElement.prototype.scrollTo = vi.fn();

/** What the feature's own tests cannot see: the list and its address. */
describe('__Name__ page', () => {
  beforeEach(() => {
    __entity__Db.reset();
    server.use(...__entity__Handlers);
  });

  const open = (search = '') =>
    renderApp({
      // gen:user-start
      adapter: createFakeAuthAdapter({ user: testUser }),
      // gen:user-end
      initialPath: `${paths.__key__}${search}`,
    });
  const rowNames = () =>
    screen.getAllByRole('rowheader').map((cell) => cell.textContent);

  it('shows the list under the page title', async () => {
    open();
    expect(
      await screen.findByRole('heading', { level: 1, name: '__title__' }),
    ).toBeInTheDocument();
    expect(await screen.findAllByRole('rowheader')).toHaveLength(10);
  });

  it('restores a linked view and ignores what the address gets wrong', async () => {
    const { router } = open('?q=__entity_title__ 0&sort=name&status=nope&ref=mail');
    await waitFor(() => expect(rowNames()[0]).toBe('__EntityTitle__ 01'));
    expect(screen.getByRole('searchbox')).toHaveValue('__entity_title__ 0');
    // The invalid filter is gone; a parameter of somebody else is not.
    await waitFor(() =>
      expect(Object.fromEntries(new URLSearchParams(router().state.location.search))).toEqual({
        q: '__entity_title__ 0',
        sort: 'name',
        ref: 'mail',
      }),
    );
  });

  it('starts at page 1 for a new filter, and Back returns to the page before', async () => {
    const user = userEvent.setup();
    const { router } = open('?page=2');
    await screen.findAllByRole('rowheader');
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Status' }),
      'Archived',
    );
    await waitFor(() =>
      expect(router().state.location.search).toBe('?status=archived'),
    );
    await waitFor(() => expect(rowNames()).toHaveLength(5));

    await router().navigate(-1);
    await waitFor(() => expect(router().state.location.search).toBe('?page=2'));
    await waitFor(() => expect(rowNames()).toHaveLength(10));
  });

  it('shows the latest search when an earlier answer arrives after it', async () => {
    server.use(
      http.get(`${appConfig.apiBaseUrl}/__feature_path__`, async ({ request }) => {
        const q = new URL(request.url).searchParams.get('q') ?? '';
        if (q === '0') await delay(400);
        return HttpResponse.json(__entity__Db.page({ q }));
      }),
    );
    const user = userEvent.setup();
    open();
    await screen.findAllByRole('rowheader');
    const box = screen.getByRole('searchbox');
    await user.type(box, '0{Enter}');
    await user.clear(box);
    await user.type(box, '12{Enter}');
    await waitFor(() => expect(rowNames()).toEqual(['__EntityTitle__ 12']));
    await delay(500);
    expect(rowNames()).toEqual(['__EntityTitle__ 12']);
    expect(
      within(screen.getByRole('table')).getAllByRole('rowheader'),
    ).toHaveLength(1);
  });
});
