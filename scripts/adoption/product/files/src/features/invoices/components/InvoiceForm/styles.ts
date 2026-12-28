import { styled } from 'styled-components';

export const _InvoiceFormRoot = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.md};
`;

/** Two short fields share a row where both fit. */
export const _InvoiceFormPair = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(11rem, 100%), 1fr));
  gap: ${({ theme }) => theme.spacers.md};
  align-items: start;
`;

export const _InvoiceFormCity = styled.span`
  color: ${({ theme }) => theme.colors.text.secondary};
`;

export const _InvoiceFormActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacers.xs};
`;
