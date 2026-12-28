import { styled } from 'styled-components';

export const _InvoicePaymentRoot = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.md};
`;

export const _InvoicePaymentActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacers.xs};
`;
