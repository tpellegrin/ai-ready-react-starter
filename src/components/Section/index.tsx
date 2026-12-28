import type { HTMLAttributes, ReactNode } from 'react';
import { ThemeProvider, type DefaultTheme } from 'styled-components';

import { Container } from 'components/Container';
import { toneOf, type Tone } from 'styles/themes/tones';

import { _SectionRoot } from './styles';

const THEMES = {
  accent: (theme: DefaultTheme | undefined) => toneOf(themeOf(theme), 'accent'),
  inverse: (theme: DefaultTheme | undefined) =>
    toneOf(themeOf(theme), 'inverse'),
};
const themeOf = (theme: DefaultTheme | undefined): DefaultTheme => {
  if (!theme) throw new Error('A Section needs the theme of the app');
  return theme;
};

/**
 * What is inside stands on another ground: text, links, buttons, fields and
 * focus take the ink that is readable there. It paints nothing itself; use
 * it for parts that bring their own background, such as SiteHeader.
 */
export const OnTone = ({
  tone,
  children,
}: {
  tone: Tone;
  children: ReactNode;
}) => <ThemeProvider theme={THEMES[tone]}>{children}</ThemeProvider>;

type Props = HTMLAttributes<HTMLElement> & {
  /**
   * The ground: the page's own, a quieter one, the brand's color or a dark
   * one. On the last two everything inside changes color with it.
   */
  tone?: 'plain' | 'muted' | Tone | undefined;
  /** Width of the content (Container); the ground reaches both edges. */
  width?: 'text' | 'wide' | undefined;
  children: ReactNode;
};

/**
 * A band of a page, from edge to edge, with the page's rhythm above and
 * below. Name it after its heading with `aria-labelledby`. A picture that
 * should reach the edge is positioned against the band in your own styles
 * (`styled(Section)`).
 */
export const Section = ({
  tone = 'plain',
  width = 'wide',
  children,
  ...rest
}: Props) => {
  const isToned = tone === 'accent' || tone === 'inverse';
  const band = (
    <_SectionRoot {...rest} $isMuted={tone === 'muted'}>
      <Container width={width}>{children}</Container>
    </_SectionRoot>
  );
  return isToned ? <OnTone tone={tone}>{band}</OnTone> : band;
};
