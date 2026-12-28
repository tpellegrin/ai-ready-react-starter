import { styled } from 'styled-components';

export const _ErrorPageDetails = styled.pre`
  margin: 0;
  padding: ${({ theme }) => theme.spacers.sm};
  overflow-wrap: anywhere;
  border-radius: ${({ theme }) => theme.borderRadii.sm};
  background: ${({ theme }) => theme.colors.surface.muted};
  color: ${({ theme }) => theme.colors.text.primary};
  font-size: ${({ theme }) => theme.fontSizes.caption};
  white-space: pre-wrap;
`;
