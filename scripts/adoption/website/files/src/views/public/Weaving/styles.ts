import { styled } from 'styled-components';

import { down } from 'styles/media';

const narrow = down('tablet');

export const _WeavingOpening = styled.div`
  display: grid;
  grid-template-columns: 3fr 2fr;
  gap: ${({ theme }) => theme.spacers.xl} ${({ theme }) => theme.layout.gutter};
  align-items: end;

  ${narrow} {
    grid-template-columns: 1fr;
  }
`;

/**
 * The cane on the left, from the edge of the page; the steps beside it.
 * `minmax(0, …)`: a long word breaks instead of making the column wider.
 */
export const _WeavingWork = styled.div`
  display: grid;
  grid-template-columns: 1fr minmax(0, 1fr);

  ${narrow} {
    grid-template-columns: 6rem minmax(0, 1fr);
  }
`;

export const _WeavingDrawing = styled.div`
  position: relative;

  svg {
    position: absolute;
    inset: 0;
  }
`;

/** All steps as tall as the tallest, so each stands beside its layer. */
export const _WeavingSteps = styled.ol`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-auto-rows: 1fr;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const _WeavingStep = styled.li`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.sm};
  justify-content: center;
  min-height: 22rem;
  padding: ${({ theme }) => theme.spacers.xl}
    ${({ theme }) => theme.layout.gutter};

  > * {
    max-width: 32rem;
  }

  ${narrow} {
    min-height: 15rem;
  }
`;

export const _WeavingNumber = styled.span`
  margin-inline-end: 0.4em;
  font-weight: ${({ theme }) => theme.fontWeights.primary.regular};
`;

export const _WeavingClosing = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.xl};
  align-items: flex-start;

  p {
    max-width: 34rem;
  }
`;
