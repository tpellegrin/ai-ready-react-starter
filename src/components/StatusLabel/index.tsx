import type { ReactNode } from 'react';

import { _StatusLabelRoot, type StatusTone } from './styles';

type Props = {
  /** Meaning, not looks: the text still has to say what the state is. */
  tone?: StatusTone | undefined;
  children: ReactNode;
};

/**
 * Short state of a record ("Paid", "Archived"). Not interactive and not
 * announced by itself: use InlineAlert for messages.
 */
export const StatusLabel = ({ tone = 'neutral', children }: Props) => (
  <_StatusLabelRoot $tone={tone}>{children}</_StatusLabelRoot>
);

export type { StatusTone } from './styles';
