import { useEffect, useLayoutEffect, useRef } from 'react';

import { focusHeading } from 'utils/focus';

/**
 * Keeps the focus in the page. What people press often goes with its own
 * success: "Try again" once the list is there, "Edit" when the saved record
 * moves to another page of the list. Browsers then leave the focus nowhere,
 * and by keyboard or screen reader the document starts all over. Here reading
 * goes on at the page's heading.
 *
 * Only for a page that stays: dialogs look after their own focus
 * (useReturnFocus), and route transitions after the next page's.
 */
export const useFocusKeeper = (navEpoch: number) => {
  const currentEpoch = useRef(navEpoch);
  useLayoutEffect(() => {
    currentEpoch.current = navEpoch;
  });

  useEffect(() => {
    let focused: {
      control: Element;
      page: HTMLElement;
      epoch: number;
    } | null = null;
    const timers = new Set<number>();
    const soon = (act: () => void) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        act();
      }, 0);
      timers.add(id);
    };

    const onFocusIn = ({ target }: FocusEvent) => {
      const control = target instanceof Element ? target : null;
      const page = control?.closest<HTMLElement>('main');
      focused =
        control && page ? { control, page, epoch: currentEpoch.current } : null;
    };
    const onFocusOut = () => {
      // Still there, but no longer focused: people clicked beside it.
      soon(() => {
        const { control } = focused ?? {};
        if (control?.isConnected && control !== document.activeElement) {
          focused = null;
        }
      });
    };
    const observer = new MutationObserver(() => {
      if (!focused || focused.control.isConnected) return;
      const { page, epoch } = focused;
      focused = null;
      // Whoever has a better place for the focus has taken it by then.
      soon(() => {
        const isNowhere =
          !document.activeElement || document.activeElement === document.body;
        const isSamePage =
          epoch === currentEpoch.current &&
          page.isConnected &&
          !page.closest('[inert]');
        if (isNowhere && isSamePage) focusHeading(page);
      });
    });

    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      observer.disconnect();
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);
};
