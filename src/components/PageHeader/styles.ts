import { styled } from 'styled-components';

import { typography } from 'styles/themes/typography';

export const _PageHeaderRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.xs};
  width: 100%;
`;

export const _PageHeaderBack = styled.div`
  ${typography.bodyMd}

  color: ${({ theme }) => theme.colors.text.secondary};

  a {
    gap: ${({ theme }) => theme.spacers.xxs};
    align-items: center;

    /* WCAG 2.2 minimum target size (24px). */
    min-height: 1.5rem;
    color: ${({ theme }) => theme.colors.text.link};
  }

  a:hover {
    text-decoration: underline;
  }
`;

export const _PageHeaderRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacers.sm} ${({ theme }) => theme.spacers.md};
`;

export const _PageHeaderHeading = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacers.xs} ${({ theme }) => theme.spacers.sm};
  min-width: 0;

  h1 {
    overflow-wrap: anywhere;
  }
`;

export const _PageHeaderActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacers.xs};
`;
