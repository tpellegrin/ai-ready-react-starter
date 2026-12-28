import type { ReactNode } from 'react';

import { useScrollOwner } from 'globals/context/NavigationContext';

import { _SiteLayoutMain, _SiteLayoutRoot } from './styles';

type Props = {
  /** Brings its own `<header>`, e.g. SiteHeader. */
  header?: ReactNode;
  /** Brings its own `<footer>`; at the bottom of the window on short pages. */
  footer?: ReactNode;
  children: ReactNode;
};

/**
 * Shell of a website's page: header, `main` and footer scroll together like
 * a document, and the page's sections may use the full width. Signed-in
 * tools keep their header in view instead: MainLayout.
 */
export const SiteLayout = ({ header, footer, children }: Props) => {
  const scrollerRef = useScrollOwner<HTMLDivElement>();
  return (
    <_SiteLayoutRoot ref={scrollerRef} data-app-scroller="shell">
      {header}
      <_SiteLayoutMain>{children}</_SiteLayoutMain>
      {footer}
    </_SiteLayoutRoot>
  );
};
