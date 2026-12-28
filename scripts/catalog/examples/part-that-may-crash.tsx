import type { ReactNode } from 'react';

import { ErrorBoundary } from 'components/ErrorBoundary';
import { Flex } from 'components/Flex';
import { Text } from 'components/Text';

type Props = {
  title: string;
  /** From another package, or drawn from data nobody here controls. */
  chart: ReactNode;
  children: ReactNode;
};

/** If the chart crashes, the figures below it stay. */
export const Overview = ({ title, chart, children }: Props) => (
  <Flex gap="md">
    <Text as="h2" variant="headingMd">
      {title}
    </Text>
    <ErrorBoundary>{chart}</ErrorBoundary>
    {children}
  </Flex>
);
