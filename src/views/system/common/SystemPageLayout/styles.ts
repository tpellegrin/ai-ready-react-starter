import { styled } from 'styled-components';

import { prettyScrollbar } from 'styles/mixins';

export const _SystemPageLayoutRoot = styled.div`
  ${prettyScrollbar()}

  height: 100dvh;
  overflow: hidden auto;

  @media print {
    height: auto;
    overflow: visible;
  }
`;

/**
 * In the upper half of the window, at a fixed distance: centered content would
 * move when a message is added, and with it the button under the finger.
 */
export const _SystemPageLayoutMain = styled.main`
  padding-top: 24dvh;
`;

export const _SystemPageLayoutContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.md};
  width: 100%;
  max-width: calc(30rem + 2 * ${({ theme }) => theme.spacers.lg});
  margin-inline: auto;
  padding: ${({ theme }) => theme.spacers.lg};
`;
