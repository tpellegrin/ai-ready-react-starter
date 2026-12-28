import { styled } from 'styled-components';

import { down } from 'styles/media';
import { typography } from 'styles/themes/typography';

export const _InvoiceRecordRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.lg};
  width: 100%;
`;

/** The details, and beside them what else belongs to the invoice. */
export const _InvoiceRecordColumns = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: ${({ theme }) => theme.spacers.xl} ${({ theme }) => theme.spacers.xxl};
  align-items: start;

  ${down('tablet')} {
    grid-template-columns: minmax(0, 1fr);
  }
`;

export const _InvoiceRecordDetails = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.sm};
`;

export const _InvoiceRecordAmount = styled.p`
  ${typography.headingMd}

  margin: 0;
  font-variant-numeric: tabular-nums;
`;
