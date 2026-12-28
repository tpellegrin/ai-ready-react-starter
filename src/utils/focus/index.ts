/** A page that is fading out (`inert`) is still in the document. */
const onScreen = (selector: string, within: ParentNode) =>
  Array.from(within.querySelectorAll<HTMLElement>(selector)).find(
    (element) => !element.closest('[inert]'),
  );

/** The content of the page people are looking at. */
export const currentPage = (): HTMLElement =>
  onScreen('main', document) ?? document.body;

/**
 * Where reading goes on when the control that had the focus is gone: the
 * page's own heading, which is then read out, or else its content.
 */
export const focusHeading = (page: HTMLElement): void => {
  const target =
    onScreen('h1', page) ??
    onScreen('main', page) ??
    page.closest<HTMLElement>('main');
  if (!target) return;
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
};
