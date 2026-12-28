import { styled } from 'styled-components';

import { ButtonBase } from 'components/ButtonBase';
import { srOnly } from 'styles/mixins';
import { typography } from 'styles/themes/typography';

export const _SkipLinkRoot = styled(ButtonBase)`
  &:not(:focus) {
    ${srOnly}
  }

  &:focus {
    ${typography.bodyMdBold}

    position: absolute;
    top: ${({ theme }) => theme.spacers.xs};
    left: ${({ theme }) => theme.spacers.xs};
    z-index: ${({ theme }) => theme.zIndexes.modal};
    padding: ${({ theme }) => theme.spacers.sm}
      ${({ theme }) => theme.spacers.md};
    color: ${({ theme }) => theme.colors.action.onPrimary};
    background-color: ${({ theme }) => theme.colors.action.primary};
    border-radius: ${({ theme }) => theme.borderRadii.xs};
  }
`;
