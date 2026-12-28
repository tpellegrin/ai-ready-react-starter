import { styled } from 'styled-components';

export const _OrderFormRoot = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.md};
  align-items: stretch;
  max-width: 32rem;
`;

/** Tells two customers with the same name apart. */
export const _OrderFormCity = styled.span`
  color: ${({ theme }) => theme.colors.text.secondary};
`;
