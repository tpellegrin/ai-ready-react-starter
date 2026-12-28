# Views

One folder per page, in a folder for who can open it (`docs/routing.md`):
`public` everyone, whatever the session.

<!-- starter:session-start -->

`guest` only signed-out visitors, `onboarding` the required first steps, `user`
signed-in people. `system` holds states of the app that are not pages.

<!-- starter:session-end -->

- Add one with `pnpm gen view <Page> --group …`: it registers the address, the
  route and the texts.
- A page composes a layout of its group (`<group>/common`), shared components
  and features through their public API. It does not fetch.
- The page owns its address: search, filters and the record's id come from
  there and are passed to the feature.
- `styles.ts` holds `_<Page><Part>` elements for the page's own layout;
  `logic.ts` what is more than rendering.
- Something a second page needs moves to a feature (product meaning) or to
  `src/components` (no product words).
