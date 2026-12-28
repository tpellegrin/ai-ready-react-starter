import { styled } from 'styled-components';

import { typography } from 'styles/themes/typography';

export const _PaginationRoot = styled.nav`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacers.sm};
  width: 100%;
`;

export const _PaginationStatus = styled.p`
  ${typography.bodyMd}

  margin: 0;
  color: ${({ theme }) => theme.colors.text.secondary};
  font-variant-numeric: tabular-nums;
`;
