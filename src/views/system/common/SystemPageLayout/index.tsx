import type { ReactNode } from 'react';

import { PageTitle } from 'components/PageTitle';
import { Text } from 'components/Text';
import { useScrollOwner } from 'globals/context/NavigationContext';

import {
  _SystemPageLayoutContent,
  _SystemPageLayoutMain,
  _SystemPageLayoutRoot,
} from './styles';

export type SystemPageProps = {
  title: string;
  /** `alert` for a page nobody asked for: it is read out as it appears. */
  role?: 'alert' | undefined;
  /** What happened, and what to do about it. */
  children: ReactNode;
};

/**
 * Shell of a page that stands in for another one: an unknown address, a page
 * that failed, a session that cannot be checked. Without navigation, which
 * might be what failed.
 */
export const SystemPageLayout = (props: SystemPageProps) => {
  const scrollerRef = useScrollOwner<HTMLDivElement>();
  return (
    <_SystemPageLayoutRoot ref={scrollerRef} data-app-scroller="shell">
      <_SystemPageLayoutMain>
        <SystemPageContent {...props} />
      </_SystemPageLayoutMain>
    </_SystemPageLayoutRoot>
  );
};

/** The same inside a layout that has the page's `main`, like the flow shell. */
export const SystemPageContent = ({
  title,
  role,
  children,
}: SystemPageProps) => (
  <_SystemPageLayoutContent role={role}>
    <PageTitle>{title}</PageTitle>
    <Text as="h1" variant="headingLg">
      {title}
    </Text>
    {children}
  </_SystemPageLayoutContent>
);
