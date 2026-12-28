import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  createRef,
} from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { TransitionGroup, CSSTransition } from 'react-transition-group';

import {
  DURATION_MS,
  TRANSITION_CLASS,
  TransitionType,
  getAccessibleDuration,
} from 'utils/transitions/config';
import { appConfig } from 'config';
import { focusHeading } from 'utils/focus';
import { useNavigation } from 'globals/context/NavigationContext';
import { useTransition } from 'hooks/useTransition';
import { useScrollManagement } from 'hooks/useScrollManagement';
import { ErrorBoundary } from 'components/ErrorBoundary';
import {
  _AnimatedOutletScroller,
  _AnimatedOutletStage,
  _AnimatedOutletWrapper,
} from './styles';

/**
 * A navigation removes the link or button that started it. Without this,
 * keyboard and screen reader users would be left at the top of the document
 * with nothing announced. Focus moves to the new page's heading (which is
 * read out), unless something outside the pages has it, e.g. a toast.
 */
const focusPage = (page: HTMLElement) => {
  const active = document.activeElement;
  const stage = page.parentElement;
  const isElsewhere =
    active && active !== document.body && !stage?.contains(active);
  if (isElsewhere || page.contains(active)) return;
  focusHeading(page);
};

/** What scrolls a page: its layout, or else the outlet. */
const scrollerOf = (page: Element | null | undefined) =>
  Array.from(
    page?.querySelectorAll<HTMLElement>('[data-app-scroller]') ?? [],
  ).at(-1) ?? null;

/**
 * AnimatedOutlet mounts route content with CSS transitions,
 * pre-renders both exiting and entering pages to animate concurrently,
 * syncs computed transition into NavigationContext, and manages scroll and
 * focus.
 */
export const AnimatedOutlet = () => {
  const outlet = useOutlet();
  const location = useLocation();

  const { setTransition, registerNavigationCommit, navEpoch } = useNavigation();
  const { shouldReduceMotion } = useTransition();
  const { scrollRef, scrollToTop, restoreScrollPosition } =
    useScrollManagement();

  const [hasTransitionError, setHasTransitionError] = useState(false);
  // Latch transition per navigation key to avoid mid-flight class drops
  const [activeTransition, setActiveTransition] =
    useState<TransitionType | null>(null);
  const lastKeyRef = useRef<string | null>(null);
  const transitionClearTimeoutRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  // Whether the app opens with this page, or came from another router (sign
  // in, sign out, a public page).
  const isAppStartRef = useRef(navEpoch === 0);

  // Map of nodeRefs per transition key (required by react-transition-group in StrictMode)
  const nodeRefs = useRef(
    new Map<string, React.RefObject<HTMLDivElement | null>>(),
  );
  const getNodeRef = (key: string): React.RefObject<HTMLDivElement | null> => {
    let ref = nodeRefs.current.get(key);
    if (!ref) {
      ref = createRef<HTMLDivElement | null>();
      nodeRefs.current.set(key, ref);
    }
    return ref;
  };

  // Non-flow pages transition when the pathname changes; a search-only change
  // (e.g. `?status=` filters) is in-page state and must not remount the page
  // or steal focus. Flow steps keep per-navigation keys (see below).
  const isFlowRoute = location.pathname.startsWith('/flow/');
  const navigationKey = isFlowRoute ? location.key : location.pathname;
  // Use a stable key for Flow routes so top-level fade does not run within the
  // flow; other pages are keyed by pathname (search changes stay in-page).
  const transitionKey = isFlowRoute ? '__flow__' : location.pathname;

  // The page's own name (see PageTitle), or the product's for a page without
  // one. Read from the page: going back during a fade returns to a page that
  // is still there, where no effect would run again.
  useLayoutEffect(() => {
    const page = nodeRefs.current.get(transitionKey)?.current;
    const title = page?.querySelector<HTMLElement>('[data-document-title]');
    document.title = title?.dataset.documentTitle ?? appConfig.appName;
  }, [navigationKey, transitionKey]);

  // Latch and mirror transition when the page changes; force Fade globally
  useEffect(() => {
    const isFirstLoad = lastKeyRef.current === null;

    if (lastKeyRef.current !== navigationKey) {
      registerNavigationCommit(location.key);
      const next = TransitionType.fade;
      setActiveTransition(next);
      lastKeyRef.current = navigationKey;

      // Clear any pending auto-clear timer
      if (transitionClearTimeoutRef.current) {
        window.clearTimeout(transitionClearTimeoutRef.current);
        transitionClearTimeoutRef.current = null;
      }

      // Only apply global transition state if this is a subsequent navigation.
      // Initial load should not lock scroll or apply transition classes to the shell.
      if (!isFirstLoad) {
        setTransition(next);
      }

      // If we're inside the Flow (stable transition key prevents onExited),
      // schedule an explicit clear so NavigationContext.transition doesn't stay latched.
      if (isFlowRoute && !isFirstLoad) {
        transitionClearTimeoutRef.current = window.setTimeout(() => {
          setTransition(null);
          transitionClearTimeoutRef.current = null;
        }, getAccessibleDuration(DURATION_MS));
      }
    }

    return () => {
      if (transitionClearTimeoutRef.current) {
        window.clearTimeout(transitionClearTimeoutRef.current);
        transitionClearTimeoutRef.current = null;
      }
    };
  }, [
    navigationKey,
    isFlowRoute,
    location.key,
    setTransition,
    registerNavigationCommit,
  ]);

  // The first page has no enter transition, and may have no layout that
  // claimed the scrolling.
  useLayoutEffect(() => {
    scrollRef.current ??= scrollerOf(stageRef.current);
  }, [scrollRef]);

  // The first page of a later router has no enter transition, but the reader
  // still came from somewhere else.
  useEffect(() => {
    const page = stageRef.current?.firstElementChild;
    if (!isAppStartRef.current && page instanceof HTMLElement) focusPage(page);
  }, []);

  const onEnter = useCallback(
    (key: string) => {
      // Going back mid-fade re-enters the exiting node: expose it again.
      const node = nodeRefs.current.get(key)?.current;
      node?.removeAttribute('inert');
      node?.removeAttribute('aria-hidden');
      // It did not mount again either, so it has not claimed the scrolling.
      scrollRef.current = scrollerOf(node) ?? scrollRef.current;
      // Reset scroll on a new route unless restored during entering.
      scrollToTop();
      if (node) focusPage(node);
    },
    [scrollRef, scrollToTop],
  );

  const onEntering = useCallback(() => {
    // Back and Forward return to where the page was.
    restoreScrollPosition();
  }, [restoreScrollPosition]);

  const onEntered = useCallback(() => {
    setActiveTransition(null);
    setTransition(null);
  }, [setTransition]);

  // The exiting page stays visible while it fades out; keep it out of the
  // accessibility tree and unfocusable meanwhile (one page, one main).
  const onExit = useCallback((key: string) => {
    const node = nodeRefs.current.get(key)?.current;
    node?.setAttribute('inert', '');
    node?.setAttribute('aria-hidden', 'true');
  }, []);

  const onExited = useCallback(
    (key: string) => {
      // Clean up nodeRef for old page and clear transition state
      nodeRefs.current.delete(key);
      setActiveTransition(null);
      setTransition(null);
    },
    [setTransition],
  );

  const handleTransitionError = useCallback(
    () => setHasTransitionError(true),
    [],
  );

  const getClassName = (base: string) => {
    // Variant is now controlled at the Stage level via data-route-transition
    const reduced =
      activeTransition && shouldReduceMotion ? `${base}--reduced-motion` : '';
    return [base, reduced].filter(Boolean).join(' ').trim();
  };

  const transitionStyle: React.CSSProperties &
    Record<'--route-transition-duration', string> = {
    '--route-transition-duration': `${getAccessibleDuration(DURATION_MS)}ms`,
  };

  const content = (
    <_AnimatedOutletStage
      ref={stageRef}
      className="routes-stage"
      data-route-transition={activeTransition ?? TransitionType.fade}
    >
      <TransitionGroup component={null}>
        <CSSTransition
          key={transitionKey}
          nodeRef={getNodeRef(transitionKey)}
          timeout={getAccessibleDuration(DURATION_MS)}
          classNames={TRANSITION_CLASS}
          onEnter={() => onEnter(transitionKey)}
          onEntering={onEntering}
          onEntered={onEntered}
          onExit={() => onExit(transitionKey)}
          onExited={() => onExited(transitionKey)}
        >
          <_AnimatedOutletWrapper
            ref={getNodeRef(transitionKey)}
            className={getClassName(TRANSITION_CLASS)}
            style={transitionStyle}
            data-testid="animated-outlet-container"
            data-allow-motion
          >
            <_AnimatedOutletScroller data-app-scroller="page">
              {outlet}
            </_AnimatedOutletScroller>
          </_AnimatedOutletWrapper>
        </CSSTransition>
      </TransitionGroup>
    </_AnimatedOutletStage>
  );

  if (hasTransitionError) return content;

  return (
    <ErrorBoundary fallback={content} onError={handleTransitionError}>
      {content}
    </ErrorBoundary>
  );
};

/** Slide variant for flow steps (used by the flow shell). */
export { CenterAnimatedOutlet } from './CenterAnimatedOutlet';
