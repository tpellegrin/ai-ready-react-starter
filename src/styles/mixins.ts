import { css } from 'styled-components';

export const hideScrollbar = () => css`
  @media (pointer: none), (pointer: coarse) {
    -ms-overflow-style: none; /* IE and Edge */
    scrollbar-width: none; /* Firefox */
    ::-webkit-scrollbar {
      display: none;
    }
  }
`;

/**
 * Forcefully hide scrollbars cross-browser regardless of pointer type.
 * Use sparingly and only for short-lived transitions.
 */
export const hideScrollbarForce = () => css`
  -ms-overflow-style: none; /* IE and Edge */
  scrollbar-width: none; /* Firefox */
  &::-webkit-scrollbar {
    display: none;
  }
`;

/**
 * Visually hide scrollbars while preserving layout/gutter.
 * This keeps the scrollbar "present" so width doesn't jump during transitions.
 * - Firefox: make track/thumb transparent via scrollbar-color (keeps gutter)
 * - WebKit: keep scrollbar displayed with the same width but transparent colors
 */
export const hideScrollbarVisual = ({
  size = '7px',
}: {
  size?: string;
} = {}) => css`
  /* Firefox: keep gutter but hide visuals */
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;

  /* WebKit: keep the scrollbar rendered with same width but transparent */
  &::-webkit-scrollbar {
    width: ${size};
    height: ${size};
  }

  &::-webkit-scrollbar-track {
    background-color: transparent;
  }

  &::-webkit-scrollbar-thumb {
    background-color: transparent;
    background-clip: padding-box;
    border: 2px solid transparent;
  }

  &::-webkit-scrollbar-corner {
    background: transparent;
  }
`;

/**
 * prettyScrollbar
 * Cross-browser scrollbar styling (Firefox + WebKit) with theme-based defaults.
 * Options: size, radius, trackColor, thumbColor, thumbHoverColor, cornerColor.
 * Usage:
 *   - Apply on the element that actually scrolls (e.g., the main layout <main>).
 *   - Works alongside hideScrollbar() which hides scrollbars on coarse pointers.
 */
export const prettyScrollbar = ({
  size = '7px',
  radius = '8px',
  trackColor,
  thumbColor,
  thumbHoverColor,
  cornerColor,
}: {
  size?: string;
  radius?: string;
  trackColor?: string;
  thumbColor?: string;
  thumbHoverColor?: string;
  cornerColor?: string;
} = {}) => css`
  /* Firefox */
  scrollbar-width: thin;
  ${({ theme }) => {
    const track = trackColor ?? theme.colors.surface.transparent;
    const thumb = thumbColor ?? theme.colors.transparent.dark.s150;
    const thumbHover = thumbHoverColor ?? theme.colors.action.primaryHover;
    const corner = cornerColor ?? track;
    return css`
      scrollbar-color: ${thumb} ${track};

      /* WebKit */
      &::-webkit-scrollbar {
        width: ${size};
        height: ${size};
      }

      &::-webkit-scrollbar-track {
        background-color: ${track};
      }

      &::-webkit-scrollbar-thumb {
        background-color: ${thumb};
        background-clip: padding-box;
        border: 2px solid ${track};
        border-radius: ${radius};
      }

      &::-webkit-scrollbar-thumb:hover {
        background-color: ${thumbHover};
      }

      &::-webkit-scrollbar-corner {
        background: ${corner};
      }
    `;
  }}
`;

/**
 * Scroller pattern to keep scrollbar flush with container edge while content keeps padding.
 * Usage:
 *  - Apply scrollerContainer() on the scrolling element.
 *  - Wrap content with an inner element and apply scrollerInner({ paddingInline, paddingBlock }).
 */
export const scrollerContainer = () => css`
  overflow: hidden auto;
  padding: 0; /* no padding on the scroller */
  scrollbar-gutter: stable; /* reserve gutter space to prevent layout shift */
`;

export const scrollerInner = ({
  paddingInline,
  paddingBlock,
}: {
  paddingInline?: string;
  paddingBlock?: string;
} = {}) => css`
  box-sizing: border-box;
  ${paddingInline ? `padding-inline: ${paddingInline};` : ''}
  ${paddingBlock ? `padding-block: ${paddingBlock};` : ''}
  min-width: 100%; /* avoid unintended horizontal scroll */
`;

export const fillParent = css`
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
`;

export const visuallyHidden = css`
  pointer-events: none;
  opacity: 0;
  outline: 0;
  margin: 0;
  height: 0;
  width: 0;
  overflow: hidden;
  position: absolute;
  z-index: -9999;
`;

/** The margins beside a layout's content, from phones to wide screens. */
export const COLUMN_PADDING = 'clamp(1.5rem, 3vw, 4rem)';

/**
 * One centered column. A page's content and its fixed footer both use it, so
 * they line up on every screen.
 */
export const layoutColumn = (paddingInline = COLUMN_PADDING) => css`
  box-sizing: border-box;
  width: 100%;
  max-width: calc(40rem + 2 * ${paddingInline});
  margin-inline: auto;
  padding-inline: ${paddingInline};
`;

/**
 * Visible keyboard focus indicator. Apply inside `&:focus-visible { ... }`.
 * Solid outline (not a blurred shadow) so it stays visible on any surface.
 */
export const focusRing = css`
  outline: ${({ theme }) => theme.focus.ringWidth} solid
    ${({ theme }) => theme.colors.border.focus};
  outline-offset: ${({ theme }) => theme.focus.ringOffset};
`;

/**
 * Hide content visually while keeping it available to assistive technology
 * (e.g. a live-region status message or an extra accessible label).
 */
export const srOnly = css`
  position: absolute;
  width: 0.0625rem;
  height: 0.0625rem;
  padding: 0;
  margin: -0.0625rem;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
`;

/**
 * A checkbox or radio button in the brand's own colors, the same in every
 * browser: Safari's are grey, hard to see and cut off at other sizes. It
 * sits in the middle of the first line of the text beside it, whatever type
 * scale a brand chose. High-contrast modes get the browser's own.
 */
export const choiceControl = (mark: 'check' | 'dot') => css`
  --choice-size: ${({ theme }) => theme.spacers.md};

  appearance: none;
  flex: 0 0 auto;
  display: grid;
  place-content: center;
  width: var(--choice-size);
  height: var(--choice-size);
  margin: calc(
      (
          ${({ theme }) =>
              `${theme.fontSizes.body} * ${theme.lineHeights.body}`} - var(
              --choice-size
            )
        ) /
        2
    )
    0 0;
  border: 0.0625rem solid ${({ theme }) => theme.colors.border.control};
  border-radius: ${({ theme }) =>
    mark === 'dot' ? '50%' : `min(${theme.borderRadii.control}, 25%)`};
  background-color: ${({ theme }) => theme.colors.action.secondary};
  color: ${({ theme }) => theme.colors.action.onPrimary};
  cursor: pointer;

  &::before {
    width: calc(var(--choice-size) * ${mark === 'dot' ? 0.375 : 0.625});
    background-color: currentcolor;
    visibility: hidden;
    content: '';
    clip-path: ${mark === 'dot'
      ? 'circle()'
      : 'polygon(12% 45%, 0 57%, 38% 92%, 100% 22%, 87% 10%, 37% 67%)'};
    aspect-ratio: 1;
  }

  &:checked {
    background-color: ${({ theme }) => theme.colors.action.primary};
    border-color: ${({ theme }) => theme.colors.action.primary};

    &::before {
      visibility: visible;
    }
  }

  &[aria-invalid='true'] {
    border-color: ${({ theme }) => theme.colors.feedback.error.border};
  }

  &:focus-visible {
    ${focusRing};
  }

  &:disabled {
    color: ${({ theme }) => theme.colors.text.tertiary};
    background-color: ${({ theme }) => theme.colors.action.disabled};
    border-color: ${({ theme }) => theme.colors.border.default};
    cursor: not-allowed;
  }

  @media (forced-colors: active) {
    appearance: auto;

    &::before {
      content: none;
    }
  }
`;
