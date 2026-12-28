import { css, styled } from 'styled-components';

import { Container } from 'components/Container';

/** Every page starts at the same edge; `text` only ends its lines earlier. */
export const _UserPageLayoutContent = styled(Container)<{
  $width: 'text' | 'wide';
}>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.lg};
  padding-block: ${({ theme }) => theme.spacers.xl};

  ${({ $width, theme }) =>
    $width === 'text' &&
    css`
      > * {
        max-width: ${theme.layout.textWidth};
      }
    `}
`;
