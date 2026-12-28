import type { HTMLAttributes } from 'react';

import { _ContainerRoot } from './styles';

type Props = HTMLAttributes<HTMLElement> & {
  /** `text` for reading and forms, `wide` for tables and multi-column pages. */
  width?: 'text' | 'wide' | undefined;
  as?: 'div' | 'section' | 'header' | 'footer' | 'main' | 'article' | undefined;
};

/**
 * A centered column of page content that keeps the page's distance to the
 * screen edge. Containers of the same width line up, whatever contains them;
 * a full-width background goes on the element around it.
 */
export const Container = ({ width = 'wide', ...rest }: Props) => (
  <_ContainerRoot {...rest} $width={width} />
);
