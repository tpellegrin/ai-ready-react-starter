import type { ReactNode } from 'react';

import { Icon } from 'components/Icon';
import { LinkBase } from 'components/LinkBase';
import { PageTitle } from 'components/PageTitle';
import { Text } from 'components/Text';

import {
  _PageHeaderActions,
  _PageHeaderBack,
  _PageHeaderHeading,
  _PageHeaderRoot,
  _PageHeaderRow,
} from './styles';

type Props = {
  /** The page's h1, and its name in the browser tab. One per page. */
  title: string;
  description?: ReactNode;
  /** State next to the title, e.g. a StatusLabel. */
  status?: ReactNode;
  /** The page's main actions; they wrap below the title on small screens. */
  actions?: ReactNode;
  /** Link to the page this one belongs to, e.g. a detail page's list. */
  back?: { to: string; label: string } | undefined;
};

/** Page heading with its context (back link, state) and actions. */
export const PageHeader = ({
  title,
  description,
  status,
  actions,
  back,
}: Props) => (
  <_PageHeaderRoot>
    <PageTitle>{title}</PageTitle>
    {back ? (
      <_PageHeaderBack>
        <LinkBase to={back.to}>
          <Icon name="arrowLeft" />
          {back.label}
        </LinkBase>
      </_PageHeaderBack>
    ) : null}
    <_PageHeaderRow>
      <_PageHeaderHeading>
        <Text as="h1" variant="headingLg">
          {title}
        </Text>
        {status}
      </_PageHeaderHeading>
      {actions ? <_PageHeaderActions>{actions}</_PageHeaderActions> : null}
    </_PageHeaderRow>
    {description ? (
      <Text as="div" color="secondary">
        {description}
      </Text>
    ) : null}
  </_PageHeaderRoot>
);
