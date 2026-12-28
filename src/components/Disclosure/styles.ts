import { styled } from 'styled-components';

import { focusRing } from 'styles/mixins';
import { typography } from 'styles/themes/typography';

export const _DisclosureRoot = styled.details`
  width: 100%;
  border-bottom: 0.0625rem solid ${({ theme }) => theme.colors.border.default};
`;

export const _DisclosureSummary = styled.summary`
  ${typography.bodyMdBold}

  display: flex;
  gap: ${({ theme }) => theme.spacers.md};
  align-items: center;
  justify-content: space-between;
  min-height: 2.75rem;
  padding-block: ${({ theme }) => theme.spacers.sm};
  border-radius: ${({ theme }) => theme.borderRadii.xs};
  cursor: pointer;
  list-style: none;

  &::-webkit-details-marker {
    display: none;
  }

  &:focus-visible {
    ${focusRing}
  }

  [open] > & > svg {
    transform: rotate(180deg);
  }
`;

export const _DisclosureContent = styled.div`
  padding-bottom: ${({ theme }) => theme.spacers.md};
  color: ${({ theme }) => theme.colors.text.secondary};
`;
