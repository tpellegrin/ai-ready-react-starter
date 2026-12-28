# React SPA starter

A foundation for React web applications that people and AI coding agents build
on: say what you need, get a tested solution that is already here, preview
exactly what would change, and own the resulting code.

React 19, Vite 7, TypeScript (strict), styled-components, React Router 7,
TanStack Query, Zod, React Hook Form, Radix. Agents start with
[AGENTS.md](AGENTS.md).

```bash
pnpm catalog --task "customers people can search, open and correct"
pnpm gen feature customers --entity Customer --pattern crud --dry-run
pnpm gen feature customers --entity Customer --pattern crud
pnpm gen view Customers --group user --feature customers --nav
pnpm gen view CustomerDetail --group user --path '/customers/:id' --feature customers --entry detail
```

The result is a workspace with search, filters, sorting and pages in the
address, records with an address of their own, validated forms with server
errors, safe deletion, mock data, three languages and tests. It is ordinary
code in your repository; nothing regenerates it.

## What is in it

- **Discovery.** `pnpm catalog --task "…"` finds components, patterns,
  recipes and commands from ordinary words, says what is left to you, and says
  so when nothing fits.
- **Generators** for records, uploads, pages, flows and components. They show
  their plan, refuse collisions with the reason, and never overwrite.
- **Three kinds of product** from one codebase: an application with sign-in, a
  public website without a backend, or both. `pnpm adopt` removes the rest, and
  only what is provably unchanged.
- **Behavior that is hard to get right**, done once: sessions that expire,
  addresses kept through sign-in, writes that succeeded while the reload
  failed, focus after dialogs and navigation, data that is outdated.
- **A look that is yours.** Components use theme roles; a brand is one file.
- **Checks that explain themselves.** Layers, accessibility, translations,
  performance budgets and generated code are verified locally as in CI, and a
  failure names the approved alternative.

## Quick start

Node 24 LTS (`.nvmrc`) and pnpm 9 via Corepack (`corepack enable`).

```bash
pnpm install
pnpm start          # http://localhost:3000, with the mock API
```

Browser tests need the browsers once:
`pnpm exec playwright install chromium webkit`.

## Make it yours

Say what you are building. `--dry-run` shows what goes and what stays:

```bash
pnpm adopt --profile application --remove-demo   # people sign in and work
pnpm adopt --profile public                      # a website, no accounts, no API needed
pnpm adopt --profile mixed                       # public pages beside a signed-in app
```

Then follow the [adoption guide](docs/adoption.md): backend, brand, budgets,
deployment, and taking fixes from the starter later.

## Commands

| Command                                                 | Purpose                                                                    |
| ------------------------------------------------------- | -------------------------------------------------------------------------- |
| `pnpm start`                                            | Dev server                                                                 |
| `pnpm catalog --task "…"`                               | What to use for a task, in your own words (`--tasks` lists everything)     |
| `pnpm catalog [name\|prop]`                             | Components, layouts and feature APIs in detail, read from the source       |
| `pnpm gen feature\|view\|flow\|component …`             | Generate code (`--dry-run` to preview, `--json` for tools)                 |
| `pnpm design init\|check\|capture\|regress …`           | Pages from screenshots, sketches or a brief: decisions, captures, evidence |
| `pnpm validate`                                         | The fast checks, about two minutes                                         |
| `pnpm verify` (`--affected`)                            | Everything CI runs (a careful subset for your change)                      |
| `pnpm test` / `test:run` / `test:cov`                   | Unit tests: watch, once, with coverage floors                              |
| `pnpm storybook` / `test:storybook` / `storybook:build` | Components: browse, test in browsers, build                                |
| `pnpm test:e2e`                                         | Playwright against built apps and the dev server                           |
| `pnpm build` + `pnpm check:build`                       | Production build and what is in it: budgets, lazy pages, nothing leaked    |
| `pnpm i18n:pseudo` / `i18n:release`                     | Test language after a copy change; texts nobody translated yet             |
| `pnpm adopt`                                            | Turn the starter into your product; take updates (`--after-update`)        |

<!-- starter:demo-start -->

The starter also builds its labelled demo with `pnpm build:demo` (the
GitHub Pages preview); adoption removes it.

<!-- starter:demo-end -->

<!-- starter:maintenance-start -->

Maintaining the starter itself: `pnpm adopt:check` proves every way to adopt it
in temporary copies, and `pnpm eval` measures what it gives to somebody with a
task ([evaluation](docs/evaluation.md)). To see the two example products, let
the check leave its copy, and run `pnpm start` there:
`pnpm adopt:check --scenario product --keep` (an invoice workspace) or
`--scenario public --keep` (a website).

<!-- starter:maintenance-end -->

## Documentation

| Topic                       | Where                                                                                                                                  |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Working here, for agents    | [AGENTS.md](AGENTS.md); a [task template](docs/task-template.md)                                                                       |
| Recipes, task by task       | [docs/recipes](docs/recipes/README.md)                                                                                                 |
| Components and forms        | [docs/ui/foundation.md](docs/ui/foundation.md)                                                                                         |
| Pages and addresses         | [docs/routing.md](docs/routing.md), [docs/flows.md](docs/flows.md)                                                                     |
| Architecture                | [overview](docs/architecture.md), [boundaries](docs/architecture/boundaries.md), [decisions](docs/decisions/README.md)                 |
| What is checked, and how    | [docs/guardrails.md](docs/guardrails.md)                                                                                               |
| Configuration, adoption     | [docs/configuration.md](docs/configuration.md), [docs/adoption.md](docs/adoption.md), [migration notes](docs/migration-notes.md)       |
| Motion, security, phone app | [docs/animation-system.md](docs/animation-system.md), [SECURITY.md](SECURITY.md), [docs/mobile-capacitor.md](docs/mobile-capacitor.md) |

<!-- starter:session-start -->

How sessions behave, and what your server must send (cookies, CORS, CSRF):
[docs/session-lifecycle.md](docs/session-lifecycle.md).

<!-- starter:session-end -->

## Deployment

`pnpm build` writes static files to `dist/`; `pnpm check:build` inspects them.
Addresses use `#`, so any static host works, also in a folder of a domain
(`BASE_PATH=/folder/`). Products with an API pass its address:
`VITE_API_BASE_URL=https://api.example.com pnpm build`. Pages are rendered in
the browser: read
[what search engines see](docs/routing.md#search-engines-and-link-previews)
before you build a site that must be found.

<!-- starter:demo-start -->

The included Pages workflow publishes the starter's **demo** build only;
adopted projects add their own deployment.

<!-- starter:demo-end -->
