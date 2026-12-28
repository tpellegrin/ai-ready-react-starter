import { styled } from 'styled-components';

export const _RimRoot = styled.svg`
  display: block;
  width: 100%;
  height: auto;
`;

export const _RimWood = styled.rect`
  fill: ${({ theme }) => theme.colors.surface.onDark};
`;

export const _RimStrip = styled.path`
  fill: none;
  stroke: ${({ theme }) => theme.colors.accent.tertiary.s50};
`;

export const _RimEdge = styled(_RimStrip)`
  stroke: ${({ theme }) => theme.colors.accent.tertiary.s100};
`;

export const _RimHole = styled.circle`
  fill: ${({ theme }) => theme.colors.surface.accent};
`;
