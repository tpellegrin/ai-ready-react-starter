# 0019 — Product profiles and pages for everyone

## Status

Accepted (2026-12)

## Decision

The first `pnpm adopt` chooses what kind of product this is:

- `application` (the default, what the starter always was): people sign in and
  work.
- `public`: a website. No accounts, no session request, no API address.
- `mixed`: public pages at "/" beside the application at `/app`.

A profile is a list of removable groups plus a folder of files
(`starter.manifest.json`, `scripts/profiles`), applied by the same planner and
the same ownership proof as every adoption (ADR 0016). After that the product
owns ordinary code: there is no profile switch at runtime, and nothing in `src/`
asks for the profile.

Independently of profiles, there is a fourth group of routes, `public`: pages
everyone can open in every session state. Its router is chosen by the address
alone and is not replaced when a session is checked, starts, ends or cannot be
determined.

## Why

- **Guest pages were mistaken for public ones.** They disappear at sign-in: a
  pricing page in the guest group is unreachable for every customer.
- **A website paid for an application.** It could not start without an API
  address, asked for a session it did not have, and downloaded the machinery.
- **Flags would leave all three products in every codebase**, with branches to
  understand and test for ever. Removing code once is simpler to live with.

Alternatives: one router with guards per route (every protected page mounts
before it is refused, and one mistake shows private content for a moment);
separate starter repositories (three copies of the same fixes); a plugin system
for shells (machinery for a decision made once).

## Consequences

- `App` is split: `AppProviders` (theme, language, toasts) is the same
  everywhere; `App` adds what the profile has; `createApp` builds the
  dependencies. A public product has its own short version of the last two.
- In a public product TanStack Query is outside the first download. A page that
  loads data is wrapped in `DataProvider`, which the generator does; the build
  then asks for `VITE_API_BASE_URL`. `pnpm check:build` fails when session,
  query or HTTP code reaches the first download.
- A public page is not remounted by session changes, with one exception: when
  an identity ends, the page starts anew, so that nothing loaded for one person
  is shown to the next.
- An address belongs to one group. Overlaps are refused by the generator and
  tested over the real route tables.
- Changing the profile of a populated product is refused: the files it would
  replace contain work by then (`docs/adoption.md#changing-the-profile-later`).
- Every profile is adopted and verified in CI like the other scenarios. Tests
  and docs of the shared core must therefore be true in all of them: what only
  makes sense with accounts is in a `session` region or file.

## Change guidance

A new profile is justified by a different start page, a different set of
groups, and a scenario that proves it. A difference in looks is a theme, and a
difference in features is a feature.
