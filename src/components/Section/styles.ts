import { styled } from 'styled-components';

export const _SectionRoot = styled.section<{ $isMuted: boolean }>`
  width: 100%;
  padding-block: ${({ theme }) => theme.layout.sectionGap};
  background-color: ${({ theme, $isMuted }) =>
    $isMuted ? theme.colors.surface.muted : theme.colors.surface.base};
  color: ${({ theme }) => theme.colors.text.primary};
  color-scheme: ${({ theme }) => theme.colorScheme};
`;
