# Recipe: records people search, open and change

For one kind of record: invoices, customers, bookings. Four commands write a
working list and record page; the code is yours from then on.

```bash
pnpm gen feature invoices --entity Invoice --pattern crud --dry-run
pnpm gen feature invoices --entity Invoice --pattern crud
pnpm gen view Invoices --group user --feature invoices --nav
pnpm gen view InvoiceDetail --group user --path '/invoices/:id' --feature invoices --entry detail
```

| If                                        | Then                                                      |
| ----------------------------------------- | --------------------------------------------------------- |
| people only look records up               | `--pattern collection`                                    |
| records are changed but never deleted     | `--pattern crud --no-delete`                              |
| there are a few rows, nothing to search   | leave `--pattern` out: one panel without search and pages |
| the product speaks more than one language | `--label pt-BR=Faturas --label es-ES=Facturas`            |

Both record pages and lists link to each other. Without `--label`, the
feature's name is recorded as still to translate
([copy](new-feature.md#4-verify)).

## Make it yours

The generated record has a name, a status and a date. Replace them:

1. **Fields.** Change the schema in `model.ts`, then run `pnpm typecheck`:
   it names what still uses the old shape (fixtures, the fake API, the form).
   Give the field a column in `…Collection`, a row in `…Record`, an input in
   `…Form` (and its name in `fields`, so that server errors find it), and its
   label `<feature>.fields.<name>` in every language.
2. **Rules.** Write a business rule once, as a function in `model.ts`
   (`canDelete(invoice)`), and use it wherever the action is offered. The
   server decides: make `mocks/handlers.ts` refuse, too, and test what the
   dialog says then.
3. **Filters and order.** `…_STATUSES`, `…_SORT_KEYS` and `<entity>Search` in
   `model.ts` define what may be asked for, and the defaults.
4. **Example data.** `mocks/fixtures.ts`. Use realistic lengths, amounts and
   dates; most layout problems hide behind "Item 1".

| File                             | Holds                                             |
| -------------------------------- | ------------------------------------------------- |
| `model.ts`                       | response schemas, form rules, list criteria       |
| `api.ts`                         | one function per endpoint                         |
| `queries.ts`                     | query keys, reads, `useSave…`, `useDelete…`       |
| `components/<Feature>Collection` | search, filter, table, pages and every list state |
| `components/<Entity>Record`      | one record: loading, not found, outdated          |
| `components/<Entity>Form`        | the fields                                        |
| `components/<Entity>Dialogs`     | create, edit and delete, with their messages      |
| `mocks/`                         | the fake API and its data                         |

## The API it expects

| Request                                                         | Answer                                    |
| --------------------------------------------------------------- | ----------------------------------------- |
| `GET /invoices?q=…&status=…&sort=-updatedAt&page=1&pageSize=10` | `{ "items": […], "total": 42 }`           |
| `GET /invoices/:id`                                             | the record, or 404                        |
| `POST /invoices`, `PUT /invoices/:id`                           | the saved record                          |
| `DELETE /invoices/:id`                                          | 204 (404 counts as deleted)               |
| invalid input                                                   | 422, [see forms](data-and-forms.md#forms) |

`-` before a sort key means descending; `q` and `status` are left out when
unused. If your API differs, translate it in `api.ts` (and answer the same
way in `mocks/handlers.ts`): nothing else knows about requests.

## The address

The page owns what its list shows, and keeps it in the address
(`?q=ana&status=paid&sort=-dueDate&page=2`), so a view can be sent, reloaded
and left with Back:

```tsx
const { criteria, setCriteria } = useSearchCriteria(invoiceSearch);
```

- A filter, a new order or another page is a step in the history; typing is
  not.
- Every change of criteria starts at page 1. A page past the end shows the
  last one there is, for example after its only row was deleted.
- Values nobody offers read as the default and disappear from the address.
  Parameters the page does not own stay.
- `textParam`, `choiceParam`, `sortParam` and `pageParam` cover the usual
  cases; anything else is an object with `read` and `write`
  (`src/globals/navigation/searchCriteria.ts`).
- An address ends up in histories, logs and chats: keep personal data out.

Link to a record with `buildPath(paths.invoiceDetail, { id })`, which encodes
the id, and read it with `usePathParams(paths.invoiceDetail)`.

## Forms

Creating and editing happen in a dialog, because the form is short and the
list stays in place. While a request runs the dialog stays open; when it
fails, so does everything that was typed. Closing the dialog drops changes
without asking: decide whether your form is long enough to ask first.

A long form deserves a page of its own
(`pnpm gen view InvoiceEditor --group user --path '/invoices/:id/edit'`, with
`<InvoiceForm>` in it). Fields, codes and server errors:
[data-and-forms](data-and-forms.md#forms).

## Deleting

- The dialog names the record, starts on Cancel, and stays open with the
  reason when the request fails.
- Focus moves on when the button that opened it is gone: to "New …" in the
  list; after deleting on the record's page, people land on the list.
- Someone else was faster? A record that is already gone counts as deleted.
- If it can be undone, archiving with an "Undo" is kinder than a question.

## When a request fails

A failed first load offers "Try again". A failed refresh keeps the rows and
says that they may be out of date; trying again only reads. A saved record
counts as saved even if the list cannot be loaded afterwards. How that works,
and what to keep in mind when you add a write:
[reading](data-and-forms.md#reading) and [writing](data-and-forms.md#writing).

## Test

The generated tests cover the states, the address, server errors and one
`POST` per submit; change them with your rules. Add one browser journey in
`e2e/production` for what must never break: find a record, change it, reload.
End it with `expectNoA11yViolations(page)` and `expectFitsSmallScreen(page)`
(`e2e/fixtures.ts`).
