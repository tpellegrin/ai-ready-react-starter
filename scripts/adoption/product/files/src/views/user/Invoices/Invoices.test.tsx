/** @vitest-environment jsdom */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import { appConfig } from 'config';
import { invoiceDb, invoiceHandlers } from 'features/invoices/mocks';
import { paths } from 'globals/paths';
import { server } from 'mocks/node';
import { renderApp } from 'test/app';
import { createFakeAuthAdapter, testUser } from 'test/auth';

window.HTMLElement.prototype.scrollTo = vi.fn();

/** What the feature's own tests cannot see: the list and its address. */
describe('Invoices page', () => {
  beforeEach(() => {
    invoiceDb.reset();
    server.use(...invoiceHandlers);
  });

  const open = (search = '') =>
    renderApp({
      adapter: createFakeAuthAdapter({ user: testUser }),
      initialPath: `${paths.invoices}${search}`,
    });
  const rowNames = () =>
    screen.getAllByRole('rowheader').map((cell) => cell.textContent);

  it('shows the list under the page title', async () => {
    open();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Invoices' }),
    ).toBeInTheDocument();
    expect(await screen.findAllByRole('rowheader')).toHaveLength(10);
  });

  it('restores a linked view and ignores what the address gets wrong', async () => {
    const { router } = open('?q=nordlys&sort=number&status=nope&ref=mail');
    await waitFor(() => expect(rowNames()[0]).toBe('INV-2026-102'));
    expect(screen.getByRole('searchbox')).toHaveValue('nordlys');
    // The invalid filter is gone; a parameter of somebody else is not.
    await waitFor(() =>
      expect(
        Object.fromEntries(new URLSearchParams(router().state.location.search)),
      ).toEqual({
        q: 'nordlys',
        sort: 'number',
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
      'Overdue',
    );
    await waitFor(() =>
      expect(router().state.location.search).toBe('?status=overdue'),
    );
    await waitFor(() => expect(rowNames()).toHaveLength(3));

    await router().navigate(-1);
    await waitFor(() => expect(router().state.location.search).toBe('?page=2'));
    await waitFor(() => expect(rowNames()).toHaveLength(10));
  });

  it('shows the latest search when an earlier answer arrives after it', async () => {
    server.use(
      http.get(`${appConfig.apiBaseUrl}/invoices`, async ({ request }) => {
        const q = new URL(request.url).searchParams.get('q') ?? '';
        if (q === 'fjord') await delay(400);
        return HttpResponse.json(invoiceDb.page({ q }));
      }),
    );
    const user = userEvent.setup();
    open();
    await screen.findAllByRole('rowheader');
    const box = screen.getByRole('searchbox');
    await user.type(box, 'fjord{Enter}');
    await user.clear(box);
    await user.type(box, '112{Enter}');
    await waitFor(() => expect(rowNames()).toEqual(['INV-2026-112']));
    await delay(500);
    expect(rowNames()).toEqual(['INV-2026-112']);
    expect(
      within(screen.getByRole('table')).getAllByRole('rowheader'),
    ).toHaveLength(1);
  });
});
