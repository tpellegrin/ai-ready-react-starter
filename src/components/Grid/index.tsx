import type { HTMLAttributes } from 'react';

import type { Theme } from 'styles/themes/types';

import { _GridRoot } from './styles';

type Props = HTMLAttributes<HTMLElement> & {
  /** Narrowest useful column; as many as fit share the row. Any CSS length. */
  minColumnWidth?: string | undefined;
  gap?: keyof Theme['spacers'] | undefined;
  /** `ul` for a list of equal things. */
  as?: 'div' | 'ul' | 'ol' | 'section' | 'dl' | undefined;
};

/**
 * Equal columns that rearrange themselves: no breakpoints, never a sideways
 * scroll. For columns that differ (text beside an aside) write the grid in
 * your own styles.ts.
 */
export const Grid = ({
  minColumnWidth = '16rem',
  gap = 'lg',
  ...rest
}: Props) => (
  <_GridRoot {...rest} $minColumnWidth={minColumnWidth} $gap={gap} />
);
