import { styled } from 'styled-components';

import { Section } from 'components/Section';
import { down } from 'styles/media';

const narrow = down('tablet');

/** The seat runs off the page: only its broken middle matters. */
export const _HomeOpening = styled(Section)`
  position: relative;
  min-height: min(calc(100dvh - 3.5rem), 58rem, 100vw);
  overflow: hidden;

  ${narrow} {
    min-height: 0;
    padding-top: ${({ theme }) => theme.spacers.xxl};
    padding-bottom: 0;
  }
`;

export const _HomeOpeningWords = styled.div`
  position: relative;
  z-index: ${({ theme }) => theme.zIndexes.base};
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.xxl};
  align-items: flex-start;

  /* Two short lines in every language: beside them is the seat. */
  h1 {
    max-width: 5.25em;
  }

  p {
    max-width: min(24rem, 42vw);
  }

  ${narrow} {
    gap: ${({ theme }) => theme.spacers.xl};

    p {
      max-width: none;
    }
  }
`;

export const _HomeActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacers.md} ${({ theme }) => theme.spacers.xl};
  align-items: center;

  a:last-child {
    text-decoration: underline;
    text-underline-offset: 0.25em;
  }
`;

/** Placed from the middle of the page, so that words and seat keep their distance. */
export const _HomeOpeningSeat = styled.div`
  position: absolute;
  top: 72%;
  left: calc(50% + min(39.5vw, 37rem));
  width: min(64vw, 60rem);
  transform: translate(-50%, -50%);

  ${narrow} {
    position: static;
    width: 128%;
    height: 92vw;
    margin-top: ${({ theme }) => theme.spacers.xxl};
    transform: none;
  }
`;

export const _HomeKindsHeading = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.lg};
`;

export const _HomeKinds = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: ${({ theme }) => theme.layout.gutter};
  margin-top: ${({ theme }) => theme.layout.gutter};

  ${narrow} {
    grid-template-columns: 1fr;
    gap: 3rem;
  }
`;

export const _HomeKind = styled.article`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.sm};

  h3 {
    margin-top: ${({ theme }) => theme.spacers.sm};
  }

  p {
    max-width: 32rem;
  }
`;

export const _HomeWarnings = styled.ul`
  margin: ${({ theme }) => theme.spacers.xxl} 0 0;
  padding: 0;
  list-style: none;
`;

export const _HomeWarning = styled.li`
  display: grid;
  grid-template-columns: 3fr 2fr;
  gap: ${({ theme }) => theme.spacers.sm} ${({ theme }) => theme.layout.gutter};
  align-items: baseline;
  padding-block: ${({ theme }) => theme.spacers.xxl};
  border-top: 0.0625rem solid ${({ theme }) => theme.colors.border.default};

  &:last-child {
    padding-bottom: 0;
  }

  ${narrow} {
    grid-template-columns: 1fr;
    padding-block: ${({ theme }) => theme.spacers.xl};
  }
`;

export const _HomeClosing = styled(Section)`
  position: relative;
  overflow: hidden;

  ${narrow} {
    padding-top: 0;
  }
`;

export const _HomeClosingSeat = styled.div`
  position: absolute;
  top: 50%;
  left: calc(50% - min(38vw, 34rem));
  width: min(64vw, 56rem);
  transform: translate(-50%, -50%);

  ${narrow} {
    position: static;
    width: 128%;
    height: 78vw;
    margin-bottom: ${({ theme }) => theme.spacers.xxl};
    transform: translate(-22%, -40%);
  }
`;

export const _HomeClosingWords = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.xl};
  align-items: flex-start;
  justify-content: center;
  min-height: min(38vw, 32rem);
  margin-inline-start: 54%;

  ${narrow} {
    min-height: 0;
    margin-inline-start: 0;
  }
`;
