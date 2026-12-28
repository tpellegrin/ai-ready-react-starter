import { styled } from 'styled-components';

import { typography } from 'styles/themes/typography';

export const _DescriptionListRoot = styled.dl`
  ${typography.bodyMd}

  container-type: inline-size;
  width: 100%;
  margin: 0;
  border-bottom: 0.0625rem solid ${({ theme }) => theme.colors.border.default};
`;

export const _DescriptionListItem = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0 ${({ theme }) => theme.spacers.md};
  padding: ${({ theme }) => theme.spacers.sm} 0;
  border-top: 0.0625rem solid ${({ theme }) => theme.colors.border.default};
`;

export const _DescriptionListLabel = styled.dt`
  flex: 0 0 100%;
  color: ${({ theme }) => theme.colors.text.secondary};

  @container (min-width: 30rem) {
    flex-basis: 12rem;
  }
`;

export const _DescriptionListValue = styled.dd`
  flex: 1 1 0;
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
`;
