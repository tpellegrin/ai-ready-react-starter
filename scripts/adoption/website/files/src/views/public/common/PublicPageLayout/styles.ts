import { styled } from 'styled-components';

import { LinkBase } from 'components/LinkBase';
import { typography } from 'styles/themes/typography';

export const _PublicPageLayoutBrand = styled(LinkBase)`
  ${typography.accentMd}

  letter-spacing: -0.03em;
`;

export const _PublicPageLayoutFooter = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacers.md};
  padding-block: ${({ theme }) => theme.spacers.xxl};

  a {
    text-decoration: underline;
    text-underline-offset: 0.25em;
  }
`;
