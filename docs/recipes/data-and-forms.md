# Recipe: fetch, mutate and submit forms

## Endpoint

```ts
// features/<name>/api.ts
export const fetchItems = async (filter: Filter, signal?: AbortSignal) => {
  const { items } = await apiClient.request({
    path: '/items',
    query: { status: filter === 'all' ? undefined : filter },
    schema: itemListSchema, // the response is parsed; a mismatch is an ApiError('schema')
    signal,
  });
  return items;
};
```

`apiClient` (`src/api/client.ts`) adds the base URL, JSON headers and a 15 s
timeout (`timeoutMs` per request for slow endpoints such as uploads); it
handles empty bodies (`emptyResponse`) and normalizes failures into `ApiError`
(`network`, `timeout`, `aborted`, `http`, `parse`, `schema`).
`getErrorMessageKey(error)` maps any error to an i18n key for display.

<!-- starter:session-start -->

With accounts, it also sends the session's cookie, and its CSRF token on
unsafe methods.

<!-- starter:session-end -->

No `fetch` or other HTTP library elsewhere (lint-enforced): if you need a
different kind of request, extend `src/api/http` deliberately.

## Reading

```ts
// features/<name>/queries.ts
export const itemKeys = {
  all: ['items'] as const,
  lists: () => [...itemKeys.all, 'list'] as const,
  list: (filter: Filter) => [...itemKeys.lists(), filter] as const,
};
export const itemListQuery = (filter: Filter) =>
  queryOptions({
    queryKey: itemKeys.list(filter),
    queryFn: ({ signal }) => fetchItems(filter, signal),
  });
```

- Keys belong to the feature (there is no global registry); keep them
  hierarchical, so that one key refreshes every filtered list.
- Pass `signal` through: a request nobody waits for any more is cancelled.
- Queries retry what may pass by itself (network, 5xx, 408, 429), at most
  twice; timeouts and writes are never repeated automatically.

<!-- starter:session-start -->

When the session changes, running requests are cancelled and the cache is
emptied. A 401 while signed in triggers a session check, not a logout; 403 and
other errors stay in the region
([session lifecycle](../session-lifecycle.md#failure-policy)).

<!-- starter:session-end -->

Ask `describeQuery` (`src/api/queryView.ts`) what to show, so that every
screen recovers the same way:

| It says                     | Show                                                               |
| --------------------------- | ------------------------------------------------------------------ |
| `loading`                   | `LoadingState`                                                     |
| `error`                     | `ErrorState` with a retry; also when access was lost or it is gone |
| `ready`                     | the data, or `EmptyState`                                          |
| `ready` with `refreshError` | the data **and** `OutdatedNotice`: old data that says so is useful |

## Writing

```ts
export const useSaveItem = () =>
  useConfirmedWrite({
    mutationFn: (input: ItemInput) => createItem(input),
    refresh: [itemKeys.lists()],
  });
```

A write is done when the server confirms it. `useConfirmedWrite`
(`src/api/writes.ts`) then refreshes the named reads in the background. If
that fails, the record is still saved: the list shows its old rows with a
notice, and trying again only reads.

Do not `await queryClient.invalidateQueries(…)` to be sure that data is
fresh. Its promise resolves when the reads have settled, **also when they
failed**, and only after their retries: the form hangs for seconds, and the
list may be old nevertheless.

- `reconcile` puts what the server returned into loaded data at once. Do so
  only where you are certain: the record itself, a row that is already there.
  Which page a new record belongs on, only the server knows.
- After deleting, `forgetWhenUnused(queryClient, key)` drops the record's
  query without disturbing the page that is still open.
- No answer (a timeout) means nobody knows whether it was saved, and a 409
  that somebody else was faster. All reads of the feature refresh, the open
  record included, and the message asks people to look before trying again
  (`getWriteErrorMessageKey`).
- A write leaves the app once, but a browser may repeat it when a reused
  connection breaks before the answer (Chromium does). Where a second one does
  harm, such as a payment, the server has to recognize it: send a key with the
  request that stays the same until the form closes.

Async work started from event handlers goes through `runDetached(promise,
onError)` (`src/utils/async`), never `void promise` (lint-enforced).

## Forms

```ts
const form = useForm({ resolver: zodResolver(itemFormSchema), defaultValues });
const { onSubmit, isSubmitting, formErrorKey } = useFormSubmission({
  form,
  fields: ['name', 'status'],
  submit: save.mutateAsync,
  onSuccess: onSaved,
});
```

`useFormSubmission` (`src/forms`) sends once per submit, keeps what was typed,
focuses the first invalid field and shows the form-level message for
everything that belongs to no field. A complete form to copy:
`pnpm catalog --task form`.

- **Rules** are Zod schemas whose messages are codes:
  `z.string().trim().min(1, 'required')`. `useFieldErrorMessage()` says them in
  the active language.
- **Your own codes** (or a clearer text for a shared one):
  `useFieldErrorMessage({ onHold: 'invoices.errors.onHold' })`.
- **Server errors** are a 422 with codes per field:
  `{ "errors": { "name": ["taken"] } }`. If the API names a field differently,
  map it: `fields: { customerId: 'customer' }`. A rejected field that the form
  does not show is mentioned above the form, never dropped.
- **One after the other** (the next order right after this one): in
  `onSuccess`, `form.reset(EMPTY, { keepFieldsRef: true })`, then
  `form.setFocus('customer')`. Without the option the focus goes nowhere.
- **Values that start empty** (a number, a chosen option) are `null` until
  there is one: `requiredValue(z.number().int('integer').min(1, 'min'))`.
  Empty is not zero.

### Choosing from many

`Select` and `RadioGroup` suit up to about ten options that are always the
same. For customers, products or cities use `Combobox`: people type, the
server searches, the field shows one short page of answers. The feature owns
the query; the field reports the term, once typing pauses:

```bash
pnpm catalog --task pick-from-many   # query, field and states, ready to copy
```

Show what tells two similar options apart (`renderOption`: a city, a
number), and set `hasMore` when there are more matches than you show.

### Amounts of money

`<Input format="currency" currency="BRL">` accepts what people type in their
language (`1234,5` in Portuguese, `1234.5` in English), shows the separators
and reports `number | null`. The currency does not follow the language: it is
part of the amount.

Decide what the API stores before the first record exists:

- **Whole cents** (`123450`) avoid rounding surprises; convert at the edge,
  `Math.round(value * 100)`, and back with `/ 100`.
- Some currencies have no cents (JPY) or three decimals (KWD): a product with
  several currencies stores the currency with every amount.
- Totals that somebody is charged come from the server.

Show amounts with `formatCurrency(amount, { locale: lang, currency })`, and
with `<Text numeric="tabular">` or `align: 'end'` in a table, so that digits
line up.

## Tests

Tests render through the real HTTP client against MSW
(`src/mocks/handlers.ts`); a request without a handler fails the test. Mocks
that keep data reset it in `resetMockData`, after each test. Override a
response with `server.use(http.get(...))`, or make the next call fail with
`injectFault('<feature>.<action>')`.

For every write, test that it succeeds, is refused (422) and fails, and that
a failed refresh afterwards does not repeat it: one `POST`, one record, a
notice. The tests of `pnpm gen feature … --pattern crud` show each.
