import { styled } from 'styled-components';

import { Container } from 'components/Container';

export const _HomeRoot = styled(Container)`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.lg};
  padding-block: ${({ theme }) => theme.spacers.xl};
`;
