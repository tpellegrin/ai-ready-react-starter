# UI foundation

A small set of opinionated, domain-neutral building blocks in
`src/components/` (plus the layouts in `src/containers/Layouts`), styled with
theme tokens (`src/styles/themes`). Applications are composed from them.
Interactive components have stories with interaction and axe checks in
Chromium and WebKit (`pnpm test:storybook`); browse them with
`pnpm storybook`, or list the public APIs with `pnpm catalog`. Building
blocks receive data through props — they never fetch (lint-enforced).

## Public components and internals

There are two levels, and the `_` prefix tells them apart at a glance:

| Level                       | Example                                               | Where                              | Who uses it                                                          |
| --------------------------- | ----------------------------------------------------- | ---------------------------------- | -------------------------------------------------------------------- |
| **Public component**        | `Button`, `Text`, `Field`, `MainLayout`, `ButtonBase` | the component folder's `index.tsx` | anyone: `import { Button } from 'components/Button'`                 |
| **Internal styled element** | `_ButtonRoot`, `_ButtonLabel`                         | that folder's `styles.ts`          | only the owning component (`import { _ButtonRoot } from './styles'`) |

Rules (enforced: `pnpm lint`, fixtures in `pnpm arch:check`):

- A component folder's **index is its public API**. Export there,
  explicitly, what other code may use — components, their prop types
  (`export type { BoxProps }`), and deliberate shared pieces (the dialog
  family exports `useReturnFocus` and its surface styles for
  `ConfirmDialog`). Everything else in the folder is private: `styles.ts`,
  `logic.ts`, helpers, `types.ts`.
- **Internal styled elements** are named `_<Component><Part>` after the
  folder (`_ButtonRoot` in `Button/styles.ts`), live in `styles.ts`, and are
  imported by name from `./styles` — never as a namespace, never from
  another folder, never re-exported. A `_` element that others need should
  become a public component with its own folder.
- **Compose, don't reach in.** To change how another component looks in
  your context, extend its public component (`styled(Text)` as
  `_ButtonLabel` in your own `styles.ts`) or use its props — do not target
  its internals.
- **Local wrappers are fine** for structure or layout that existing
  components do not express: a `_<YourComponent>Grid` in your own
  `styles.ts`, on theme tokens. Do not rebuild existing controls (buttons,
  fields, dialogs) — you would lose their accessibility, states and
  behavior.

Before adding a building block, search: `pnpm catalog --task "…"` in your own
words, `pnpm catalog <name or prop>` for props, stories and usages. See
[Adding a building block](#adding-a-building-block).

## Inventory

Looking for something? Ask in your own words: `pnpm catalog --task "…"`
answers with the import, an example and what is left to you.

| Need                      | Use                                         | Notes                                                                                                                                                          |
| ------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Page**                  |                                             |                                                                                                                                                                |
| Header and navigation     | `SiteHeader`, `SiteHeaderLink`              | One row; on a phone the links move behind a menu button. Starts with a `SkipLink`.                                                                             |
| Heading of a page         | `PageHeader`                                | The `h1` with a way back, a state and actions; also names the browser tab. Another kind of heading adds `PageTitle` itself.                                    |
| Band of a page            | `Section`                                   | Edge to edge, `tone` for a quiet, colored or dark ground; everything inside stays readable. `OnTone` for a part with its own background.                       |
| Content width             | `Container`                                 | `text` for reading, `wide` for tools. Containers of one width line up.                                                                                         |
| Equal columns             | `Grid`                                      | Rearrange themselves, never scroll sideways. Unequal ones: a grid in your own `styles.ts`, with `minmax(0, 1fr)` instead of `1fr`, so that a long word breaks. |
| Row or stack              | `Flex`                                      | `Box` is a **visible surface** (border, background), not a layout div.                                                                                         |
| Card surface              | `CardBase`                                  | `Box` with card radius and padding.                                                                                                                            |
| Text that opens on demand | `Disclosure`                                | The browser’s own `<details>`. What most people need belongs outside.                                                                                          |
| **Text and actions**      |                                             |                                                                                                                                                                |
| Text and headings         | `Text`                                      | `as` (p, span, div, h1–h6, …), `variant` (typography token), `color`, `numeric`. Omit them to inherit.                                                         |
| Actions                   | `Button`                                    | `label`, `variant` (`quiet` for rows), `startIcon`/`endIcon`. `isPending` (+ `pendingLabel`) for what must not start twice.                                    |
| Links                     | `LinkBase`                                  | `to` (in the app) or `href`.                                                                                                                                   |
| The way to the next page  | `ButtonLink`                                | A link that looks like a `Button`; `Button` does something here.                                                                                               |
| Icons                     | `Icon`                                      | Decorative, in the size and color of the text. Add the ones you need.                                                                                          |
| **Records**               |                                             |                                                                                                                                                                |
| Rows and columns          | `DataTable`                                 | Sorting, one main column, labelled blocks where the columns do not fit. The caller loads, sorts and pages.                                                     |
| Fields of one record      | `DescriptionList`                           | Names next to values.                                                                                                                                          |
| State of a record         | `StatusLabel`                               | The text says it without the color.                                                                                                                            |
| Search box                | `SearchField`                               | Searches per term, not per key.                                                                                                                                |
| Pages                     | `Pagination`                                | Previous and next, position announced.                                                                                                                         |
| **Forms**                 |                                             |                                                                                                                                                                |
| Fields                    | `Field` + `Input` / `Select` / `Textarea`   | `Field` owns label, description, error and ARIA wiring.                                                                                                        |
| Numbers, amounts          | `Input format="number"` or `"currency"`     | Separators of the language; reports `number \| null`.                                                                                                          |
| A day                     | `Input type="date"`                         | The browser’s own field and calendar; holds `2026-05-04` in every language.                                                                                    |
| One of very many          | `Combobox`                                  | The server searches; loading, no match, failure and "keep typing" included.                                                                                    |
| Choices                   | `Checkbox`, `RadioGroup`                    | Native inputs, visible labels.                                                                                                                                 |
| A file                    | `FileInput`                                 | Choose or drop; the browser’s own field.                                                                                                                       |
| **Dialogs**               |                                             |                                                                                                                                                                |
| A task in between         | `Dialog`                                    | Controlled (`open`); focus moves in and returns to the opener (or `fallbackFocus`, or the h1); `isBusy` while saving.                                          |
| Confirmation              | `ConfirmDialog`                             | Starts on Cancel; `isPending` blocks dismissal; `error` stays inline.                                                                                          |
| **Feedback**              |                                             |                                                                                                                                                                |
| Loading                   | `LoadingState` (+ `Skeleton` to hold space) | `LoadingState` is announced; `Skeleton` is hidden from assistive technology.                                                                                   |
| Nothing to show           | `EmptyState`                                | Title, description and the next action.                                                                                                                        |
| Failed load               | `ErrorState`                                | "Try again" (`onRetry`, `isRetrying`).                                                                                                                         |
| A part that may crash     | `ErrorBoundary`                             | Keeps the rest of the page and offers to try again. A whole page needs none: every route has one.                                                              |
| Old data, failed refresh  | `OutdatedNotice`                            | Above the data, which stays.                                                                                                                                   |
| Message in place          | `InlineAlert`                               | `tone`; an error interrupts screen readers, the rest waits.                                                                                                    |
| Something is done         | `useToast().showToast({ title })`           | Never the only place an error appears.                                                                                                                         |
| Known progress            | `Progress`                                  | Needs a `label`.                                                                                                                                               |
| **Whole app**             |                                             |                                                                                                                                                                |
| Shell of a tool           | `MainLayout`                                | The header stays in view, the content scrolls (`containers/Layouts`).                                                                                          |
| Shell of a website        | `SiteLayout`                                | Header, page and footer scroll together; sections reach both edges.                                                                                            |
| Language                  | `LanguageSelector`                          | Labelled native select.                                                                                                                                        |

### Not included

Nothing here needed these yet, so nothing pretends to do them. `pnpm catalog
--task <id>` says what to consider before adding one:

| Missing                               | Often enough                                                  |
| ------------------------------------- | ------------------------------------------------------------- |
| Charts (`charts`)                     | the figures themselves, in a `DataTable` or `DescriptionList` |
| Formatted text (`rich-text`)          | `Textarea`                                                    |
| Date ranges (`date-range`)            | two `Input type="date"` and one rule across them              |
| Dragging (`drag-and-drop`)            | "Move up" and "Move down", which the keyboard needs anyway    |
| Tabs (`tabs`)                         | pages with links, or sections under each other                |
| Menus, tooltips (`menu`)              | two or three quiet buttons; help that is visible              |
| Offline use (`offline`)               | loaded data stays visible, with a notice                      |
| Live updates (`live-updates`)         | `refetchInterval` on the query                                |
| Usage statistics (`usage-statistics`) | the log of your API                                           |

`Input type="date"` is the browser’s own field: it writes dates the way the
**browser** is set up, also when the app speaks another language. "Today" is
`toPlainDate(new Date())` (`src/forms`), never `toISOString()`, which gives the
day in Greenwich.

## Data-driven regions: four states

Every region that loads data renders exactly one of: **loading**
(`LoadingState`, optionally `Skeleton`), **error** (`ErrorState` with retry),
**empty** (`EmptyState` with a next step) or **content**. In a list that can
be searched, "nothing matches" is a fifth one, with a way to clear the
search. Content whose refresh failed stays, below an `OutdatedNotice`.

Derive the state during render, with `describeQuery`
([reading](../recipes/data-and-forms.md#reading)); do not copy it into
component state.

## Forms

React Hook Form + Zod, with fields composed through `Field`:

```tsx
<Field
  label={t('items.form.name')}
  description={t('items.form.nameHint')}
  error={fieldError(errors.name)}
  required
>
  {(control) => <Input {...control} {...form.register('name')} />}
</Field>
```

- Validate on submit, focus the first invalid field, keep the pending button
  focusable while saving, and never clear what was typed.
- Numbers: a `Controller`, and `onValueChange={field.onChange}` (`null` means
  empty, never `0`).

Codes, server errors, submitting and amounts of money:
[data-and-forms](../recipes/data-and-forms.md#forms). To copy a complete form:
`pnpm catalog --task form`.

## Accessibility rules

- Every control has a visible label (`Field`, `Checkbox`, `RadioGroup`
  legend). Placeholder text is not a label.
- Icon-only buttons need `aria-label`; icons inside `Button` are decorative.
- Pages have one `main` landmark and one `h1`; headings do not skip levels.
- Focus: dialogs trap and return focus; deleting the element that opened a
  dialog moves focus to a sensible next action (`fallbackFocus`). A control that
  goes with its own success ("Try again") hands the focus to the page's heading,
  without any code of yours.
- Motion respects `prefers-reduced-motion` (durations clamp to ≤100 ms;
  reveals and spinners stop moving).
- Colors come from theme tokens that meet contrast requirements; the
  `feedback` tokens exist for error/success/warning text.

These are checked by axe in story tests and e2e tests; the rest (focus
order, announcements) is covered by interaction tests.

## Adding a building block

Only when the need is real and nothing fits: ask `pnpm catalog --task "…"`,
look through the inventory above, and see whether a variant or composition of
an existing component would do. Then:

- **Shared** (used, or clearly reusable, across features):
  `pnpm gen component <Name>` → `src/components/<Name>` with `index.tsx`,
  `styles.ts` and a story with a play function (axe runs on it). Keep it
  domain-neutral.
- **For one feature:** `pnpm gen component <Name> --feature <name>` → inside
  the feature, with a unit test; it is exported from the feature's
  `index.ts` only if views need it.
- Add `--logic` when it has meaningful state, derived values or handlers
  (`logic.ts` + a unit test); simple presentational components have none.

The generator refuses a name that already exists in `src/components`.
