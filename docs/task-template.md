# Task template

Copy this into an issue, a PR description or an AI agent prompt. Short and
specific beats long and vague.

```md
## Goal

<one or two sentences: the user-visible outcome>

## Context

- Feature/area: <src/features/... or view>
- What exists for it: <`pnpm catalog --task "…"`, docs/recipes/..., ADR>
- Constraints: <must keep X; must not add dependencies; copy in all locales>
- Looks (optional): <design/<task>/references/\*.png with their roles (docs/recipes/compose-from-images.md), or who it is for and how it should feel (docs/recipes/design-from-brief.md)>

## Acceptance

- [ ] <behavior 1, including the failure/empty/loading case>
- [ ] <behavior 2>
- [ ] Accessible: labels, keyboard path, focus after the action
- [ ] Tests: <unit/integration/story/e2e that prove it>

## Out of scope

- <what not to touch>

## Verification

- [ ] `pnpm validate` (and `pnpm verify` for routing, session or UI behavior)
- [ ] Asked `pnpm catalog --task` first; generated with `pnpm gen …` where it applies
- [ ] Looked at the page: phone, keyboard, longest language
- [ ] Docs updated if a pattern changed
```

For agents: read `AGENTS.md` first (check the mode: starter or product),
follow the closest recipe in `docs/recipes/README.md`, and report exactly
which commands ran and their results.
