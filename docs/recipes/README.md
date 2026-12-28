# Recipes

From a request to a proven change:

1. **Ask what exists**, in your own words or by name ("a navbar"):
   `pnpm catalog --task "let people correct an address"`. The answer is an
   import or a command, an example to copy, what is already handled, what you
   decide, and how to test it.
2. **Preview, then generate**: `pnpm gen … --dry-run`. The result is ordinary
   code that is yours; nothing regenerates it.
3. **Make it yours**: fields, rules, words. The recipe of the pattern says
   where each goes.
4. **Prove it**: `pnpm verify --affected` while you work, `pnpm validate`
   before you finish, `pnpm verify` for routing, session, layout and UI
   behavior. Then look at the page: on a phone, by keyboard, in the longest
   language.

| Task                                             | Start with                                                               | Recipe                                                               |
| ------------------------------------------------ | ------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| Records people search, open and change           | `pnpm gen feature <name> --entity <Name> --pattern crud`                 | [collections](collections.md)                                        |
| Files people add                                 | `pnpm gen feature <name> --entity <Name> --pattern upload`               | [uploads](uploads.md)                                                |
| Any other capability with data                   | `pnpm gen feature <name>`                                                | [new-feature](new-feature.md)                                        |
| A page and its address                           | `pnpm gen view <Page> --group <who opens it> [--feature <name>] [--nav]` | [add-route](add-route.md)                                            |
| Read data; loading, empty, failed, outdated      | `pnpm catalog --task loading-and-errors`                                 | [data-and-forms](data-and-forms.md#reading)                          |
| Save data; a form with server errors             | `pnpm catalog --task form`                                               | [data-and-forms](data-and-forms.md#forms)                            |
| Search, filters and pages in the address         | `pnpm catalog --task shareable-search`                                   | [collections](collections.md#the-address)                            |
| Several steps                                    | `pnpm gen flow <id> --group <who opens it> --steps a,b,c`                | [flows](../flows.md)                                                 |
| A page without screenshots, a look of your own   | `pnpm design init <task> --brief "…"`                                    | [design-from-brief](design-from-brief.md)                            |
| A page or flow from screenshots, wireframes      | `pnpm design init <task> <image…>`                                       | [compose-from-images](compose-from-images.md)                        |
| A shared building block (nothing fits)           | `pnpm gen component <Name>`                                              | [ui/foundation](../ui/foundation.md#adding-a-building-block)         |
| A component of one feature                       | `pnpm gen component <Name> --feature <name> [--logic]`                   | [ui/foundation](../ui/foundation.md#public-components-and-internals) |
| Two features on one page                         | import both public APIs in the view                                      | [boundaries](../architecture/boundaries.md#features)                 |
| Words and languages                              | every `src/i18n/locales/*.json`, then `pnpm i18n:pseudo`                 | [i18n](../../src/i18n/README.md)                                     |
| A configuration variable                         | `src/config/schema.ts`                                                   | [configuration](../configuration.md#adding-a-variable)               |
| Turn the starter into your product; take updates | `pnpm adopt --profile … --dry-run`                                       | [adoption](../adoption.md)                                           |

<!-- starter:session-start -->

| With accounts                                     | Start with       | Recipe                                       |
| ------------------------------------------------- | ---------------- | -------------------------------------------- |
| Real authentication                               | an `AuthAdapter` | [real-auth-adapter](real-auth-adapter.md)    |
| Session failures (401, timeouts, sign-out errors) | —                | [session-lifecycle](../session-lifecycle.md) |

<!-- starter:session-end -->

## When nothing fits

The search only knows words. If it finds nothing, read the whole list once
(`pnpm catalog --tasks`): you understand it better than a word search does.
Still nothing?

1. **Compose** what exists in the feature that needs it. Most needs end here.
2. **Behavior that is hard to get right** (focus, keyboard, drag, dates): take
   a maintained accessible primitive, Radix first since the dialogs here use
   it. Load it with the page that needs it, and record the dependency
   ([decisions](../decisions/README.md#changing-the-architecture)).
3. **Used by several features, and free of product words?** Then it is a
   shared building block: `pnpm gen component <Name>`, with a story.
4. Say in the pull request that nothing fitted and why, so that the next
   person finds it: an entry in `scripts/catalog/capabilities.mjs` makes it
   part of the search.

## Generators

`pnpm gen --help` shows every option. A dry run makes the same checks as a
real run. Generators refuse with the reason, and change nothing, when a name,
an address, an export, a handler or a translation is already taken, or a
registration marker is missing. They never overwrite a file or a
translation.

For tools, `--json` prints the plan (or the result):

| Field              | Contains                                                             |
| ------------------ | -------------------------------------------------------------------- |
| `status`           | `ready` (dry run), `applied`, `refused` or `failed`                  |
| `creates`, `edits` | files; for edits also the marker and what is added                   |
| `copy`             | keys, languages, and which texts are still to translate (`pending`)  |
| `conflicts`        | why it was refused: `code`, `message`, and `path` where there is one |
| `manual`, `notes`  | what you have to do by hand; what is worth knowing                   |
| `next`, `verify`   | commands that continue the task; commands that prove it              |

Exit code: 0 ready or applied, 1 refused, 2 not a valid command, 3 a write
failed and was undone.

They register code at markers in the existing registries:

| Marker                                                    | File                                          | Used by                              |
| --------------------------------------------------------- | --------------------------------------------- | ------------------------------------ |
| `starter:gen <group>-paths`                               | `src/globals/paths.ts`                        | `gen view`                           |
| `starter:gen flow-paths`                                  | `src/globals/paths.ts`                        | `gen flow`                           |
| `starter:gen route-imports`, `routes`                     | `src/views/<group>/index.tsx`                 | `gen view`, `gen flow`               |
| `starter:gen <group>-nav`                                 | the page layout in `src/views/<group>/common` | `gen view --nav` (optional)          |
| `starter:gen mock-imports`, `mock-handlers`, `mock-reset` | `src/mocks/handlers.ts`                       | `gen feature` (optional)             |
| `starter:gen exports`                                     | `src/features/<name>/index.ts`                | `gen component --feature` (optional) |

Keep the markers when you edit those files. If you replace a file and drop
an optional marker, the generator reports that step as manual instead of
failing; a missing required marker stops it with nothing written.

## Finding existing building blocks

| Command                       | Answers                                                                  |
| ----------------------------- | ------------------------------------------------------------------------ |
| `pnpm catalog --task "…"`     | what to use for a task, with an example (curated)                        |
| `pnpm catalog --tasks`        | every task there is an answer for                                        |
| `pnpm catalog`                | every public component, layout and feature API                           |
| `pnpm catalog <name or prop>` | one in detail: exports, props, stories, tests, who uses it (from source) |

With `--json` for tools; a search that finds nothing exits with 1. An answer
marked as not certain is a suggestion: `isSure` says so in JSON.

## Writing a task for an agent

Copy [task-template](../task-template.md).
