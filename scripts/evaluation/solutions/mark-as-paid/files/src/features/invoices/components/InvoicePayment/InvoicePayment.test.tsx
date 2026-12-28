/** @vitest-environment jsdom */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { toPlainDate } from 'forms';
import { injectFault } from 'mocks/faults';
import { server } from 'mocks/node';
import { renderWithProviders } from 'test/utils';

import { invoiceDb, invoiceHandlers } from '../../mocks';
import { InvoiceRecord } from '../InvoiceRecord';

const day = (offset = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return toPlainDate(date);
};
/** The page of a sent invoice, asking for the day the money arrived. */
const openPayment = async () => {
  const user = userEvent.setup();
  renderWithProviders(
    <InvoiceRecord
      id="inv-120"
      back={{ to: '/', label: 'List' }}
      onDeleted={vi.fn()}
    />,
    { route: '/' },
  );
  await user.click(await screen.findByRole('button', { name: 'Mark as paid' }));
  const dialog = within(
    await screen.findByRole('dialog', { name: 'Mark as paid' }),
  );
  return {
    user,
    dialog,
    paidOn: dialog.getByLabelText(/^Paid on/),
    save: () => user.click(dialog.getByRole('button', { name: 'Save' })),
  };
};

describe('InvoicePayment', () => {
  beforeEach(() => {
    invoiceDb.reset();
    server.use(...invoiceHandlers);
  });

  it('suggests today, and the invoice is final afterwards', async () => {
    const { paidOn, save } = await openPayment();
    expect(paidOn).toHaveValue(day());
    await save();
    expect(await screen.findByText('Paid')).toBeInTheDocument();
    expect(await screen.findByText('Marked as paid')).toBeInTheDocument();
    for (const name of ['Mark as paid', 'Edit']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    // The button that opened the dialog is gone.
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { level: 1, name: 'INV-2026-120' }),
      ).toHaveFocus(),
    );
  });

  it('refuses a day that is still to come, without asking the server', async () => {
    const { paidOn, save } = await openPayment();
    fireEvent.change(paidOn, { target: { value: day(1) } });
    await save();
    expect(paidOn).toHaveAccessibleDescription(/This day is still to come/);
    expect(paidOn).toHaveFocus();
    expect(invoiceDb.find('inv-120')?.status).toBe('sent');
  });

  it('explains it when a colleague was faster, and shows the invoice as it is', async () => {
    const { dialog, save } = await openPayment();
    invoiceDb.pay('inv-120');
    await save();
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      /changed this first/,
    );
    // On the page behind the dialog.
    expect(await screen.findByText('Paid')).toBeInTheDocument();
  });

  it('keeps the day when the server fails, and tries again', async () => {
    injectFault('invoices.pay');
    const { dialog, paidOn, save } = await openPayment();
    fireEvent.change(paidOn, { target: { value: day(-3) } });
    await save();
    expect(await dialog.findByRole('alert')).toBeInTheDocument();
    expect(paidOn).toHaveValue(day(-3));
    await save();
    expect(await screen.findByText('Paid')).toBeInTheDocument();
  });
});
