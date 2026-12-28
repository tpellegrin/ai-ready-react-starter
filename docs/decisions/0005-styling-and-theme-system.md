# 0005 — Styling and Theme System

## Status

Accepted

## Decision

Styling is implemented using `styled-components` with a design-token-based theme system.

## Why

`styled-components` provides scoped styling and tight integration with TypeScript. Using a central theme for design tokens ensures visual consistency and makes it easy to support multiple themes (e.g., Light/Dark mode).

## Consequences

- No CSS files (except for global resets if necessary).
- Use `props.theme` for all visual constants (colors, spacing, etc.).
- Avoid hardcoding values in `styled` declarations.

## Change guidance

A product's look goes in `src/styles/themes/brand.ts`. New tokens go in `themes/types.ts` and `themes/base.ts`, named after their role.

## Amendment (2026-10)

- Theme adds `focus` tokens (shared `focusRing` mixin) and `colors.feedback`
  for status text that meets contrast requirements.
- Global reset is `modern-normalize` (CSS import in `main.tsx`);
  `styled-normalize` was removed.
- Transient props on styled components declare `| undefined`
  (`exactOptionalPropertyTypes`).

## Amendment (2026-12): one file for the brand

- `src/styles/themes/brand.ts` holds what a product changes, as an extension
  of `base.ts`; the app, tests and Storybook use it. `brand.test.ts` checks
  the contrast of every pair of colors the components put together. Two very
  different brands proved it: the plain default, and the website in
  `pnpm adopt:check --scenario public`.
- Colored and dark areas are the same theme on another ground
  (`themes/tones.ts`, `<Section tone>`), decided by two pairs of tokens.
  Components have no variants for them.
- `1rem` is the browser's 16 px again. The text style of `body` was also set on
  `html`, which made it 14 px: all text and spacing came out an eighth smaller
  than the tokens say, and controls smaller than a finger.
- Checkboxes and radio buttons are drawn (`choiceControl` in `mixins.ts`).
  Safari ignores size and `accent-color` where it matters: its own were grey
  with a barely visible edge. High-contrast modes still get the browser's.
- Fonts are WOFF2, one file per script; the browser loads what a page needs
  and `index.html` preloads the Latin one. A measured stand-in
  (`pnpm font:fallback`) keeps lines in place until it arrives.
