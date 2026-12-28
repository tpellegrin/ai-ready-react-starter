import { css, styled } from 'styled-components';

import { typography } from 'styles/themes/typography';

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'error';

export const _StatusLabelRoot = styled.span<{ $tone: StatusTone }>`
  ${typography.captionMdBold}

  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacers.xxs};
  padding: ${({ theme }) => theme.spacers.xxxs}
    ${({ theme }) => theme.spacers.xs};
  border: 0.0625rem solid ${({ theme }) => theme.colors.border.default};
  border-radius: ${({ theme }) => theme.borderRadii.full};
  background: ${({ theme }) => theme.colors.surface.raised};
  color: ${({ theme }) => theme.colors.text.primary};
  white-space: nowrap;

  &::before {
    width: 0.5em;
    height: 0.5em;
    background: ${({ theme }) => theme.colors.text.tertiary};
    border-radius: 50%;
    content: '';
  }

  ${({ theme, $tone }) =>
    $tone !== 'neutral' &&
    css`
      border-color: ${theme.colors.feedback[$tone].border};
      background: ${theme.colors.feedback[$tone].surface};

      &::before {
        background: ${theme.colors.feedback[$tone].border};
      }
    `}
`;
