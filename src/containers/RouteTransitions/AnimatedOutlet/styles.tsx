import { styled } from 'styled-components';

import { prettyScrollbar } from 'styles/mixins';
import { TRANSITIONS, TransitionType } from 'utils/transitions/config';

/**
 * Stage provides a clipping container and stacking context for route pages.
 * It ensures content remains visible when idle and during transitions.
 */
export const _AnimatedOutletStage = styled.div`
  /* Provide a default that lints and browsers can resolve; inherited by children */
  --route-transition-duration: ${TRANSITIONS.duration.default}ms;

  position: relative;
  width: 100%;
  height: 100dvh; /* definite, so a page may fill it with a percentage */
  overflow: hidden; /* clip sliding pages */
  contain: layout paint;
  isolation: isolate;

  @media print {
    height: auto;
    overflow: visible;
  }
`;

/**
 * Scrolls a page that brings no layout which does: without it, whatever is
 * taller than the window would be out of reach. Free of transforms.
 */
export const _AnimatedOutletScroller = styled.div`
  ${prettyScrollbar()}

  height: 100%;
  overflow: hidden auto;
  overscroll-behavior-y: contain;

  @media print {
    height: auto;
    overflow: visible;
  }
`;

/**
 * Wrapper is the per-page container. It stays in normal flow when idle,
 * and becomes absolutely positioned only during enter/exit phases, so both
 * the leaving and entering pages can animate concurrently. Its height is the
 * same in both: a page must not move when its transition ends.
 */
export const _AnimatedOutletWrapper = styled.div`
  position: relative; /* normal flow by default */
  width: 100%;
  height: 100%;

  /* Isolate this page's paint/layout so ancestor toggles don't retrigger child transitions */
  contain: layout paint;
  isolation: isolate;
  will-change: transform, opacity;
  backface-visibility: hidden;
  transform: translateZ(0);

  @media print {
    height: auto;
  }

  /* Page headings receive focus after a navigation (see focusPage); they are
     not controls, so they show no ring. */
  h1[tabindex='-1']:focus,
  main[tabindex='-1']:focus {
    outline: none;
  }

  /* Base transition styles */
  &.transition-status {
    transition-timing-function: ${TRANSITIONS.easing.default};
    transition-duration: var(
      --route-transition-duration,
      ${TRANSITIONS.duration.default}ms
    );
    transition-property: transform, opacity;
  }

  /* During transitions, stack pages on top of each other */
  &.transition-status-enter,
  &.transition-status-enter-active,
  &.transition-status-exit,
  &.transition-status-exit-active {
    position: absolute;
    inset: 0;
    height: 100%;
    transform: translateZ(0);
  }

  /* Left to Right transition (new screen comes from right) */
  .routes-stage[data-route-transition='${TransitionType.ltr}']
    &.transition-status:not(.transition-status--reduced-motion) {
    &.transition-status-enter {
      transform: translateX(100%);
    }

    &.transition-status-enter-active {
      transform: translateX(0);
    }

    &.transition-status-exit {
      transform: translateX(0);
    }

    &.transition-status-exit-active {
      transform: translateX(-100%);
    }
  }

  /* Right to Left transition (new screen comes from left) */
  .routes-stage[data-route-transition='${TransitionType.rtl}']
    &.transition-status:not(.transition-status--reduced-motion) {
    &.transition-status-enter {
      transform: translateX(-100%);
    }

    &.transition-status-enter-active {
      transform: translateX(0);
    }

    &.transition-status-exit {
      transform: translateX(0);
    }

    &.transition-status-exit-active {
      transform: translateX(100%);
    }
  }

  /* Fade transition */
  .routes-stage[data-route-transition='${TransitionType.fade}']
    &.transition-status {
    &.transition-status-enter {
      opacity: 0;
    }

    &.transition-status-enter-active {
      opacity: 1;
    }

    &.transition-status-exit {
      opacity: 1;
    }

    &.transition-status-exit-active {
      opacity: 0;
    }
  }

  /* Reduced motion variant */
  &.transition-status--reduced-motion {
    transition-duration: 0.1ms;

    /* Ensure no transform-based motion when reduced motion is active */
    &.transition-status-enter,
    &.transition-status-enter-active,
    &.transition-status-exit,
    &.transition-status-exit-active {
      transform: none !important;
    }

    &.transition-status-enter {
      opacity: 0;
    }

    &.transition-status-enter-active {
      opacity: 1;
    }

    &.transition-status-exit {
      opacity: 1;
    }

    &.transition-status-exit-active {
      opacity: 0;
    }
  }
`;
