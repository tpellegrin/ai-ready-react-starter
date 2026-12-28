import type { ReactNode } from 'react';

import { Icon } from 'components/Icon';

import {
  _DisclosureContent,
  _DisclosureRoot,
  _DisclosureSummary,
} from './styles';

type Props = {
  /** Always visible; says what is behind it. */
  summary: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean | undefined;
  /** Disclosures with the same name: opening one closes the others. */
  name?: string | undefined;
};

/**
 * Text that opens on demand: answers, advanced settings. The browser's own
 * `<details>`, so it works with the keyboard, in-page search and without
 * any script. Not for something most people need: show that.
 */
export const Disclosure = ({ summary, children, defaultOpen, name }: Props) => (
  <_DisclosureRoot name={name} open={defaultOpen}>
    <_DisclosureSummary>
      {summary}
      <Icon name="chevronDown" />
    </_DisclosureSummary>
    <_DisclosureContent>{children}</_DisclosureContent>
  </_DisclosureRoot>
);
