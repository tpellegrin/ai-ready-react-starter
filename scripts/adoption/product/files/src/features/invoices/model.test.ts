import { canDelete, canEdit, invoiceFormSchema } from './model';

const values = {
  customer: { id: 'cus-1', name: 'Fjord Supply', city: 'Bergen' },
  subject: 'Deck repair',
  amount: 1250.5,
  issuedOn: '2026-04-10',
  dueOn: '2026-05-10',
  status: 'draft',
} as const;
const codes = (change: object) =>
  invoiceFormSchema
    .safeParse({ ...values, ...change })
    .error?.issues.map(({ path, message }) => `${path.join('.')} ${message}`);

describe('invoice rules', () => {
  it('sends cents and the customer’s id', () => {
    expect(invoiceFormSchema.parse(values)).toEqual({
      customerId: 'cus-1',
      subject: 'Deck repair',
      amountCents: 125_050,
      issuedOn: '2026-04-10',
      dueOn: '2026-05-10',
      status: 'draft',
    });
    // 19.99 * 100 is 1998.9999999999998 in floating point.
    expect(invoiceFormSchema.parse({ ...values, amount: 19.99 })).toMatchObject(
      { amountCents: 1999 },
    );
  });

  it('asks for what is missing', () => {
    expect(
      codes({ customer: null, subject: ' ', amount: null, issuedOn: '' }),
    ).toEqual([
      'customer required',
      'subject required',
      'amount required',
      'issuedOn required',
    ]);
    expect(codes({ amount: 0 })).toEqual(['amount min']);
  });

  it('is due on the day of issue at the earliest', () => {
    expect(codes({ dueOn: '2026-04-09' })).toEqual(['dueOn beforeIssue']);
    expect(codes({ dueOn: '2026-04-10' })).toBeUndefined();
  });

  it('keeps paid invoices as they are, and deletes only drafts', () => {
    const allowed = (['draft', 'sent', 'overdue', 'paid'] as const).map(
      (status) => [status, canEdit({ status }), canDelete({ status })],
    );
    expect(allowed).toEqual([
      ['draft', true, true],
      ['sent', true, false],
      ['overdue', true, false],
      ['paid', false, false],
    ]);
  });
});
