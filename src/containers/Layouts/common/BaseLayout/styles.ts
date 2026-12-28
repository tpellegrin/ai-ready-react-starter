/**
 * BaseLayout styles
 *
 * Structure:
 * - _BaseLayoutRoot: page root container (fills viewport height).
 * - _BaseLayoutFrame: rows for the header, the content and a fixed footer, on the background.
 * - _BaseLayoutHeader: row of the header, which brings its own `<header>`.
 * - _BaseLayoutContent: the page's `<main>`, which scrolls (with the footer, unless fixed).
 * - _BaseLayoutFooter: row of a fixed footer, which brings its own `<footer>`.
 *
 * Accessibility & UX:
 * - Fixed footer respects `env(safe-area-inset-bottom)` for modern phones.
 * - `overscroll-behavior: contain` avoids scroll chaining (nice for nested scroll).
 */

import { styled, css } from 'styled-components';

import { type Theme } from 'styles/themes/types';
import { getSpaceColor, type SpaceColorKeys } from 'styles/colors';
import {
  prettyScrollbar,
  fillParent,
  hideScrollbarVisual,
  layoutColumn,
} from 'styles/mixins';

export const _BaseLayoutRoot = styled.div`
  display: flex;
  flex-direction: column;
  height: 100dvh;

  @media print {
    display: block;
    height: auto;
  }
`;

export const _BaseLayoutFrame = styled.div<{
  $backgroundColor?: SpaceColorKeys<'surface'> | undefined;
  $gradient?: keyof Theme['gradients'] | undefined;
}>`
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto; /* header | content | footer */
  flex: 1 1 100%;
  width: 100%;
  overflow: hidden;
  scrollbar-gutter: stable;
  min-height: 0;
  overscroll-behavior: contain;

  @media print {
    display: block;
    overflow: visible;
  }

  background-color: ${({ theme, $backgroundColor = 'base' }) =>
    getSpaceColor(theme, $backgroundColor, 'surface')};

  ${({ $gradient, theme }) =>
    !!$gradient &&
    css`
      background: ${theme.gradients[$gradient]};
    `}
`;

export const _BaseLayoutHeader = styled.div<{
  $sticky?: boolean | undefined;
}>`
  /* Header sits in the first grid row; the scroller is the center row,
     so the header is naturally pinned without sticky positioning. */
  grid-row: 1;
  position: static;
  z-index: 10;

  /* Promote to a stable layer to prevent flicker during center overlay promotion */
  will-change: transform;
  backface-visibility: hidden;
  transform: translateZ(0);
`;

export const _BaseLayoutFooter = styled.div<{
  $fixed?: boolean | undefined;
}>`
  /* Footer is the third grid row; always visible, no overlay */
  grid-row: 3;
  position: static;
  z-index: 10;
  width: 100%;

  > .layout-footer-inner {
    ${layoutColumn()}

    padding-block: ${({ theme }) => theme.spacers.sm}
      max(${({ theme }) =>
      theme.spacers.md}, env(safe-area-inset-bottom, 0rem));
  }
`;

export const _BaseLayoutContent = styled.main`
  ${prettyScrollbar()}

  /* Center scroller sits in the 2nd grid row */
  grid-row: 2;
  ${fillParent};

  /* Footer lives in its own grid row; no overlap padding needed */
  padding-bottom: 0;
  scroll-padding-bottom: 0;
  margin-inline: auto;
  box-sizing: border-box;
  width: 100%;
  min-height: 0;
  overflow: hidden auto;
  overscroll-behavior-y: contain;

  @media print {
    overflow: visible;
  }

  /* While a route transition is in progress, lock scroll and stabilize scrollbar visuals */
  &[data-transitioning] {
    overflow-y: hidden;
    ${hideScrollbarVisual({ size: '7px' })}
  }
`;
