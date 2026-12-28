import { styled } from 'styled-components';

export const _ContainerRoot = styled.div<{ $width: 'text' | 'wide' }>`
  box-sizing: border-box;
  width: 100%;

  /* The gutter counts on top: the content itself gets the token's width. */
  max-width: ${({ theme, $width }) =>
    `calc(${theme.layout[`${$width}Width`]} + 2 * ${theme.layout.gutter})`};
  margin-inline: auto;
  padding-inline: ${({ theme }) => theme.layout.gutter};
`;
