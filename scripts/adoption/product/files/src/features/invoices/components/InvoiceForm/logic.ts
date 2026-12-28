import { toPlainDate } from 'forms';

import type { Invoice, InvoiceFormValues } from '../../model';

/** A draft from today, due in 30 days. */
export const newInvoice = (today: Date): InvoiceFormValues => {
  const due = new Date(today);
  due.setDate(due.getDate() + 30);
  return {
    customer: null,
    subject: '',
    amount: null,
    issuedOn: toPlainDate(today),
    dueOn: toPlainDate(due),
    status: 'draft',
  };
};

export const toFormValues = ({
  customer,
  subject,
  amountCents,
  issuedOn,
  dueOn,
  status,
}: Invoice): InvoiceFormValues => ({
  customer,
  subject,
  amount: amountCents / 100,
  issuedOn,
  dueOn,
  // Overdue is not a choice: the server says so again while it is unpaid.
  status: status === 'overdue' ? 'sent' : status,
});
