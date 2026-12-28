# Recipe: add a feature

A feature is a folder under `src/features/<name>` with one public entry
(`index.ts`); everything a product capability needs lives inside it. Rules:
[boundaries](../architecture/boundaries.md#features). In an adopted product,
name it in the product's language (`invoices`, `appointments`) — domain
terms belong here.

## 1. Pick the pattern

| The feature is about                                | Pattern                                                          |
| --------------------------------------------------- | ---------------------------------------------------------------- |
| records people search, open and change              | `--pattern crud` or `collection` ([collections](collections.md)) |
| files people add                                    | `--pattern upload` ([uploads](uploads.md))                       |
| one panel of data: a few rows, a summary, a setting | none: this page                                                  |

```bash
pnpm gen feature announcements --entity Announcement --dry-run   # review the plan
pnpm gen feature announcements --entity Announcement
```

This creates the model (Zod schema), the endpoint, query keys, a panel with
loading, error, empty and success states (`index.tsx` + `logic.ts`), the fake
API with example data, and a test; adds the copy to every language; and
registers the handlers in `src/mocks/handlers.ts`. It refuses invalid names
and existing features, and never overwrites a file.

## 2. Make it real

1. Replace the sample schema in `model.ts` with the real response contract.
2. Point `api.ts` at the real endpoint; every call passes a schema and the
   query's `AbortSignal` ([data-and-forms](data-and-forms.md)).
3. Writes go in `queries.ts` with `useConfirmedWrite`
   ([writing](data-and-forms.md#writing)), forms through `useFormSubmission`
   ([forms](data-and-forms.md#forms)).
4. Build components under `components/`: `pnpm gen component <Name>
--feature announcements [--logic]`. Before you write one, ask for what you
   need: `pnpm catalog --task "…"`.
5. Update the example data and handlers in `mocks/`, including what goes
   wrong: `consumeFault('<feature>.<action>')` makes the next call fail with a
   500; answer invalid input with a 422 and codes.

## 3. Expose it

Export what views need from `index.ts` (explicit names only), then put it on
a page:

```bash
pnpm gen view Announcements --group user --feature announcements --nav
```

(`--group public` if everyone may open it.) That adds `paths.announcements`, a
page loaded on demand that shows `AnnouncementsPanel`, and its link in the
header. Pages compose features; features never import each other
([boundaries](../architecture/boundaries.md#features)).

## 4. Verify

- Tests next to the code; the generated ones are a start. For a write: it
  succeeds, is refused, fails.
- Copy: the generator writes real translations for everything except your
  feature's name, which it cannot translate. `pnpm i18n:check` lists what is
  still English, `pnpm i18n:release` fails until it is translated or confirmed
  ([i18n](../../src/i18n/README.md)). Next time, `--label pt-BR=Avisos` says it
  right away.
- `pnpm validate`, and `pnpm verify` before merging.

<!-- starter:reference-start -->

## Reference

`src/features/resources` is a small feature written by hand: a list with a
filter in the address, a create/edit dialog with client and server
validation, delete confirmation, toasts. `pnpm adopt --remove-reference`
removes it.

<!-- starter:reference-end -->
