import { styled } from 'styled-components';

export const _PublicPageLayoutFooter = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacers.md};
  padding-block: ${({ theme }) => theme.spacers.lg};
  border-top: 0.0625rem solid ${({ theme }) => theme.colors.border.default};
`;
