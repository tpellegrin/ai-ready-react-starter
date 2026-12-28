/** @vitest-environment jsdom */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';

import { appConfig } from 'config';
import { readCriteria } from 'globals/navigation/searchCriteria';
import { injectFault } from 'mocks/faults';
import { server } from 'mocks/node';
import { renderWithProviders } from 'test/utils';

import { invoiceDb, invoiceHandlers } from '../../mocks';
import {
  invoiceSearch,
  type InvoiceCriteria,
  type InvoiceInput,
} from '../../model';

import { InvoicesCollection } from './index';

const url = `${appConfig.apiBaseUrl}/invoices`;

/** Keeps the criteria the way a page does, without an address. */
const Page = ({ initial }: { initial: Partial<InvoiceCriteria> }) => {
  const [criteria, setCriteria] = useState({
    ...readCriteria(invoiceSearch, new URLSearchParams()),
    ...initial,
  });
  return (
    <InvoicesCollection
      criteria={criteria}
      onCriteriaChange={(patch) =>
        setCriteria((current) => ({ ...current, page: 1, ...patch }))
      }
    />
  );
};

const open = (initial: Partial<InvoiceCriteria> = {}) => {
  const user = userEvent.setup();
  renderWithProviders(<Page initial={initial} />, { route: '/' });
  return user;
};
type User = ReturnType<typeof userEvent.setup>;
const choose = async (user: User, customer: string) => {
  const field = screen.getByRole('combobox', { name: 'Customer' });
  await user.clear(field);
  await user.type(field, customer);
  await user.click(
    await screen.findByRole('option', { name: new RegExp(customer) }),
  );
};
const fillIn = async (user: User) => {
  await user.type(screen.getByRole('textbox', { name: 'For' }), 'Deck repair');
  await user.type(screen.getByRole('textbox', { name: 'Amount' }), '1250.5');
};
const rowNames = () =>
  screen.getAllByRole('rowheader').map((cell) => cell.textContent);

describe('InvoicesCollection', () => {
  beforeEach(() => {
    // Also registered in src/mocks/handlers.ts; kept here so the test is
    // self-contained.
    invoiceDb.reset();
    server.use(...invoiceHandlers);
  });

  it('pages through the records, most recent first', async () => {
    const user = open();
    expect(await screen.findByText('23 in total')).toBeInTheDocument();
    expect(rowNames()[0]).toBe('INV-2026-123');
    const next = screen.getByRole('button', { name: 'Next' });
    await user.click(next);
    await waitFor(() => expect(rowNames()[0]).toBe('INV-2026-113'));
    await user.click(next);
    await waitFor(() => expect(rowNames()).toHaveLength(3));
    expect(next).toHaveAttribute('aria-disabled', 'true');
  });

  it('adds up what is owed, whatever the list shows', async () => {
    open({ status: 'draft' });
    expect(await screen.findByText('3 in total')).toBeInTheDocument();
    expect(
      screen.getAllByRole('definition').map((value) => value.textContent),
    ).toEqual(['€43,600.00', '€16,780.00', '3']);
  });

  it('offers only what the state of an invoice allows', async () => {
    open({ q: 'casa verde' });
    await screen.findByText('3 in total');
    // Paid: final.
    expect(
      screen.queryByRole('button', { name: /^(Edit|Delete) INV/ }),
    ).toBeNull();
  });

  it('tells "nothing matches" from "nothing there"', async () => {
    const user = open({ q: 'zzz' });
    expect(
      await screen.findByRole('heading', { name: 'No invoices match' }),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Clear search and filters' }),
    );
    expect(await screen.findByText('23 in total')).toBeInTheDocument();
  });

  it('says so when there are no records at all', async () => {
    server.use(
      http.get(url, () =>
        HttpResponse.json({ ...invoiceDb.page({}), items: [], total: 0 }),
      ),
    );
    open();
    expect(
      await screen.findByRole('heading', { name: 'No invoices yet' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('recovers from a failed load with "Try again"', async () => {
    injectFault('invoices.list');
    const user = open();
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('23 in total')).toBeInTheDocument();
  });

  it('explains rejected input and keeps what was typed', async () => {
    const user = open();
    await screen.findByText('23 in total');
    await user.click(screen.getByRole('button', { name: 'New invoice' }));
    const dialog = within(
      await screen.findByRole('dialog', { name: 'New invoice' }),
    );
    const customer = dialog.getByRole('combobox', { name: 'Customer' });

    await user.click(dialog.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(customer).toHaveAccessibleDescription('This field is required.'),
    );
    expect(customer).toHaveFocus();

    // Only the server knows who is on hold.
    await choose(user, 'Kanal 8 Studio');
    await fillIn(user);
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(customer).toHaveAccessibleDescription(/^This customer is on hold/),
    );
    expect(customer).toHaveFocus();

    injectFault('invoices.save');
    await choose(user, 'Fjord Supply');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Something went wrong on our side',
    );
    expect(customer).toHaveValue('Fjord Supply');
    expect(dialog.getByRole('textbox', { name: 'Amount' })).toHaveValue(
      '€1,250.50',
    );
  });

  it('never repeats a saved record when the list cannot refresh', async () => {
    const posts: unknown[] = [];
    let isListDown = false;
    server.use(
      http.post(url, async ({ request }) => {
        const input = (await request.json()) as InvoiceInput;
        posts.push(input);
        return HttpResponse.json(invoiceDb.create(input), { status: 201 });
      }),
      http.get(url, () =>
        isListDown
          ? HttpResponse.json({ title: 'Down', status: 503 }, { status: 503 })
          : HttpResponse.json(invoiceDb.page({})),
      ),
    );
    const user = open();
    await screen.findByText('23 in total');
    isListDown = true;
    await user.click(screen.getByRole('button', { name: 'New invoice' }));
    await choose(user, 'Fjord Supply');
    await fillIn(user);
    await user.dblClick(screen.getByRole('button', { name: 'Save' }));

    // Saved is saved: the dialog closes, the old rows stay, marked as old.
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(
      await screen.findByText('This may be out of date'),
    ).toBeInTheDocument();
    expect(rowNames()[0]).toBe('INV-2026-123');

    isListDown = false;
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(rowNames()[0]).toBe('INV-2026-124'));
    expect(new Set(rowNames()).size).toBe(rowNames().length);
    expect(screen.queryByText('This may be out of date')).toBeNull();
    expect(posts).toEqual([
      expect.objectContaining({
        customerId: 'cus-fjord',
        amountCents: 125_050,
      }),
    ]);
  });

  it('moves to the page before when the last record of a page is deleted', async () => {
    // 21 invoices: the third page holds one, a draft nobody ever sent.
    invoiceDb.remove('inv-102');
    invoiceDb.remove('inv-103');
    const user = open({ page: 3 });
    await waitFor(() => expect(rowNames()).toEqual(['INV-2026-101']));
    await user.click(
      screen.getByRole('button', { name: 'Delete INV-2026-101' }),
    );
    const dialog = within(await screen.findByRole('alertdialog'));
    await user.click(dialog.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(rowNames()).toHaveLength(10));
    expect(rowNames().at(-1)).toBe('INV-2026-104');
    expect(screen.queryByRole('heading', { name: /match/ })).toBeNull();
    // The button that opened the dialog is gone with its row.
    expect(screen.getByRole('button', { name: 'New invoice' })).toHaveFocus();
  });
});
