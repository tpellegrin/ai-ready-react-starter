/** @vitest-environment jsdom */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { injectFault } from 'mocks/faults';
import { server } from 'mocks/node';
import { renderWithProviders } from 'test/utils';

import { invoiceDb, invoiceHandlers } from '../../mocks';

import { InvoiceRecord } from './index';

const open = (id = 'inv-122') => {
  const user = userEvent.setup();
  const onDeleted = vi.fn();
  renderWithProviders(
    <InvoiceRecord
      id={id}
      back={{ to: '/', label: 'List' }}
      onDeleted={onDeleted}
    >
      <p>Beside the details</p>
    </InvoiceRecord>,
    { route: '/' },
  );
  return {
    user,
    onDeleted,
  };
};
const heading = (name: string) =>
  screen.findByRole('heading', { level: 1, name });

describe('InvoiceRecord', () => {
  beforeEach(() => {
    invoiceDb.reset();
    server.use(...invoiceHandlers);
  });

  it('shows the record with a link to its list', async () => {
    open();
    expect(await heading('INV-2026-122')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'List' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(
      screen
        .getAllByRole('definition')
        .map((value) => value.textContent)
        .slice(0, 4),
    ).toEqual([
      'Hansen & Söhne Logistik, Hamburg',
      'Canteen, drawings',
      'Apr 9, 2026',
      'May 9, 2026',
    ]);
    expect(screen.getByText('€2,950.00')).toBeInTheDocument();
    expect(screen.getByText('Beside the details')).toBeInTheDocument();
  });

  it('tells a missing record from a failed load', async () => {
    open('nope');
    expect(await heading("This invoice doesn't exist")).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(screen.queryByText('Beside the details')).toBeNull();
  });

  it('recovers from a failed load with "Try again"', async () => {
    injectFault('invoices.record');
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await heading('INV-2026-122')).toBeInTheDocument();
  });

  it('shows what was saved and returns focus to the button', async () => {
    const { user } = open();
    await heading('INV-2026-122');
    const edit = screen.getByRole('button', { name: 'Edit' });
    await user.click(edit);
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Edit invoice' }),
    );
    const customer = dialog.getByRole('combobox', { name: 'Customer' });
    expect(customer).toHaveValue('Hansen & Söhne Logistik');
    expect(dialog.getByRole('textbox', { name: 'Amount' })).toHaveValue(
      '€2,950.00',
    );
    await user.clear(customer);
    await user.type(customer, 'casa');
    await dialog.findByRole('option', { name: /Casa Verde Clinic/ });
    // The first Enter chooses, the second saves.
    await user.keyboard('{Enter}{Enter}');

    expect(
      await screen.findByText('Casa Verde Clinic, Lisbon'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Changes saved')).toBeInTheDocument();
    await waitFor(() => expect(edit).toHaveFocus());
  });

  it('asks before deleting, and keeps asking when it fails', async () => {
    const { user, onDeleted } = open();
    await heading('INV-2026-122');
    injectFault('invoices.delete');
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = within(await screen.findByRole('alertdialog'));
    expect(dialog.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    const confirm = dialog.getByRole('button', { name: 'Delete' });
    await user.click(confirm);
    expect(await dialog.findByRole('alert')).toBeInTheDocument();
    expect(onDeleted).not.toHaveBeenCalled();

    await user.click(confirm);
    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    expect(invoiceDb.find('inv-122')).toBeUndefined();
  });

  it.each([
    ['INV-2026-120', 'Sent', ['Edit']],
    ['INV-2026-102', 'Paid', []],
  ])(
    'offers for %s (%s) only what its state allows',
    async (name, state, actions) => {
      open(name.replace('INV-2026', 'inv'));
      await heading(name);
      expect(screen.getByText(state)).toBeInTheDocument();
      expect(
        screen.queryAllByRole('button').map((button) => button.textContent),
      ).toEqual(actions);
    },
  );
});
