/** @vitest-environment jsdom */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { invoiceDb, invoiceHandlers } from 'features/invoices/mocks';
import { buildPath } from 'globals/navigation/pathParams';
import { paths } from 'globals/paths';
import { server } from 'mocks/node';
import { renderApp } from 'test/app';
import { createFakeAuthAdapter, testUser } from 'test/auth';

window.HTMLElement.prototype.scrollTo = vi.fn();

describe('InvoiceDetail page', () => {
  beforeEach(() => {
    invoiceDb.reset();
    server.use(...invoiceHandlers);
  });

  const open = (id: string) =>
    renderApp({
      adapter: createFakeAuthAdapter({ user: testUser }),
      initialPath: buildPath(paths.invoiceDetail, { id }),
    });

  it('opens a record from its address, with the way back to the list', async () => {
    const user = userEvent.setup();
    const { router } = open('inv-107');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'INV-2026-107' }),
    ).toBeInTheDocument();
    expect(document.title).toMatch('INV-2026-107 · ');
    expect(
      await screen.findByRole('list', { name: 'Attachments' }),
    ).toBeInTheDocument();
    // The last one: the navigation may link the list, too.
    const back = screen.getAllByRole('link', { name: 'Invoices' }).at(-1);
    await user.click(back ?? document.body);
    await waitFor(() =>
      expect(router().state.location.pathname).toBe(paths.invoices),
    );
  });

  it.each(['no-such-id', '..', 'a/b?c#d', '%'])(
    'says that "%s" does not exist',
    async (id) => {
      open(id);
      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: "This invoice doesn't exist",
        }),
      ).toBeInTheDocument();
    },
  );
});
