import { css } from 'styled-components';

import type { Theme, TypeRole } from './types';

type Family = keyof Theme['fontFamilies'];
type Weight = keyof Theme['fontWeights']['primary'];

const text = (role: TypeRole, family: Family, weight: Weight) => css`
  font-family: ${({ theme }) => theme.fontFamilies[family]};
  font-weight: ${({ theme }) =>
    family === 'accent'
      ? theme.fontWeights.accent.regular
      : theme.fontWeights.primary[weight]};
  font-size: ${({ theme }) => theme.fontSizes[role]};
  line-height: ${({ theme }) => theme.lineHeights[role]};
  letter-spacing: ${({ theme }) => theme.letterSpacings[role]};
`;

/**
 * Text styles (`<Text variant>`), made of theme tokens only: a brand changes
 * families, sizes, line heights and tracking without touching a component.
 */
export const typography = {
  headingXl: text('headingXLarge', 'heading', 'medium'),
  headingLg: text('headingLarge', 'heading', 'semiBold'),
  headingMd: text('headingMedium', 'heading', 'semiBold'),
  headingSm: text('headingSmall', 'heading', 'semiBold'),
  headingXsBold: text('headingXSmall', 'heading', 'semiBold'),
  headingXs: text('headingXSmall', 'heading', 'regular'),
  accentXl: text('accentXLarge', 'accent', 'regular'),
  accentLg: text('accentLarge', 'accent', 'regular'),
  accentMd: text('accentMedium', 'accent', 'regular'),
  accentSm: text('accentSmall', 'accent', 'regular'),
  accentXxs: text('accentXSmall', 'accent', 'regular'),
  bodyLg: text('bodyLarge', 'primary', 'regular'),
  bodyMd: text('body', 'primary', 'regular'),
  bodyMdBold: text('body', 'primary', 'semiBold'),
  captionMd: text('caption', 'primary', 'regular'),
  captionMdBold: text('caption', 'primary', 'semiBold'),
};
