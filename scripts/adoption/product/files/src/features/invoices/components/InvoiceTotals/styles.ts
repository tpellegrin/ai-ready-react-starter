import { styled } from 'styled-components';

import { down } from 'styles/media';
import { typography } from 'styles/themes/typography';

export const _InvoiceTotalsRoot = styled.dl`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacers.sm} ${({ theme }) => theme.spacers.xxl};
  margin: 0;

  ${down('tablet')} {
    gap: ${({ theme }) => theme.spacers.sm};
    justify-content: space-between;
  }
`;

export const _InvoiceTotalsItem = styled.div<{ $isUrgent?: boolean }>`
  dt {
    ${typography.captionMd}

    color: ${({ theme }) => theme.colors.text.secondary};
  }

  dd {
    ${typography.headingXsBold}

    margin: 0;
    color: ${({ theme, $isUrgent }) =>
      $isUrgent ? theme.colors.feedback.error.text : 'inherit'};
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
`;
