# Recipe: add a page

```bash
pnpm gen view About --group public --nav --dry-run   # what would change
pnpm gen view About --group public --nav
```

It writes `src/views/<group>/<Page>` with its test, declares the address in
`src/globals/paths.ts`, registers the route (loaded on demand unless
`--eager`) and adds its texts to every language.

**Which group?** Who should be able to open it:

- `public`: everyone, whatever the session. Composes `PublicPageLayout`.

<!-- starter:session-start -->

- `user`: signed-in people. Composes `UserPageLayout`.
- `guest`: only people who are signed out, such as sign-up. Somebody who is
  signed in cannot open it: a pricing or help page is `public`.
- Required onboarding is a flow of its own: edit `src/views/onboarding`.

<!-- starter:session-end -->

**Options**

- `--path /somewhere` (default: the name in kebab-case).
- `--feature <name>` shows that feature: its list, or with `--entry detail` one
  record, at a path with a parameter ([collections](collections.md)).
- `--nav` links it from the header of its group.
- `--label pt-BR=Sobre` gives its name in another language; what is missing is
  recorded and listed by `pnpm i18n:release`.

**Then**

- Say what the page is for. Without screenshots:
  [design-from-brief](design-from-brief.md); with them:
  [compose-from-images](compose-from-images.md).
- Link to it with `LinkBase`, or `ButtonLink` for the main action, and
  `paths.x`.
- What should survive sharing and reloading goes into the address
  ([routing](../routing.md#what-belongs-in-the-address)).

Several steps with Back and progress are a flow:
`pnpm gen flow <id> --group … --steps a,b,c` ([flows](../flows.md)).
