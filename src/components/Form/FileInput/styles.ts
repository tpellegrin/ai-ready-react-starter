import { css, styled } from 'styled-components';

import { focusRing } from 'styles/mixins';
import { typography } from 'styles/themes/typography';

export const _FileInputRoot = styled.div`
  position: relative;
  width: 100%;
`;

export const _FileInputVisual = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacers.xs} ${({ theme }) => theme.spacers.sm};
  align-items: center;
  padding: ${({ theme }) => theme.spacers.sm};
  border: 0.0625rem dashed ${({ theme }) => theme.colors.border.control};
  border-radius: ${({ theme }) => theme.borderRadii.control};
  background-color: ${({ theme }) => theme.colors.surface.raised};
`;

export const _FileInputField = styled.input`
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  cursor: pointer;
  opacity: 0;

  &:focus-visible + ${/* sc-selector */ _FileInputVisual} {
    ${focusRing}
  }

  &[aria-invalid='true'] + ${/* sc-selector */ _FileInputVisual} {
    border-color: ${({ theme }) => theme.colors.feedback.error.border};
  }

  &:hover:not(:disabled) + ${/* sc-selector */ _FileInputVisual} {
    background-color: ${({ theme }) => theme.colors.surface.divider};
  }

  &:disabled {
    cursor: default;
  }

  &:disabled + ${/* sc-selector */ _FileInputVisual} {
    color: ${({ theme }) => theme.colors.text.tertiary};
    background-color: ${({ theme }) => theme.colors.action.disabled};
  }
`;

export const _FileInputButton = styled.span`
  ${typography.bodyMdBold}

  display: inline-flex;
  gap: ${({ theme }) => theme.spacers.xs};
  align-items: center;
`;

export const _FileInputHint = styled.span<{ $isFile: boolean }>`
  ${typography.bodyMd}

  overflow-wrap: anywhere;

  ${({ $isFile, theme }) =>
    !$isFile &&
    css`
      color: ${theme.colors.text.secondary};

      /* Nothing to drop with a finger. */
      @media (pointer: coarse) {
        display: none;
      }
    `}
`;
