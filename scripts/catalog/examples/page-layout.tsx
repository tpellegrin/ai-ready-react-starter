import type { ReactNode } from 'react';

import { Button } from 'components/Button';
import { Container } from 'components/Container';
import { Flex } from 'components/Flex';
import { Grid } from 'components/Grid';
import { PageHeader } from 'components/PageHeader';
import { StatusLabel } from 'components/StatusLabel';

type Props = {
  /** Localized: t('items.page.title'), … */
  labels: { title: string; back: string; state: string; action: string };
  backTo: string;
  onAction: () => void;
  children: ReactNode;
};

/** The signed-in pages get their Container from UserPageLayout already. */
export const ItemPage = ({ labels, backTo, onAction, children }: Props) => (
  <Container as="main" width="wide">
    <Flex gap="lg">
      <PageHeader
        title={labels.title}
        back={{ to: backTo, label: labels.back }}
        status={<StatusLabel tone="success">{labels.state}</StatusLabel>}
        actions={<Button isCompact label={labels.action} onClick={onAction} />}
      />
      {/* As many columns of at least 18rem as fit; one on a phone. */}
      <Grid minColumnWidth="18rem">{children}</Grid>
    </Flex>
  </Container>
);
