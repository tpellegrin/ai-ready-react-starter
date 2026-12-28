import type { ReactNode } from 'react';

import { FromBelowReveal } from 'components/Animations/FromBelowReveal';

/** Rises and fades in once; at rest immediately with reduced motion. */
export const Entrance = ({ children }: { children: ReactNode }) => (
  <FromBelowReveal as="section" delayMs={80}>
    {children}
  </FromBelowReveal>
);
