import { styled, css } from 'styled-components';

import { typography } from 'styles/themes/typography';
import { onlyHoverDevice } from 'styles/media';

export type ControlSize = 'small' | 'medium';
export type ControlStatus = 'default' | 'error' | 'success' | 'loading';

export const _ControlBackground = styled.div<{
  $disabled?: boolean | undefined;
  $noBorder?: boolean | undefined;
}>`
  pointer-events: none;
  position: absolute;
  inset: 0;
  border-radius: ${({ theme }) => theme.borderRadii.control};
  border: ${({ $noBorder }) =>
    $noBorder ? 'none' : '0.0625rem solid var(--control-border-color)'};
  background-color: ${({ theme, $disabled }) =>
    $disabled ? theme.colors.action.disabled : 'var(--control-bg)'};
  transition:
    box-shadow 150ms ease-in,
    border-color 150ms ease-in,
    background-color 150ms ease-in;
`;

export const _ControlContent = styled.div<{
  $alignStart?: boolean | undefined;
}>`
  display: flex;
  align-items: ${({ $alignStart }) => ($alignStart ? 'flex-start' : 'center')};
  position: relative;

  & > *:not(${/* sc-selector */ _ControlBackground}) {
    position: relative;
    z-index: 2;
  }

  /* What Field says about the control shows on its frame. */
  & > [aria-invalid='true'] ~ ${/* sc-selector */ _ControlBackground} {
    --control-border-color: ${({ theme }) =>
      theme.colors.feedback.error.border};
  }
`;

export const _ControlRoot = styled.div<{
  $size: ControlSize;
  $status: ControlStatus;
  $isDisabled?: boolean | undefined;
  $noBorder?: boolean | undefined;
}>`
  --control-border-color: ${({ theme }) => theme.colors.border.control};
  --control-bg: ${({ theme }) => theme.colors.action.secondary};

  display: block;
  position: relative;
  width: 100%;
  color: ${({ theme }) => theme.colors.text.primary};
  cursor: text;

  ${({ $isDisabled, theme }) =>
    $isDisabled &&
    css`
      pointer-events: none;
      color: ${theme.colors.text.tertiary};
      cursor: default;
    `}

  ${({ $status, theme }) =>
    $status === 'error' &&
    css`
      --control-border-color: ${theme.colors.feedback.error.border};
    `}
  ${({ $status, theme }) =>
    $status === 'success' &&
    css`
      --control-border-color: ${theme.colors.status.success};
    `}

  &:focus-within ${/* sc-selector */ _ControlBackground} {
    border-color: var(--control-border-color);

    /* High-contrast modes drop shadows but paint any outline. */
    outline: ${({ theme }) => theme.focus.ringWidth} solid transparent;
    box-shadow: 0 0 0 ${({ theme }) => theme.focus.ringWidth}
      ${({ theme }) => theme.colors.border.focus};
  }

  ${onlyHoverDevice} {
    &:hover ${/* sc-selector */ _ControlBackground} {
      box-shadow: ${({ theme }) => theme.shadows.interactionStates.hover};
    }
  }
`;

export const _ControlAdornment = styled.div<{ $position: 'start' | 'end' }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacers.xs};
  flex: 0 0 auto;

  & > * {
    pointer-events: none;
  }

  ${({ $position, theme }) =>
    $position === 'start'
      ? `padding-inline-start: ${theme.spacers.sm};`
      : `padding-inline-end: ${theme.spacers.sm};`}
`;

export const _ControlSuffix = styled.div`
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  margin-left: ${({ theme }) => theme.spacers.xs};

  & > * {
    pointer-events: none;
  }
`;

/** iOS zooms the page into a focused field with smaller text than 16px. */
const readableOnTouch = css`
  font-size: max(1rem, ${({ theme }) => theme.fontSizes.body});
`;

export const _ControlField = styled.input<{
  $size: ControlSize;
  $multiline?: boolean | undefined;
}>`
  margin: 0;
  padding: 0 0.75rem;
  outline: 0;
  border: 0;
  flex: 1 1 100%;
  min-width: 0;
  background: none;
  appearance: none;
  color: ${({ theme }) => theme.colors.text.primary};
  cursor: inherit;

  /* A choice longer than its select ends in "…", not in half a letter. */
  &:is(select) {
    text-overflow: ellipsis;
  }

  /* Remove native spin buttons in Chrome, Safari, Edge (WebKit/Blink) */
  &[type='number']::-webkit-outer-spin-button,
  &[type='number']::-webkit-inner-spin-button {
    margin: 0;
    appearance: none;
  }

  /* Remove native spin buttons in Firefox */
  &[type='number'] {
    appearance: textfield;
  }

  &::placeholder {
    color: ${({ theme }) => theme.colors.text.tertiary};
    opacity: 1;
  }

  &:disabled {
    color: ${({ theme }) => theme.colors.text.tertiary};
  }

  ${typography.bodyMd}

  ${({ $size, $multiline }) =>
    $multiline
      ? css`
          ${readableOnTouch}
          resize: vertical;
          min-height: 5rem;
          padding-block: ${({ theme }) => theme.spacers.xs};
        `
      : $size === 'small'
        ? css`
            height: 2.25rem;

            @media (pointer: coarse) {
              ${readableOnTouch}
            }
          `
        : css`
            ${readableOnTouch}
            height: 2.75rem;
          `}

  &:active ~ ${/* sc-selector */ _ControlBackground} {
    border-color: var(--control-border-color);
    box-shadow: ${({ theme }) => theme.shadows.interactionStates.focus};
  }
`;
