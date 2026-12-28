import { styled } from 'styled-components';

import type { Theme } from 'styles/themes/types';

export const _GridRoot = styled.div<{
  $minColumnWidth: string;
  $gap: keyof Theme['spacers'];
}>`
  display: grid;
  grid-template-columns: repeat(
    auto-fit,
    minmax(min(100%, ${({ $minColumnWidth }) => $minColumnWidth}), 1fr)
  );
  gap: ${({ theme, $gap }) => theme.spacers[$gap]};
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
`;
