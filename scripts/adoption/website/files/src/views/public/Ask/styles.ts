import { styled } from 'styled-components';

import { down } from 'styles/media';

const narrow = down('tabletLandscape');

/** Question and answer side by side: both are on the first screen. */
export const _AskRoot = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  min-height: calc(100dvh - 3.5rem);

  ${narrow} {
    grid-template-columns: 1fr;
    min-height: 0;
  }
`;

/** Lines up with the header, although its ground reaches the edge. */
export const _AskOpening = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.xl};
  padding-block: clamp(2rem, 7vw, 6rem);
  padding-inline: max(
      ${({ theme }) => theme.layout.gutter},
      (100vw - ${({ theme }) => theme.layout.wideWidth}) / 2
    )
    ${({ theme }) => theme.layout.gutter};
  background-color: ${({ theme }) => theme.colors.surface.base};
  color: ${({ theme }) => theme.colors.text.primary};

  p {
    max-width: 28rem;
  }
`;

/** The kind of seat that is chosen, for comparing with one's own chair. */
export const _AskDrawing = styled.div`
  max-width: 24rem;
  aspect-ratio: 9 / 7;
  margin-top: ${({ theme }) => theme.spacers.lg};
  overflow: hidden;

  ${narrow} {
    display: none;
  }
`;

export const _AskQuestions = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.xxl};
  padding-block: clamp(2rem, 7vw, 6rem);
  padding-inline: ${({ theme }) => theme.layout.gutter};

  > * {
    max-width: 34rem;
  }
`;

/** As wide as the answer: two or three digits. */
export const _AskNumber = styled.div`
  max-width: 9rem;
`;

export const _AskEstimate = styled.div`
  padding-block: ${({ theme }) => theme.spacers.lg};
  border-block: 0.0625rem solid ${({ theme }) => theme.colors.text.primary};

  /* Room for the answer, so that nothing below jumps when it comes. */
  output {
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => theme.spacers.xs};
    min-height: 8rem;
  }
`;
