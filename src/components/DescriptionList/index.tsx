import type { ReactNode } from 'react';

import {
  _DescriptionListItem,
  _DescriptionListLabel,
  _DescriptionListRoot,
  _DescriptionListValue,
} from './styles';

type Props = {
  items: readonly { label: string; value: ReactNode }[];
};

/** The fields of one record: names next to values, stacked when narrow. */
export const DescriptionList = ({ items }: Props) => (
  <_DescriptionListRoot>
    {items.map(({ label, value }) => (
      <_DescriptionListItem key={label}>
        <_DescriptionListLabel>{label}</_DescriptionListLabel>
        <_DescriptionListValue>{value}</_DescriptionListValue>
      </_DescriptionListItem>
    ))}
  </_DescriptionListRoot>
);
