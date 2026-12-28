import { styled } from 'styled-components';

import { Container } from 'components/Container';

export const ___Name__Root = styled(Container)`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.lg};
  padding-block: ${({ theme }) => theme.spacers.xl};
`;
