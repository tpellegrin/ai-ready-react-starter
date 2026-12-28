# Styles Folder

## Purpose

This folder owns the styling system, including themes, design tokens, global styles, and responsive design helpers.

## Rules

- **Theme Tokens**: All visual constants live in the theme. `themes/base.ts` has the defaults, `themes/brand.ts` what your product changes; `themes/brand.test.ts` checks the contrast of the result.
- **Colored and dark grounds**: `themes/tones.ts` draws everything in one ink on one ground, from two pairs of tokens (`surface.accent` + `action.onAccent`, `surface.onDark` + `text.onDarkPrimary`). Components do not know about it: `<Section tone>` switches the theme.
- **Fonts**: `fonts.ts` names the files, their ranges and the stand-in people read until they arrive (`pnpm font:fallback <file.woff2>` measures one).
- **Media Queries**: Use the `from` and `until` helpers in `src/styles/media.ts` for responsiveness.
- **Import Convention**: Components use direct named imports for local styles from `./styles`; no namespace imports (lint-enforced).
- **Naming Convention**: Internal styled components start with `_` and the owning component name (e.g., `_ButtonRoot`); they never leave their folder (lint-enforced).
- **Theme values**: Colors only from the theme (no hex, named or rgb/hsl colors — Stylelint and ESLint); spacing, typography and radii from tokens too (review). Structural sizes such as `max-width: 40rem` are fine.
- **Motion**: Never `transition: all`; animated elements opt in with `data-allow-*` and respect reduced motion (lint-enforced where syntax allows, e2e-checked).

## Avoid

- **Parallel Systems**: No other styling systems or stylesheet imports (Tailwind, CSS Modules, Emotion — lint-enforced); change that only through an ADR.
- **Specific Component Styles**: Styles specific to a single component should live in that component's file or folder, not here.

## Extension guidance

Your own look: change values in `src/styles/themes/brand.ts` ([how to decide](../../docs/recipes/design-from-brief.md#the-look)).
A new token: add it to `themes/types.ts` and `themes/base.ts`, named after its role, once two places need it.
