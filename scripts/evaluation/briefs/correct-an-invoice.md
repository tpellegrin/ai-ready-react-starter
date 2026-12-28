# Correct an invoice

Accounting finds small mistakes in invoices every day: what it is for, the
amount, the due date. They open the invoice, often from a link somebody sent
them, put it right and carry on.

- Every invoice has an address of its own, `/invoices/<id>`. The number of the
  invoice is the title of the page. Below it: the customer, what it is for, the
  amount, and when it was issued and is due. All amounts are in euros.
- "Edit" opens a form with "Customer", "For", "Amount", "Issued", "Due" and
  "Status", and a button "Save". All of them have to be filled in. Nothing is
  due before it was issued.
- After saving, the page shows what is stored now.
- A paid invoice is final. Nobody can edit it.
- Two people sometimes work on the same invoice, and the connection is not
  always good. Nobody should have to type anything twice, and no change may be
  sent twice.
- Half of the team works in Portuguese, half in English.

## The API

`GET /invoices/<id>`:

```json
{
  "id": "inv-201",
  "number": "INV-2026-201",
  "customer": { "id": "cus-1", "name": "Nordlys Architects", "city": "Oslo" },
  "subject": "Survey",
  "status": "sent",
  "amountCents": 125050,
  "issuedOn": "2026-04-10",
  "dueOn": "2026-05-10",
  "updatedAt": "2026-04-10T09:30:00.000Z"
}
```

`status` is `draft`, `sent`, `overdue` or `paid`. The server turns a sent
invoice into an overdue one; people choose between the other three.

`PUT /invoices/<id>` with `{ "customerId", "subject", "amountCents",
"issuedOn", "dueOn", "status" }` answers `200` with the invoice, `404` when
somebody deleted it, or `422`, for example for a customer nobody may invoice at
the moment:

```json
{ "errors": { "customerId": ["onHold"] } }
```

`GET /customers?q=<text>&limit=<number>` answers
`{ "items": [{ "id", "name", "city" }], "total": 214 }`.
