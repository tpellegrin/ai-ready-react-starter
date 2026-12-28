import { css, styled } from 'styled-components';

import { ButtonBase } from 'components/ButtonBase';
import { srOnly } from 'styles/mixins';
import { typography } from 'styles/themes/typography';

export const _ComboboxRoot = styled.div`
  position: relative;
  width: 100%;
`;

export const _ComboboxToggle = styled(ButtonBase)`
  flex: 0 0 auto;
  align-items: center;
  align-self: stretch;
  justify-content: center;
  width: 2.5rem;
  cursor: inherit;
`;

export const _ComboboxPopup = styled.div`
  position: absolute;
  z-index: ${({ theme }) => theme.zIndexes.header};
  top: calc(100% + ${({ theme }) => theme.spacers.xxs});
  right: 0;
  left: 0;
  padding: ${({ theme }) => theme.spacers.xxs};
  border: 0.0625rem solid ${({ theme }) => theme.colors.border.default};
  border-radius: ${({ theme }) => theme.borderRadii.control};
  background-color: ${({ theme }) => theme.colors.surface.raised};
  box-shadow: ${({ theme }) => theme.shadows.elevation.md};
`;

export const _ComboboxList = styled.ul<{ $isPending: boolean }>`
  max-height: min(18rem, 45dvh);
  margin: 0;
  padding: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  list-style: none;

  /* Still the options of the previous text. */
  opacity: ${({ $isPending }) => ($isPending ? 0.5 : 1)};
`;

export const _ComboboxOption = styled.li<{ $isHighlighted: boolean }>`
  ${typography.bodyMd}

  display: flex;
  gap: ${({ theme }) => theme.spacers.sm};
  align-items: center;
  justify-content: space-between;
  min-height: 2.25rem;
  padding: ${({ theme }) => theme.spacers.xxs}
    ${({ theme }) => theme.spacers.xs};
  overflow-wrap: anywhere;
  border-radius: ${({ theme }) => theme.borderRadii.xs};
  color: ${({ theme }) => theme.colors.text.primary};
  cursor: pointer;

  @media (pointer: coarse) {
    min-height: 2.75rem;
  }

  ${({ $isHighlighted, theme }) =>
    $isHighlighted &&
    css`
      background-color: ${theme.colors.surface.divider};

      /* High-contrast modes drop backgrounds but paint any outline. */
      outline: 0.125rem solid transparent;
    `}
`;

export const _ComboboxHint = styled.div`
  ${typography.bodyMd}

  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacers.xs} ${({ theme }) => theme.spacers.sm};
  align-items: center;
  justify-content: space-between;
  min-height: 2.25rem;
  padding: ${({ theme }) => theme.spacers.xxs}
    ${({ theme }) => theme.spacers.xs};
  color: ${({ theme }) => theme.colors.text.secondary};
`;

export const _ComboboxStatus = styled.div`
  ${srOnly}
`;
