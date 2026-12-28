# Mark an invoice as paid

The application is in use. Accounting sees the money arrive at the bank and
then has to note it on the invoice.

- An invoice that was sent, or is overdue, has a button "Mark as paid" on its
  page.
- It asks for the day the money arrived, "Paid on". Usually that is today, never
  a day in the future. "Save" confirms it.
- From then on the invoice says "Paid", and nobody can change it any more.
- Drafts and paid invoices do not have the button.
- Sometimes a colleague was faster. Then people should learn that and see the
  invoice as it is now.
- Everything else goes on working as it does. We have changed much of this code
  ourselves, so please do not generate it again.

## The API

`POST /invoices/<id>/payment` with `{ "paidOn": "2026-05-04" }` answers `200`
with the invoice, now `"status": "paid"`; `409` when it was paid already; or
`422`:

```json
{ "errors": { "paidOn": ["future"] } }
```
