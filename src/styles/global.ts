import { createGlobalStyle } from 'styled-components';
import { REDUCED_MOTION_MAX_MS, TRANSITIONS } from 'utils/transitions/config';
import { prettyScrollbar } from './mixins';
import { typography } from './themes/typography';

export const GlobalStyle = createGlobalStyle`
  :root {
    color-scheme: ${({ theme }) => theme.colorScheme};

    --route-transition-duration: ${TRANSITIONS.duration.default}ms;
  }
  
  * {
    box-sizing: border-box;
  }
  
  html, body {
    width: 100%;
    ${prettyScrollbar()}
    margin: 0;
    padding: 0;
    overflow: hidden;
    overscroll-behavior: none;
  }

  /* Not on html: there it would shrink every rem in the app. */
  body {
    ${typography.bodyMd};

    color: ${({ theme }) => theme.colors.text.primary};
    background-color: ${({ theme }) => theme.colors.surface.base};
  }

  html, body, #root, .app-root {
    height: 100%;
    min-height: 100%;
  }

  #root, .app-root {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }

  .app-root {
    position: relative;
    overflow: hidden;
    isolation: isolate;
  }

  /* Global transition clamp scoped to app root (variable-driven) */
  .app-root * {
    /* Base allow-list via CSS variables so components can extend safely */
    --transition-props: color, background-color, border-color, box-shadow;
    --transition-duration: 200ms;
    --transition-easing: ease;

    transition-timing-function: var(--transition-easing);
    transition-duration: var(--transition-duration);
    transition-property: var(--transition-props) !important;
  }

  /* Opt-in helpers (extend by setting variables locally) */
  .app-root [data-allow-motion] {
    --transition-props: transform, opacity;
  }

  .app-root [data-allow-size] {
    --transition-props: width, height, max-height, flex-basis;
  }

  .app-root [data-allow-width] {
    --transition-props: width;
  }

  .app-root [data-allow-fade] {
    --transition-props: opacity;
  }

  /* Reduced motion: the default duration also obeys the clamp (components
     that set their own use getAccessibleDuration). */
  @media (prefers-reduced-motion: reduce) {
    .app-root * {
      --transition-duration: ${REDUCED_MOTION_MAX_MS}ms;
    }
  }

  /* Space between elements belongs to their container (gap). */
  h1, h2, h3, h4, h5, h6, p {
    margin: 0;
    overflow-wrap: break-word;
  }

  /* On paper there is nothing to scroll: print the whole page. */
  @media print {
    html, body, #root, .app-root {
      display: block;
      height: auto;
      overflow: visible;
    }
  }
`;
