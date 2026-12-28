import { styled } from 'styled-components';

import { prettyScrollbar } from 'styles/mixins';

export const _SiteLayoutRoot = styled.div`
  ${prettyScrollbar()}

  display: flex;
  flex-direction: column;
  height: 100dvh;
  overflow: hidden auto;
  overscroll-behavior-y: contain;
  background-color: ${({ theme }) => theme.colors.surface.base};

  /* The page is as long as its content: nothing in it may shrink. */
  > * {
    flex-shrink: 0;
  }

  @media print {
    display: block;
    height: auto;
    overflow: visible;
  }
`;

export const _SiteLayoutMain = styled.main`
  flex-grow: 1;
  width: 100%;
`;
