# 0006 — Unified Animation System

## Status

Accepted

## Decision

The application uses a unified animation architecture for route transitions and element reveals, based on `react-transition-group` and custom CSS transitions.

## Why

A unified system ensures that transitions feel consistent across the application. Using `AnimatedOutlet` and `CenterTransitionShell` provides standard transition patterns (fade, slide) without duplicating logic in every view.

## Consequences

- Route transitions are governed by the router configuration.
- Reveal animations should use provided helpers in `src/components/Animations/`.
- Maintain FLIP principles for layout changes where possible.

## Change guidance

To add a new animation pattern, create a helper in `src/components/Animations/` or a new shell in `src/containers/Layouts/Shells/`.

## Amendment (2026-10)

- Route transition shells live in `src/containers/RouteTransitions`; neutral
  timing/motion contracts in `src/utils/transitions`.
- Non-flow pages are keyed by pathname (search changes do not remount).
- The exiting page is `inert` and `aria-hidden` while it fades out, and is
  exposed again if it re-enters mid-fade.
- Reduced motion is verified end to end (`e2e/demo/accessibility.spec.ts`).

## Amendment (2026-12)

- `AnimatedOutlet` also names the document after the page (`PageTitle`) and
  gives the scroll position back on Back.
- Keyframe animations stop with `prefers-reduced-motion`; the global clamp only
  reaches transitions.
- The outlet has the height of the window, during a transition and after it, and
  scrolls a page that brings no layout which does. Before, such a page was cut
  off (the sign-in button at 400 % zoom), and one that filled the window with a
  percentage jumped to the top when its fade ended. `expectFitsSmallScreen`
  (`e2e/fixtures.ts`) fails for content nobody can scroll to.
