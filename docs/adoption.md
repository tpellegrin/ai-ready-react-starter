# Adoption guide

How the starter becomes your product: choose what kind of product it is, let
`pnpm adopt` remove the rest, then replace the placeholder screens and build
with the generators.

```bash
pnpm adopt --profile application --remove-demo --dry-run   # what would happen
pnpm adopt --profile application --remove-demo
git add -A && git commit -m "chore: adopt the starter"     # later releases start here
pnpm validate
```

## Profiles

Choose once, with the first adoption.

| Profile       | The product                                                                     | "/" shows          | Accounts                               |
| ------------- | ------------------------------------------------------------------------------- | ------------------ | -------------------------------------- |
| `application` | People sign in and work. The default                                            | their dashboard    | sign-in, onboarding, protected pages   |
| `public`      | A website everyone can open. Needs no backend, no credentials, no API address   | a public home page | none, and none of their code           |
| `mixed`       | Both: public pages that stay reachable before and after sign-in, beside the app | a public home page | as `application`; the app is at `/app` |

| What each command removes     | `application`             | `public` | `mixed`                   |
| ----------------------------- | ------------------------- | -------- | ------------------------- |
| The demo                      | with `--remove-demo`      | always   | always                    |
| The reference feature         | with `--remove-reference` | always   | with `--remove-reference` |
| Accounts and protected pages  | stays                     | always   | stays                     |
| The Welcome page of guests    | stays                     | always   | always                    |
| Checks only the starter needs | always                    | always   | always                    |

The preview says the same for your project, group by group, and then file by
file.

An application gains public pages the day it needs them
(`pnpm gen view About --group public`): no other profile is necessary for
that. `mixed` only decides that the public site owns "/".

### Changing the profile later

`pnpm adopt` refuses to change it: by then, the files a profile would remove
or replace contain your work. Do it as a normal change of your code.

**Application → mixed:** the start page becomes public, the dashboard moves.

1. `pnpm gen view Home --group public --path /home`. Then, in
   `src/globals/paths.ts`, `home: '/home'` becomes `index: '/'`, the old
   `index` and `welcome` go, and `dashboard` becomes `/app`. In
   `src/views/public`, `paths.home` becomes `paths.index`.
2. Delete the Welcome page: `src/views/guest/Welcome`, its two routes in
   `src/views/guest/index.tsx`, `e2e/production/welcome.spec.ts` and the texts
   `app.welcome`.
3. Tests: `DASHBOARD` in `e2e/session.ts` is `/app` now. Signing out leads to
   sign-in instead of the old start page (`e2e/production/flows.spec.ts`,
   `src/containers/AppRouter.integration.test.tsx`).

**Mixed → application:** only signed-out visitors see the start page.

1. Move `src/views/public/Home` to `src/views/guest`, and with it its route and
   `index: '/'` from the public to the guest ones. `dashboard` becomes `/`.
2. Delete `e2e/production/public-pages.spec.ts`. The tests named above expect
   the start page after signing out.

**Public → mixed or application:** accounts are a dozen folders that work
together. Adopt the starter again with the other profile in a new folder and
move your features, public pages, copy, theme and fonts there; they do not
depend on the profile. For `mixed`, add `AccountLink` to your header.

Then set `profile` in `starter.manifest.json`, so that tools and updates know,
and run `pnpm verify`.

## What it removes, and what it refuses

`starter.manifest.json` lists the files, marked regions, package scripts and
translations of each group. A marked region looks like this; lines after
`else` replace the removed ones:

```ts
// starter:demo-start
guest: mergeRoutes(GuestRoutes, DEMO_MODE ? createDemoGuestRoutes() : []),
// starter:demo-else
// guest: GuestRoutes,
// starter:demo-end
```

Only what is **provably still the starter's** goes. `starter.baseline.json`
holds a fingerprint of every removable file, region and translation, and works
in archives and copies without git too. If one of them was changed, or a
folder that should go contains a file nobody knows (untracked and ignored ones
included), the command names each problem with what to do, and changes nothing.
Your other edits never matter.

- **Again is harmless.** Removing a group twice does nothing. If you reuse a
  name later (`src/features/resources`), it is yours.
- **In stages.** Keep the reference feature while your first feature follows
  its patterns; `pnpm adopt --remove-reference` later removes only that.
- **All or nothing.** The preview and the run use one plan, formatted and
  checked in advance. If writing fails, everything is put back; if the process
  is killed, the next run does that first.

Exit codes: 0 done or nothing to do, 1 refused or failed (nothing changed), 2
wrong usage. `--json` prints the plan for tools.

## What the record says

`starter.manifest.json` → `adoption`: the date, the profile, the removed
groups, the starter's release and your repository's commit at that moment.
`starter.commit` is only filled when git can prove it: a repository made with
"Use this template" has a history of its own, and says `null` instead of
guessing. Keep the file and `starter.baseline.json`.

With a record, the repository is **your product**: AGENTS.md's rules switch,
`pnpm verify` runs the checks of a product, and the starter's own checks are
gone.

- **Use your domain** in features, views, copy, tests and fixtures. Shared
  layers (`src/components`, `src/api`, …) stay neutral.
- **The architecture stays**: layers, public APIs, data and form patterns,
  accessibility, every check.
- **The tools stay**: `pnpm gen`, `pnpm catalog`, `pnpm design`,
  `pnpm verify` know the profile and offer what it has.

## After adoption

### 1. Connect the backend

- `VITE_API_BASE_URL` in your deployment's environment
  ([configuration](configuration.md)).

<!-- starter:session-start -->

- Keep the cookie-session adapter if your API fulfils its contract, or write
  your own ([recipe](recipes/real-auth-adapter.md)). Cookies, CORS and CSRF:
  [session lifecycle](session-lifecycle.md).

<!-- starter:session-end -->

- Until the API exists, the mocks in `src/mocks` and your features answer.
  `VITE_ENABLE_MOCKS=false` in `.env.development` uses a running backend.

A `public` product has no API at first and builds without an address. As soon
as a page uses the API client, the build asks for `VITE_API_BASE_URL`.

### 2. Build

Start from the task: `pnpm catalog --task "…"`, then the
[recipes](recipes/README.md).

<!-- starter:session-start -->

Replace the placeholder screens: `src/views/guest/SignIn` (keep the form
pattern), `src/views/user/Dashboard`, and the steps in `src/views/onboarding`
([flows](flows.md)). No onboarding? Return `needsOnboarding: false` from your
adapter; the group is then never shown and can go.

<!-- starter:session-end -->

### 3. Make it look and read like yours

- **Brand:** `src/styles/themes/brand.ts` (colors, type, shapes) and
  `src/styles/fonts.ts`. A page without a design:
  [design from a brief](recipes/design-from-brief.md).
- **Name:** `VITE_APP_NAME` in every `.env.*` file. Title, description and
  `og:` tags in `index.html`.
- **Languages:** `src/i18n/languages.ts` lists those people can choose;
  adding or removing one is its entry and its texts
  ([languages](../src/i18n/README.md#languages)). `pnpm i18n:release` lists
  texts nobody translated yet.
- `package.json` (name), README and LICENSE.
- Not a phone app? Remove `@capacitor/core` and `capacitor.config.ts`
  ([mobile](mobile-capacitor.md)).

### 4. Own the performance budgets

`performance-budgets.json` is yours from now on: kB as downloaded for the
JavaScript of every visit, the most one page adds, CSS and preloaded fonts. The
`public` profile starts with a lower limit for the first visit, because it
loads neither sessions nor the API client.
`pnpm build && pnpm check:build` prints what you use of it. The limits, and how
to move one deliberately:
[guardrails](guardrails.md#evolving-limits-deliberately).

### 5. Deploy

`pnpm build && pnpm check:build`, then serve `dist/` from any static host; for
a folder of a domain set `BASE_PATH=/folder/`. What search engines and link
previews see:
[routing](routing.md#search-engines-and-link-previews).

### Checklist

- [ ] Profile chosen; demo removed
- [ ] API address, sign-in and session contract confirmed (if there are any)
- [ ] Placeholder screens and texts replaced; `pnpm i18n:release` is clean
- [ ] Brand, fonts, name, `index.html`, README
- [ ] Budgets measured for your product
- [ ] `pnpm verify` passes

## Taking updates from the starter

Updates come through git, so nothing of yours is overwritten: where both sides
changed the same lines, you decide. What changed and what it means for a
product: [migration notes](migration-notes.md).

### One fix

```bash
git remote add starter https://github.com/tpellegrin/ai-ready-react-starter   # once
git fetch starter
git log --oneline starter/main -- src/api            # find the fix
git switch -c take-fix
git cherry-pick -x <commit>                          # -x records where it came from
pnpm adopt --after-update                            # take out what you do not have
pnpm install && pnpm verify
```

When `cherry-pick` stops, `git status` lists the files:

| Conflict in                                                          | What to do                                                                                                                                             |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Code or texts of something you removed (the demo, …)                 | Either side. `pnpm adopt --after-update` removes what is provably the starter's, and leaves a name alone that you use yourself                         |
| `starter.baseline.json`                                              | The incoming side                                                                                                                                      |
| A file your profile has a version of its own for (`public`, `mixed`) | Keep yours (`git checkout --ours <file>`) and apply the profile's change: `git show <commit> -- scripts/profiles/public/files \| git apply --3way -p5` |
| Your own code                                                        | Decide, as in every merge                                                                                                                              |

Then `git add`, `git cherry-pick --continue`.

### A whole release

Adopt the new release like you adopted the old one, and take the difference:

```bash
git fetch starter
git worktree add --detach ../starter-next starter/main
cd ../starter-next && pnpm install
pnpm adopt --profile application --remove-demo       # your profile, your options
git add -A && git commit --no-verify -m "chore: adopted"
cd - && git switch -c take-release

adopted=$(git log -S'"adoption": {' --format=%H -- starter.manifest.json | tail -1)
next=$(git -C ../starter-next rev-parse 'HEAD^{tree}')
git cherry-pick "$(git commit-tree "$next" -p "$adopted" -m 'feat: take the starter release')"
git worktree remove ../starter-next
```

`adopted` is the commit in which you adopted the starter. If it contains other
work too, that work shows up as a conflict: keep it. In
`starter.manifest.json`, put your own `adoption` record back. Then
`pnpm adopt --after-update`, `pnpm install` and `pnpm verify`.

## For AI agents

Read `AGENTS.md`. Never delete demo or reference code by hand: `pnpm adopt`
keeps markers, scripts, copy, docs and tests consistent.
