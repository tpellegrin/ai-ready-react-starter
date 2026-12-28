import { styled } from 'styled-components';

export const _WeaveRoot = styled.svg`
  display: block;
  width: 100%;
  height: 100%;
`;

/** Lets the ground through beside a strand, so they read as separate. */
export const _WeaveGap = styled.path<{ $ground: 'page' | 'ink' }>`
  fill: ${({ theme, $ground }) =>
    $ground === 'ink'
      ? theme.colors.surface.onDark
      : theme.colors.surface.base};
`;

export const _WeaveEdge = styled.path`
  fill: ${({ theme }) => theme.colors.accent.tertiary.s100};
`;

export const _WeaveStrand = styled.path`
  fill: ${({ theme }) => theme.colors.accent.tertiary.s50};
`;

export const _WeaveShine = styled.path`
  fill: ${({ theme }) => theme.colors.accent.tertiary.s25};
`;
