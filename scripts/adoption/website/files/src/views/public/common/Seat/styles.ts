import { styled } from 'styled-components';

import type { Theme } from 'styles/themes/types';

export const _SeatRoot = styled.svg`
  display: block;
  width: 100%;
  height: auto;
`;

export const _SeatDisc = styled.circle`
  fill: ${({ theme }) => theme.colors.surface.onDark};
`;

export const _SeatHole = styled.circle`
  fill: ${({ theme }) => theme.colors.surface.base};
`;

export const _SeatNumber = styled.text`
  fill: ${({ theme }) => theme.colors.surface.base};
  font-weight: 800;
`;

const PARTS = {
  gap: ({ colors }: Theme) => colors.surface.onDark,
  edge: ({ colors }: Theme) => colors.accent.tertiary.s100,
  strand: ({ colors }: Theme) => colors.accent.tertiary.s50,
  shine: ({ colors }: Theme) => colors.accent.tertiary.s25,
};

export const _SeatLoose = styled.path<{ $part: keyof typeof PARTS }>`
  fill: none;
  stroke: ${({ theme, $part }) => PARTS[$part](theme)};
`;
