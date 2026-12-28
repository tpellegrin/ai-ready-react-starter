import { useCallback, useEffect } from 'react';
import {
  NavigationType,
  useLocation,
  useNavigationType,
} from 'react-router-dom';

import { useNavigation } from 'globals/context/NavigationContext';
import { paths } from 'globals/paths';

/**
 * Pages that open where they were left however they are reached (a link
 * included). Every page does so on Back and Forward.
 */
const LOCATIONS_TO_PERSIST: string[] = [
  paths.index,
  // Add other paths as needed
];

const POSITION_TTL_MS = 1000 * 60 * 60; // 1 hour
const MAX_ENTRIES = 100;

type ScrollPosition = {
  left: number;
  top: number;
  timestamp: number;
};

/** In memory: by history entry (`location.key`), and by path for the list above. */
const entryPositions = new Map<string, ScrollPosition>();
const pathPositions = new Map<string, ScrollPosition>();

/**
 * Hook for managing scroll positions across route changes: a new page starts
 * at the top, Back and Forward return to where the page was.
 */
export const useScrollManagement = () => {
  const { scrollRef } = useNavigation();
  const { key, pathname } = useLocation();
  const navigationType = useNavigationType();

  // Remember where a page was when it is left.
  useEffect(() => {
    const scroller = scrollRef.current;
    return () => {
      if (!scroller) return;
      const position = {
        left: scroller.scrollLeft,
        top: scroller.scrollTop,
        timestamp: Date.now(),
      };
      entryPositions.delete(key);
      entryPositions.set(key, position);
      const [oldest] = entryPositions.keys();
      if (entryPositions.size > MAX_ENTRIES && oldest !== undefined) {
        entryPositions.delete(oldest);
      }
      if (LOCATIONS_TO_PERSIST.includes(pathname)) {
        pathPositions.set(pathname, position);
      }
    };
  }, [scrollRef, key, pathname]);

  /** Puts the current page back where it was, if it should be. */
  const restoreScrollPosition = useCallback(() => {
    const position =
      (navigationType === NavigationType.Pop
        ? entryPositions.get(key)
        : undefined) ?? pathPositions.get(pathname);
    if (!position || !scrollRef.current) return;
    if (Date.now() - position.timestamp >= POSITION_TTL_MS) return;
    scrollRef.current.scrollTo({
      left: position.left,
      top: position.top,
      behavior: 'instant',
    });
  }, [scrollRef, navigationType, key, pathname]);

  // Reset scroll to top
  const scrollToTop = useCallback(() => {
    if (scrollRef.current) {
      const reduced =
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ??
        false;
      try {
        if (reduced) {
          scrollRef.current.scrollTo({
            left: 0,
            top: 0,
            behavior: 'instant' as ScrollBehavior,
          });
        } else {
          scrollRef.current.scrollTo({ left: 0, top: 0, behavior: 'smooth' });
        }
      } catch {
        // Fallback for browsers that don't support object-form or 'instant'
        scrollRef.current.scrollTo(0, 0);
      }
    }
  }, [scrollRef]);

  return { scrollRef, restoreScrollPosition, scrollToTop };
};
